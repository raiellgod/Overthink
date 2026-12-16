begin;

-- ==================================================
-- OVERTHINK 1.0
-- Segurança de pastas, projetos e ideias
-- ==================================================


-- Validar PIN padrão para uma operação específica.

create function overthink_private.require_default_pin(
    p_user_id uuid,
    p_scope text,
    p_pin text
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
    v_hash text;
begin
    perform overthink_private.lock_pin_account(
        p_user_id
    );

    select default_pin_hash
    into v_hash
    from overthink_private.privacy_settings
    where user_id = p_user_id;

    if v_hash is null then
        return jsonb_build_object(
            'ok', false,
            'code', 'PIN_NOT_CONFIGURED'
        );
    end if;

    return overthink_private.verify_pin(
        p_user_id,
        p_scope,
        p_pin,
        v_hash
    );
end;
$$;


-- ==================================================
-- PASTAS
-- ==================================================

create function public.list_folders(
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
    v_items jsonb;
begin
    v_result := overthink_private.require_default_pin(
        v_user_id, 'folders', p_pin
    );

    if not (v_result ->> 'ok')::boolean then
        return v_result;
    end if;

    select coalesce(
        jsonb_agg(
            jsonb_build_object(
                'id', id,
                'name', name,
                'created_at', created_at,
                'updated_at', updated_at
            )
            order by name, id
        ),
        '[]'::jsonb
    )
    into v_items
    from overthink_private.folders
    where user_id = v_user_id;

    return jsonb_build_object(
        'ok', true,
        'items', v_items
    );
end;
$$;


create function public.create_folder(
    p_name text,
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
    v_id uuid;
begin
    v_result := overthink_private.require_default_pin(
        v_user_id, 'folders', p_pin
    );

    if not (v_result ->> 'ok')::boolean then
        return v_result;
    end if;

    if p_name is null or btrim(p_name) = '' then
        return jsonb_build_object(
            'ok', false,
            'code', 'EMPTY_NAME'
        );
    end if;

    insert into overthink_private.folders (
        user_id, name
    )
    values (
        v_user_id, btrim(p_name)
    )
    returning id into v_id;

    return jsonb_build_object(
        'ok', true,
        'code', 'FOLDER_CREATED',
        'id', v_id
    );
end;
$$;


create function public.update_folder(
    p_folder_id uuid,
    p_name text,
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
    v_result := overthink_private.require_default_pin(
        v_user_id,
        'folder:' || p_folder_id::text,
        p_pin
    );

    if not (v_result ->> 'ok')::boolean then
        return v_result;
    end if;

    if p_name is null or btrim(p_name) = '' then
        return jsonb_build_object(
            'ok', false,
            'code', 'EMPTY_NAME'
        );
    end if;

    update overthink_private.folders
    set name = btrim(p_name),
        updated_at = clock_timestamp()
    where id = p_folder_id
      and user_id = v_user_id;

    if not found then
        return jsonb_build_object(
            'ok', false,
            'code', 'FOLDER_NOT_FOUND'
        );
    end if;

    return jsonb_build_object(
        'ok', true,
        'code', 'FOLDER_UPDATED'
    );
end;
$$;


create function public.delete_folder(
    p_folder_id uuid,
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
    v_result := overthink_private.require_default_pin(
        v_user_id,
        'folder:' || p_folder_id::text,
        p_pin
    );

    if not (v_result ->> 'ok')::boolean then
        return v_result;
    end if;

    delete from overthink_private.folders
    where id = p_folder_id
      and user_id = v_user_id;

    if not found then
        return jsonb_build_object(
            'ok', false,
            'code', 'FOLDER_NOT_FOUND'
        );
    end if;

    return jsonb_build_object(
        'ok', true,
        'code', 'FOLDER_DELETED'
    );
end;
$$;


-- ==================================================
-- PROJETOS
-- ==================================================

create function public.list_projects(
    p_folder_id uuid,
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
    v_items jsonb;
begin
    v_result := overthink_private.require_default_pin(
        v_user_id,
        'folder:' || p_folder_id::text,
        p_pin
    );

    if not (v_result ->> 'ok')::boolean then
        return v_result;
    end if;

    if not exists (
        select 1
        from overthink_private.folders
        where id = p_folder_id
          and user_id = v_user_id
    ) then
        return jsonb_build_object(
            'ok', false,
            'code', 'FOLDER_NOT_FOUND'
        );
    end if;

    select coalesce(
        jsonb_agg(
            jsonb_build_object(
                'id', id,
                'folder_id', folder_id,
                'name', name,
                'created_at', created_at,
                'updated_at', updated_at
            )
            order by name, id
        ),
        '[]'::jsonb
    )
    into v_items
    from overthink_private.projects
    where user_id = v_user_id
      and folder_id = p_folder_id;

    return jsonb_build_object(
        'ok', true,
        'items', v_items
    );
end;
$$;


create function public.create_project(
    p_folder_id uuid,
    p_name text,
    p_description text,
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
    v_id uuid;
begin
    v_result := overthink_private.require_default_pin(
        v_user_id,
        'folder:' || p_folder_id::text,
        p_pin
    );

    if not (v_result ->> 'ok')::boolean then
        return v_result;
    end if;

    if p_name is null or btrim(p_name) = '' then
        return jsonb_build_object(
            'ok', false,
            'code', 'EMPTY_NAME'
        );
    end if;

    if not exists (
        select 1
        from overthink_private.folders
        where id = p_folder_id
          and user_id = v_user_id
    ) then
        return jsonb_build_object(
            'ok', false,
            'code', 'FOLDER_NOT_FOUND'
        );
    end if;

    insert into overthink_private.projects (
        user_id,
        folder_id,
        name,
        description
    )
    values (
        v_user_id,
        p_folder_id,
        btrim(p_name),
        coalesce(p_description, '')
    )
    returning id into v_id;

    return jsonb_build_object(
        'ok', true,
        'code', 'PROJECT_CREATED',
        'id', v_id
    );
end;
$$;


create function public.read_project(
    p_project_id uuid,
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
    v_result := overthink_private.require_default_pin(
        v_user_id,
        'project:' || p_project_id::text,
        p_pin
    );

    if not (v_result ->> 'ok')::boolean then
        return v_result;
    end if;

    select jsonb_build_object(
        'id', id,
        'folder_id', folder_id,
        'name', name,
        'description', description,
        'created_at', created_at,
        'updated_at', updated_at
    )
    into v_item
    from overthink_private.projects
    where id = p_project_id
      and user_id = v_user_id;

    if not found then
        return jsonb_build_object(
            'ok', false,
            'code', 'PROJECT_NOT_FOUND'
        );
    end if;

    return jsonb_build_object(
        'ok', true,
        'item', v_item
    );
end;
$$;


create function public.update_project(
    p_project_id uuid,
    p_name text,
    p_description text,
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
    v_result := overthink_private.require_default_pin(
        v_user_id,
        'project:' || p_project_id::text,
        p_pin
    );

    if not (v_result ->> 'ok')::boolean then
        return v_result;
    end if;

    if p_name is null or btrim(p_name) = '' then
        return jsonb_build_object(
            'ok', false,
            'code', 'EMPTY_NAME'
        );
    end if;

    update overthink_private.projects
    set name = btrim(p_name),
        description = coalesce(p_description, ''),
        updated_at = clock_timestamp()
    where id = p_project_id
      and user_id = v_user_id;

    if not found then
        return jsonb_build_object(
            'ok', false,
            'code', 'PROJECT_NOT_FOUND'
        );
    end if;

    return jsonb_build_object(
        'ok', true,
        'code', 'PROJECT_UPDATED'
    );
end;
$$;


create function public.delete_project(
    p_project_id uuid,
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
    v_result := overthink_private.require_default_pin(
        v_user_id,
        'project:' || p_project_id::text,
        p_pin
    );

    if not (v_result ->> 'ok')::boolean then
        return v_result;
    end if;

    delete from overthink_private.projects
    where id = p_project_id
      and user_id = v_user_id;

    if not found then
        return jsonb_build_object(
            'ok', false,
            'code', 'PROJECT_NOT_FOUND'
        );
    end if;

    return jsonb_build_object(
        'ok', true,
        'code', 'PROJECT_DELETED'
    );
end;
$$;


-- ==================================================
-- IDEIAS
-- ==================================================

create function public.list_ideas(
    p_project_id uuid,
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
    v_items jsonb;
begin
    v_result := overthink_private.require_default_pin(
        v_user_id,
        'project:' || p_project_id::text,
        p_pin
    );

    if not (v_result ->> 'ok')::boolean then
        return v_result;
    end if;

    if not exists (
        select 1
        from overthink_private.projects
        where id = p_project_id
          and user_id = v_user_id
    ) then
        return jsonb_build_object(
            'ok', false,
            'code', 'PROJECT_NOT_FOUND'
        );
    end if;

    select coalesce(
        jsonb_agg(
            jsonb_build_object(
                'id', id,
                'project_id', project_id,
                'created_at', created_at,
                'updated_at', updated_at
            )
            order by created_at desc, id
        ),
        '[]'::jsonb
    )
    into v_items
    from overthink_private.ideas
    where user_id = v_user_id
      and project_id = p_project_id;

    return jsonb_build_object(
        'ok', true,
        'items', v_items
    );
end;
$$;


create function public.create_idea(
    p_project_id uuid,
    p_content text,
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
    v_id uuid;
begin
    v_result := overthink_private.require_default_pin(
        v_user_id,
        'project:' || p_project_id::text,
        p_pin
    );

    if not (v_result ->> 'ok')::boolean then
        return v_result;
    end if;

    if p_content is null or btrim(p_content) = '' then
        return jsonb_build_object(
            'ok', false,
            'code', 'EMPTY_CONTENT'
        );
    end if;

    if not exists (
        select 1
        from overthink_private.projects
        where id = p_project_id
          and user_id = v_user_id
    ) then
        return jsonb_build_object(
            'ok', false,
            'code', 'PROJECT_NOT_FOUND'
        );
    end if;

    insert into overthink_private.ideas (
        user_id, project_id, content
    )
    values (
        v_user_id, p_project_id, p_content
    )
    returning id into v_id;

    return jsonb_build_object(
        'ok', true,
        'code', 'IDEA_CREATED',
        'id', v_id
    );
end;
$$;


create function public.read_idea(
    p_idea_id uuid,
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
    v_result := overthink_private.require_default_pin(
        v_user_id,
        'idea:' || p_idea_id::text,
        p_pin
    );

    if not (v_result ->> 'ok')::boolean then
        return v_result;
    end if;

    select jsonb_build_object(
        'id', id,
        'project_id', project_id,
        'content', content,
        'created_at', created_at,
        'updated_at', updated_at
    )
    into v_item
    from overthink_private.ideas
    where id = p_idea_id
      and user_id = v_user_id;

    if not found then
        return jsonb_build_object(
            'ok', false,
            'code', 'IDEA_NOT_FOUND'
        );
    end if;

    return jsonb_build_object(
        'ok', true,
        'item', v_item
    );
end;
$$;


create function public.update_idea(
    p_idea_id uuid,
    p_content text,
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
    v_result := overthink_private.require_default_pin(
        v_user_id,
        'idea:' || p_idea_id::text,
        p_pin
    );

    if not (v_result ->> 'ok')::boolean then
        return v_result;
    end if;

    if p_content is null or btrim(p_content) = '' then
        return jsonb_build_object(
            'ok', false,
            'code', 'EMPTY_CONTENT'
        );
    end if;

    update overthink_private.ideas
    set content = p_content,
        updated_at = clock_timestamp()
    where id = p_idea_id
      and user_id = v_user_id;

    if not found then
        return jsonb_build_object(
            'ok', false,
            'code', 'IDEA_NOT_FOUND'
        );
    end if;

    return jsonb_build_object(
        'ok', true,
        'code', 'IDEA_UPDATED'
    );
end;
$$;


create function public.delete_idea(
    p_idea_id uuid,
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
    v_result := overthink_private.require_default_pin(
        v_user_id,
        'idea:' || p_idea_id::text,
        p_pin
    );

    if not (v_result ->> 'ok')::boolean then
        return v_result;
    end if;

    delete from overthink_private.ideas
    where id = p_idea_id
      and user_id = v_user_id;

    if not found then
        return jsonb_build_object(
            'ok', false,
            'code', 'IDEA_NOT_FOUND'
        );
    end if;

    return jsonb_build_object(
        'ok', true,
        'code', 'IDEA_DELETED'
    );
end;
$$;


-- ==================================================
-- TRANSFERÊNCIA: PENSAMENTO PARA PROJETO
-- ==================================================

create function public.transfer_thought_to_project(
    p_thought_id uuid,
    p_project_id uuid,
    p_thought_pin text,
    p_default_pin text,
    p_move boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user_id uuid := auth.uid();
    v_result jsonb;
    v_content text;
    v_id uuid;
begin
    v_result := overthink_private.verify_thought_pin(
        v_user_id,
        p_thought_id,
        p_thought_pin
    );

    if not (v_result ->> 'ok')::boolean then
        return v_result;
    end if;

    v_result := overthink_private.require_default_pin(
        v_user_id,
        'project:' || p_project_id::text,
        p_default_pin
    );

    if not (v_result ->> 'ok')::boolean then
        return v_result;
    end if;

    if not exists (
        select 1
        from overthink_private.projects
        where id = p_project_id
          and user_id = v_user_id
    ) then
        return jsonb_build_object(
            'ok', false,
            'code', 'PROJECT_NOT_FOUND'
        );
    end if;

    select content
    into v_content
    from overthink_private.thoughts
    where id = p_thought_id
      and user_id = v_user_id;

    if not found then
        return jsonb_build_object(
            'ok', false,
            'code', 'THOUGHT_NOT_FOUND'
        );
    end if;

    insert into overthink_private.ideas (
        user_id, project_id, content
    )
    values (
        v_user_id, p_project_id, v_content
    )
    returning id into v_id;

    if p_move is true then
        delete from overthink_private.thoughts
        where id = p_thought_id
          and user_id = v_user_id;

        delete from overthink_private.pin_rate_limits
        where user_id = v_user_id
          and scope = 'thought:' || p_thought_id::text;
    end if;

    return jsonb_build_object(
        'ok', true,
        'code', 'THOUGHT_TRANSFERRED',
        'id', v_id,
        'moved', p_move is true
    );
end;
$$;


-- ==================================================
-- TRANSFERÊNCIA: IDEIA PARA PENSAMENTO
-- ==================================================

create function public.transfer_idea_to_thought(
    p_idea_id uuid,
    p_default_pin text,
    p_individual_pin text,
    p_move boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user_id uuid := auth.uid();
    v_result jsonb;
    v_content text;
    v_hash text;
    v_id uuid;
begin
    v_result := overthink_private.require_default_pin(
        v_user_id,
        'idea:' || p_idea_id::text,
        p_default_pin
    );

    if not (v_result ->> 'ok')::boolean then
        return v_result;
    end if;

    select content
    into v_content
    from overthink_private.ideas
    where id = p_idea_id
      and user_id = v_user_id;

    if not found then
        return jsonb_build_object(
            'ok', false,
            'code', 'IDEA_NOT_FOUND'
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

        v_hash := overthink_private.hash_pin(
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
        v_content,
        v_hash
    )
    returning id into v_id;

    if p_move is true then
        delete from overthink_private.ideas
        where id = p_idea_id
          and user_id = v_user_id;

        delete from overthink_private.pin_rate_limits
        where user_id = v_user_id
          and scope = 'idea:' || p_idea_id::text;
    end if;

    return jsonb_build_object(
        'ok', true,
        'code', 'IDEA_TRANSFERRED',
        'id', v_id,
        'moved', p_move is true
    );
end;
$$;


-- ==================================================
-- PERMISSÕES
-- ==================================================

revoke execute on function
overthink_private.require_default_pin(uuid, text, text)
from public, anon, authenticated;


do $$
declare
    v_signature text;
begin
    foreach v_signature in array array[
        'public.list_folders(text)',
        'public.create_folder(text,text)',
        'public.update_folder(uuid,text,text)',
        'public.delete_folder(uuid,text)',
        'public.list_projects(uuid,text)',
        'public.create_project(uuid,text,text,text)',
        'public.read_project(uuid,text)',
        'public.update_project(uuid,text,text,text)',
        'public.delete_project(uuid,text)',
        'public.list_ideas(uuid,text)',
        'public.create_idea(uuid,text,text)',
        'public.read_idea(uuid,text)',
        'public.update_idea(uuid,text,text)',
        'public.delete_idea(uuid,text)',
        'public.transfer_thought_to_project(uuid,uuid,text,text,boolean)',
        'public.transfer_idea_to_thought(uuid,text,text,boolean)'
    ]
    loop
        execute format(
            'revoke all on function %s from public, anon, authenticated',
            v_signature
        );

        execute format(
            'grant execute on function %s to authenticated',
            v_signature
        );
    end loop;
end;
$$;

commit;