begin;

-- Armazenar somente o hash da chave de recuperação.

alter table overthink_private.privacy_settings
add column recovery_code_hash bytea;


-- Gerar chave de recuperação com 128 bits de entropia.

create function overthink_private.generate_recovery_code()
returns text
language sql
volatile
set search_path = ''
as $$
    select encode(
        extensions.gen_random_bytes(16),
        'hex'
    );
$$;


-- Atualizar a configuração inicial do PIN.

create or replace function public.setup_default_pin(
    p_pin text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user_id uuid := auth.uid();
    v_recovery_code text;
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

    v_recovery_code :=
        overthink_private.generate_recovery_code();

    insert into overthink_private.privacy_settings (
        user_id,
        default_pin_hash,
        recovery_code_hash
    )
    values (
        v_user_id,
        overthink_private.hash_pin(p_pin),
        extensions.digest(v_recovery_code, 'sha256')
    );

    return jsonb_build_object(
        'ok', true,
        'code', 'PIN_CONFIGURED',
        'recovery_code', v_recovery_code
    );
end;
$$;


-- Gerar uma nova chave mediante o PIN padrão atual.
-- Também atende contas configuradas antes desta migration.

create function public.rotate_pin_recovery_code(
    p_current_pin text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user_id uuid := auth.uid();
    v_result jsonb;
    v_recovery_code text;
begin
    v_result := overthink_private.require_default_pin(
        v_user_id,
        'default',
        p_current_pin
    );

    if (v_result ->> 'ok') is distinct from 'true' then
        return v_result;
    end if;

    v_recovery_code :=
        overthink_private.generate_recovery_code();

    update overthink_private.privacy_settings
    set recovery_code_hash =
            extensions.digest(v_recovery_code, 'sha256'),
        updated_at = clock_timestamp()
    where user_id = v_user_id;

    return jsonb_build_object(
        'ok', true,
        'code', 'RECOVERY_CODE_ROTATED',
        'recovery_code', v_recovery_code
    );
end;
$$;


-- Recuperar exclusivamente o PIN padrão.

create function public.recover_default_pin(
    p_recovery_code text,
    p_new_pin text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user_id uuid := auth.uid();
    v_hash bytea;
    v_code text;
    v_new_code text;
    v_blocked_until timestamptz;
begin
    perform overthink_private.lock_pin_account(
        v_user_id
    );

    if not overthink_private.valid_pin(p_new_pin) then
        return jsonb_build_object(
            'ok', false,
            'code', 'INVALID_PIN_FORMAT'
        );
    end if;

    v_blocked_until :=
        overthink_private.get_pin_block(
            v_user_id,
            'recovery'
        );

    if v_blocked_until is not null then
        return jsonb_build_object(
            'ok', false,
            'code', 'PIN_BLOCKED',
            'blocked_until', v_blocked_until
        );
    end if;

    select recovery_code_hash
    into v_hash
    from overthink_private.privacy_settings
    where user_id = v_user_id;

    if v_hash is null then
        return jsonb_build_object(
            'ok', false,
            'code', 'RECOVERY_NOT_CONFIGURED'
        );
    end if;

    -- Aceitar a chave com ou sem hífens e espaços.

    v_code := lower(
        regexp_replace(
            coalesce(p_recovery_code, ''),
            '[[:space:]-]',
            '',
            'g'
        )
    );

    if v_code !~ '^[0-9a-f]{32}$'
       or extensions.digest(v_code, 'sha256')
            is distinct from v_hash
    then
        perform overthink_private.register_pin_failure(
            v_user_id,
            'account'
        );

        perform overthink_private.register_pin_failure(
            v_user_id,
            'recovery'
        );

        return jsonb_build_object(
            'ok', false,
            'code', 'INVALID_RECOVERY_CODE',
            'blocked_until',
            overthink_private.get_pin_block(
                v_user_id,
                'recovery'
            )
        );
    end if;

    -- Invalidar a chave utilizada e gerar outra.

    v_new_code :=
        overthink_private.generate_recovery_code();

    update overthink_private.privacy_settings
    set default_pin_hash =
            overthink_private.hash_pin(p_new_pin),
        recovery_code_hash =
            extensions.digest(v_new_code, 'sha256'),
        updated_at = clock_timestamp()
    where user_id = v_user_id;

    delete from overthink_private.pin_rate_limits
    where user_id = v_user_id
      and scope = 'recovery';

    return jsonb_build_object(
        'ok', true,
        'code', 'PIN_RECOVERED',
        'recovery_code', v_new_code
    );
end;
$$;


-- Permissões.

revoke all on function
overthink_private.generate_recovery_code()
from public, anon, authenticated;

revoke all on function public.setup_default_pin(text)
from public, anon, authenticated;

revoke all on function public.rotate_pin_recovery_code(text)
from public, anon, authenticated;

revoke all on function public.recover_default_pin(text, text)
from public, anon, authenticated;

grant execute
on function public.setup_default_pin(text)
to authenticated;

grant execute
on function public.rotate_pin_recovery_code(text)
to authenticated;

grant execute
on function public.recover_default_pin(text, text)
to authenticated;

commit;