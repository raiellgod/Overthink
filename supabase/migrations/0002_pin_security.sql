begin;

create extension if not exists pgcrypto
with schema extensions;

-- Controle persistente de tentativas.

create table overthink_private.pin_rate_limits (
    user_id uuid not null
        references auth.users(id) on delete cascade,

    scope text not null,

    failed_attempts integer not null default 0
        check (failed_attempts >= 0),

    blocked_until timestamptz,

    updated_at timestamptz not null default now(),

    primary key (user_id, scope)
);

alter table overthink_private.pin_rate_limits
    enable row level security;

revoke all privileges
on overthink_private.pin_rate_limits
from public, anon, authenticated;


-- Validação do formato do PIN.

create function overthink_private.valid_pin(
    p_pin text
)
returns boolean
language sql
immutable
set search_path = ''
as $$
    select coalesce(p_pin ~ '^[0-9]{6}$', false);
$$;


-- Geração do hash bcrypt.

create function overthink_private.hash_pin(
    p_pin text
)
returns text
language plpgsql
set search_path = ''
as $$
begin
    if not overthink_private.valid_pin(p_pin) then
        raise exception 'INVALID_PIN_FORMAT';
    end if;

    return extensions.crypt(
        p_pin,
        extensions.gen_salt('bf', 12)
    );
end;
$$;


-- Serialização das operações de segurança por conta.

create function overthink_private.lock_pin_account(
    p_user_id uuid
)
returns void
language plpgsql
set search_path = ''
as $$
begin
    if p_user_id is null then
        raise exception 'AUTH_REQUIRED';
    end if;

    perform pg_catalog.pg_advisory_xact_lock(
        pg_catalog.hashtextextended(
            'overthink-pin:' || p_user_id::text,
            0
        )
    );
end;
$$;


-- Consultar bloqueio existente.

create function overthink_private.get_pin_block(
    p_user_id uuid,
    p_scope text
)
returns timestamptz
language sql
set search_path = ''
as $$
    select max(blocked_until)
    from overthink_private.pin_rate_limits
    where user_id = p_user_id
      and scope in ('account', p_scope)
      and blocked_until > clock_timestamp();
$$;


-- Registrar tentativa incorreta.
-- O atraso aumenta progressivamente.

create function overthink_private.register_pin_failure(
    p_user_id uuid,
    p_scope text
)
returns void
language plpgsql
set search_path = ''
as $$
declare
    v_attempts integer;
    v_delay integer;
begin
    insert into overthink_private.pin_rate_limits (
        user_id,
        scope,
        failed_attempts,
        updated_at
    )
    values (
        p_user_id,
        p_scope,
        1,
        clock_timestamp()
    )
    on conflict (user_id, scope)
    do update set
        failed_attempts = least(
            overthink_private.pin_rate_limits.failed_attempts + 1,
            1000
        ),
        updated_at = clock_timestamp()
    returning failed_attempts into v_attempts;

    v_delay := case
        when v_attempts >= 15 then 3600
        when v_attempts >= 10 then 900
        when v_attempts >= 5 then 300
        when v_attempts = 4 then 8
        when v_attempts = 3 then 4
        when v_attempts = 2 then 2
        else 1
    end;

    update overthink_private.pin_rate_limits
    set blocked_until =
        clock_timestamp()
        + pg_catalog.make_interval(secs => v_delay)
    where user_id = p_user_id
      and scope = p_scope;
end;
$$;


-- Validar o hash correspondente.
-- Função interna: nunca exposta diretamente ao aplicativo.

create function overthink_private.verify_pin(
    p_user_id uuid,
    p_scope text,
    p_pin text,
    p_hash text
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
    v_blocked_until timestamptz;
begin
    perform overthink_private.lock_pin_account(
        p_user_id
    );

    v_blocked_until :=
        overthink_private.get_pin_block(
            p_user_id,
            p_scope
        );

    if v_blocked_until is not null then
        return jsonb_build_object(
            'ok', false,
            'code', 'PIN_BLOCKED',
            'blocked_until', v_blocked_until
        );
    end if;

    if p_hash is null
       or not overthink_private.valid_pin(p_pin)
       or extensions.crypt(p_pin, p_hash)
            is distinct from p_hash
    then
        perform overthink_private.register_pin_failure(
            p_user_id,
            'account'
        );

        if p_scope <> 'account' then
            perform overthink_private.register_pin_failure(
                p_user_id,
                p_scope
            );
        end if;

        return jsonb_build_object(
            'ok', false,
            'code', 'INVALID_PIN',
            'blocked_until',
            overthink_private.get_pin_block(
                p_user_id,
                p_scope
            )
        );
    end if;

    -- Limpa as falhas do registro validado.
    -- O contador global não pode ser zerado
    -- por conhecer o PIN de outro registro.

    if p_scope <> 'account' then
        delete from overthink_private.pin_rate_limits
        where user_id = p_user_id
          and scope = p_scope;
    end if;

    return jsonb_build_object(
        'ok', true,
        'code', 'PIN_VALID'
    );
end;
$$;


-- RPC: consultar existência do PIN padrão.
-- Não retorna o hash.

create function public.get_privacy_status()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user_id uuid := auth.uid();
begin
    if v_user_id is null then
        raise exception 'AUTH_REQUIRED';
    end if;

    return jsonb_build_object(
        'configured',
        exists (
            select 1
            from overthink_private.privacy_settings
            where user_id = v_user_id
        )
    );
end;
$$;


-- RPC: cadastrar o PIN padrão pela primeira vez.

create function public.setup_default_pin(
    p_pin text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user_id uuid := auth.uid();
begin
    perform overthink_private.lock_pin_account(
        v_user_id
    );

    if exists (
        select 1
        from overthink_private.privacy_settings
        where user_id = v_user_id
    ) then
        return jsonb_build_object(
            'ok', false,
            'code', 'PIN_ALREADY_CONFIGURED'
        );
    end if;

    if not overthink_private.valid_pin(p_pin) then
        return jsonb_build_object(
            'ok', false,
            'code', 'INVALID_PIN_FORMAT'
        );
    end if;

    insert into overthink_private.privacy_settings (
        user_id,
        default_pin_hash
    )
    values (
        v_user_id,
        overthink_private.hash_pin(p_pin)
    );

    return jsonb_build_object(
        'ok', true,
        'code', 'PIN_CONFIGURED'
    );
end;
$$;


-- RPC: alterar o PIN padrão.
-- Exige obrigatoriamente o PIN atual.

create function public.change_default_pin(
    p_current_pin text,
    p_new_pin text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user_id uuid := auth.uid();
    v_hash text;
    v_result jsonb;
begin
    perform overthink_private.lock_pin_account(
        v_user_id
    );

    select default_pin_hash
    into v_hash
    from overthink_private.privacy_settings
    where user_id = v_user_id;

    if v_hash is null then
        return jsonb_build_object(
            'ok', false,
            'code', 'PIN_NOT_CONFIGURED'
        );
    end if;

    v_result := overthink_private.verify_pin(
        v_user_id,
        'default',
        p_current_pin,
        v_hash
    );

    if not coalesce(
        (v_result ->> 'ok')::boolean,
        false
    ) then
        return v_result;
    end if;

    if not overthink_private.valid_pin(p_new_pin) then
        return jsonb_build_object(
            'ok', false,
            'code', 'INVALID_PIN_FORMAT'
        );
    end if;

    update overthink_private.privacy_settings
    set default_pin_hash =
            overthink_private.hash_pin(p_new_pin),
        updated_at = clock_timestamp()
    where user_id = v_user_id;

    return jsonb_build_object(
        'ok', true,
        'code', 'PIN_CHANGED'
    );
end;
$$;


-- Revogar execução das funções internas.

revoke execute
on all functions in schema overthink_private
from public, anon, authenticated;


-- Somente usuários autenticados podem acessar as RPCs.

revoke all on function public.get_privacy_status()
from public, anon, authenticated;

revoke all on function public.setup_default_pin(text)
from public, anon, authenticated;

revoke all on function public.change_default_pin(text, text)
from public, anon, authenticated;

grant execute
on function public.get_privacy_status()
to authenticated;

grant execute
on function public.setup_default_pin(text)
to authenticated;

grant execute
on function public.change_default_pin(text, text)
to authenticated;

commit;