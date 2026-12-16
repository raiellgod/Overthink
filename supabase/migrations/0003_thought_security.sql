begin;

-- ==================================================
-- OVERTHINK 1.0
-- Segurança e operações de pensamentos
-- ==================================================


-- Validar PIN padrão.

create function public.verify_default_pin(
    p_pin text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user_id uuid := auth.uid();
    v_hash text;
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

    return overthink_private.verify_pin(
        v_user_id,
        'default',
        p_pin,
        v_hash
    );
end;
$$;


-- Validar o PIN correspondente a um pensamento.
-- PIN individual sempre tem prioridade.

create function overthink_private.verify_thought_pin(
    p_user_id uuid,
    p_thought_id uuid,
    p_pin text
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
    v_default_hash text;
    v_individual_hash text;
begin
    perform overthink_private.lock_pin_account(
        p_user_id
    );

    select default_pin_hash
    into v_default_hash
    from overthink_private.privacy_settings
    where user_id = p_user_id;

    if v_default_hash is null then
        return jsonb_build_object(
            'ok', false,
            'code', 'PIN_NOT_CONFIGURED'
        );
    end if;

    select individual_pin_hash
    into v_individual_hash
    from overthink_private.thoughts
    where id = p_thought_id
      and user_id = p_user_id;

    if not found then
        return jsonb_build_object(
            'ok', false,
            'code', 'THOUGHT_NOT_FOUND'
        );
    end if;

    return overthink_private.verify_pin(
        p_user_id,
        'thought:' || p_thought_id::text,
        p_pin,
        coalesce(
            v_individual_hash,
            v_default_hash
        )
    );
end;
$$;


-- Listar somente metadados permitidos.
-- Nunca retorna conteúdo ou hashes.

create function public.list_thoughts()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user_id uuid := auth.uid();
    v_items jsonb;
begin
    if v_user_id is null then
        raise exception 'AUTH_REQUIRED';
    end if;

    if not exists (
        select 1
        from overthink_private.privacy_settings
        where user_id = v_user_id
    ) then
        return jsonb_build_object(
            'ok', false,
            'code', 'PIN_NOT_CONFIGURED'
        );
    end if;

    select coalesce(
        jsonb_agg(
            jsonb_build_object(
                'id', t.id,
                'created_at', t.created_at,
                'has_individual_pin',
                    t.individual_pin_hash is not null
            )
            order by t.created_at desc, t.id
        ),
        '[]'::jsonb
    )
    into v_items
    from overthink_private.thoughts t
    where t.user_id = v_user_id;

    return jsonb_build_object(
        'ok', true,
        'items', v_items
    );
end;
$$;


-- Criar pensamento.
-- Não exige desbloqueio de conteúdo existente.

create function public.create_thought(
    p_content text,
    p_individual_pin text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user_id uuid := auth.uid();
    v_id uuid;
    v_hash text;
begin
    perform overthink_private.lock_pin_account(
        v_user_id
    );

    if not exists (
        select 1
        from overthink_private.privacy_settings
        where user_id = v_user_id
    ) then
        return jsonb_build_object(
            'ok', false,
            'code', 'PIN_NOT_CONFIGURED'
        );
    end if;

    if p_content is null
       or btrim(p_content) = ''
    then
        return jsonb_build_object(
            'ok', false,
            'code', 'EMPTY_CONTENT'
        );
    end if;

    if p_individual_pin is not null then
        if not overthink_private.valid_pin(
            p_individual_pin
        ) then
            return jsonb_build_object(
                'ok', false,
                'code', 'INVALID_PIN_FORMAT'
            );
        end if;

        v_hash :=
            overthink_private.hash_pin(
                p_individual_pin
            );
    end if;

    insert into overthink_private.thoughts (
        user_id,
        content,
        individual_pin_hash
    )
    values (
        v_user_id,
        p_content,
        v_hash
    )
    returning id into v_id;

    return jsonb_build_object(
        'ok', true,
        'code', 'THOUGHT_CREATED',
        'id', v_id
    );
end;
$$;


-- Ler pensamento mediante PIN.

create function public.read_thought(
    p_thought_id uuid,
    p_pin text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user_id uuid := auth.uid();
    v_result jsonb;
    v_item jsonb;
begin
    v_result :=
        overthink_private.verify_thought_pin(
            v_user_id,
            p_thought_id,
            p_pin
        );

    if not coalesce(
        (v_result ->> 'ok')::boolean,
        false
    ) then
        return v_result;
    end if;

    select jsonb_build_object(
        'id', id,
        'content', content,
        'created_at', created_at,
        'updated_at', updated_at,
        'has_individual_pin',
            individual_pin_hash is not null
    )
    into v_item
    from overthink_private.thoughts
    where id = p_thought_id
      and user_id = v_user_id;

    return jsonb_build_object(
        'ok', true,
        'item', v_item
    );
end;
$$;


-- Editar pensamento.
-- Exige uma nova validação do PIN.

create function public.update_thought(
    p_thought_id uuid,
    p_pin text,
    p_content text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user_id uuid := auth.uid();
    v_result jsonb;
begin
    v_result :=
        overthink_private.verify_thought_pin(
            v_user_id,
            p_thought_id,
            p_pin
        );

    if not coalesce(
        (v_result ->> 'ok')::boolean,
        false
    ) then
        return v_result;
    end if;

    if p_content is null
       or btrim(p_content) = ''
    then
        return jsonb_build_object(
            'ok', false,
            'code', 'EMPTY_CONTENT'
        );
    end if;

    update overthink_private.thoughts
    set content = p_content,
        updated_at = clock_timestamp()
    where id = p_thought_id
      and user_id = v_user_id;

    return jsonb_build_object(
        'ok', true,
        'code', 'THOUGHT_UPDATED'
    );
end;
$$;


-- Excluir pensamento mediante PIN.

create function public.delete_thought(
    p_thought_id uuid,
    p_pin text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user_id uuid := auth.uid();
    v_result jsonb;
begin
    v_result :=
        overthink_private.verify_thought_pin(
            v_user_id,
            p_thought_id,
            p_pin
        );

    if not coalesce(
        (v_result ->> 'ok')::boolean,
        false
    ) then
        return v_result;
    end if;

    delete from overthink_private.thoughts
    where id = p_thought_id
      and user_id = v_user_id;

    delete from overthink_private.pin_rate_limits
    where user_id = v_user_id
      and scope =
          'thought:' || p_thought_id::text;

    return jsonb_build_object(
        'ok', true,
        'code', 'THOUGHT_DELETED'
    );
end;
$$;


-- Configurar, alterar ou remover PIN individual.
-- null significa retornar à proteção padrão.
-- Sempre exige o PIN correspondente atual.

create function public.change_thought_pin(
    p_thought_id uuid,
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
    v_result jsonb;
    v_new_hash text;
begin
    v_result :=
        overthink_private.verify_thought_pin(
            v_user_id,
            p_thought_id,
            p_current_pin
        );

    if not coalesce(
        (v_result ->> 'ok')::boolean,
        false
    ) then
        return v_result;
    end if;

    if p_new_pin is not null then
        if not overthink_private.valid_pin(
            p_new_pin
        ) then
            return jsonb_build_object(
                'ok', false,
                'code', 'INVALID_PIN_FORMAT'
            );
        end if;

        v_new_hash :=
            overthink_private.hash_pin(
                p_new_pin
            );
    end if;

    update overthink_private.thoughts
    set individual_pin_hash = v_new_hash,
        updated_at = clock_timestamp()
    where id = p_thought_id
      and user_id = v_user_id;

    return jsonb_build_object(
        'ok', true,
        'code', 'THOUGHT_PIN_CHANGED',
        'has_individual_pin',
            v_new_hash is not null
    );
end;
$$;


-- ==================================================
-- PERMISSÕES
-- ==================================================

revoke execute
on function overthink_private.verify_thought_pin(
    uuid, uuid, text
)
from public, anon, authenticated;


revoke all on function public.verify_default_pin(text)
from public, anon, authenticated;

revoke all on function public.list_thoughts()
from public, anon, authenticated;

revoke all on function public.create_thought(text, text)
from public, anon, authenticated;

revoke all on function public.read_thought(uuid, text)
from public, anon, authenticated;

revoke all on function public.update_thought(uuid, text, text)
from public, anon, authenticated;

revoke all on function public.delete_thought(uuid, text)
from public, anon, authenticated;

revoke all on function public.change_thought_pin(uuid, text, text)
from public, anon, authenticated;


grant execute
on function public.verify_default_pin(text)
to authenticated;

grant execute
on function public.list_thoughts()
to authenticated;

grant execute
on function public.create_thought(text, text)
to authenticated;

grant execute
on function public.read_thought(uuid, text)
to authenticated;

grant execute
on function public.update_thought(uuid, text, text)
to authenticated;

grant execute
on function public.delete_thought(uuid, text)
to authenticated;

grant execute
on function public.change_thought_pin(uuid, text, text)
to authenticated;

commit;