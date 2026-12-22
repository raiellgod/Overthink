begin;

-- Escrita condicional pela versão recebida na leitura.
-- As RPCs 1.0 permanecem para compatibilidade durante a transição.


create function public.update_thought_checked(
    p_thought_id uuid,
    p_pin text,
    p_content text,
    p_expected_updated_at timestamptz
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
    if v_user_id is null then
        return jsonb_build_object('ok', false, 'code', 'AUTH_REQUIRED');
    end if;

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

    if p_expected_updated_at is null or not isfinite(p_expected_updated_at) then
        return jsonb_build_object('ok', false, 'code', 'INVALID_VERSION');
    end if;

    update overthink_private.thoughts
    set content = p_content,
        updated_at = greatest(clock_timestamp(), updated_at + interval '1 microsecond')
    where id = p_thought_id
      and user_id = v_user_id
      and updated_at = p_expected_updated_at;

    if not found then
        if not exists (
            select 1
            from overthink_private.thoughts
            where id = p_thought_id
              and user_id = v_user_id
        ) then
            return jsonb_build_object('ok', false, 'code', 'THOUGHT_NOT_FOUND');
        end if;

        return jsonb_build_object('ok', false, 'code', 'VERSION_CONFLICT');
    end if;

    return jsonb_build_object(
        'ok', true,
        'code', 'THOUGHT_UPDATED'
    );
end;
$$;

revoke all on function public.update_thought_checked(uuid, text, text, timestamptz)
from public, anon, authenticated;

grant execute on function public.update_thought_checked(uuid, text, text, timestamptz)
to authenticated;


create function public.update_folder_checked(
    p_folder_id uuid,
    p_name text,
    p_pin text,
    p_expected_updated_at timestamptz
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
    if v_user_id is null then
        return jsonb_build_object('ok', false, 'code', 'AUTH_REQUIRED');
    end if;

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

    if p_expected_updated_at is null or not isfinite(p_expected_updated_at) then
        return jsonb_build_object('ok', false, 'code', 'INVALID_VERSION');
    end if;

    update overthink_private.folders
    set name = btrim(p_name),
        updated_at = greatest(clock_timestamp(), updated_at + interval '1 microsecond')
    where id = p_folder_id
      and user_id = v_user_id
      and updated_at = p_expected_updated_at;

    if not found then
        if not exists (
            select 1
            from overthink_private.folders
            where id = p_folder_id
              and user_id = v_user_id
        ) then
            return jsonb_build_object('ok', false, 'code', 'FOLDER_NOT_FOUND');
        end if;

        return jsonb_build_object('ok', false, 'code', 'VERSION_CONFLICT');
    end if;

    return jsonb_build_object(
        'ok', true,
        'code', 'FOLDER_UPDATED'
    );
end;
$$;

revoke all on function public.update_folder_checked(uuid, text, text, timestamptz)
from public, anon, authenticated;

grant execute on function public.update_folder_checked(uuid, text, text, timestamptz)
to authenticated;


create function public.update_project_checked(
    p_project_id uuid,
    p_name text,
    p_description text,
    p_pin text,
    p_expected_updated_at timestamptz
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
    if v_user_id is null then
        return jsonb_build_object('ok', false, 'code', 'AUTH_REQUIRED');
    end if;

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

    if p_expected_updated_at is null or not isfinite(p_expected_updated_at) then
        return jsonb_build_object('ok', false, 'code', 'INVALID_VERSION');
    end if;

    update overthink_private.projects
    set name = btrim(p_name),
        description = coalesce(p_description, ''),
        updated_at = greatest(clock_timestamp(), updated_at + interval '1 microsecond')
    where id = p_project_id
      and user_id = v_user_id
      and updated_at = p_expected_updated_at;

    if not found then
        if not exists (
            select 1
            from overthink_private.projects
            where id = p_project_id
              and user_id = v_user_id
        ) then
            return jsonb_build_object('ok', false, 'code', 'PROJECT_NOT_FOUND');
        end if;

        return jsonb_build_object('ok', false, 'code', 'VERSION_CONFLICT');
    end if;

    return jsonb_build_object(
        'ok', true,
        'code', 'PROJECT_UPDATED'
    );
end;
$$;

revoke all on function public.update_project_checked(uuid, text, text, text, timestamptz)
from public, anon, authenticated;

grant execute on function public.update_project_checked(uuid, text, text, text, timestamptz)
to authenticated;


create function public.update_idea_checked(
    p_idea_id uuid,
    p_content text,
    p_pin text,
    p_expected_updated_at timestamptz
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
    if v_user_id is null then
        return jsonb_build_object('ok', false, 'code', 'AUTH_REQUIRED');
    end if;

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

    if p_expected_updated_at is null or not isfinite(p_expected_updated_at) then
        return jsonb_build_object('ok', false, 'code', 'INVALID_VERSION');
    end if;

    update overthink_private.ideas
    set content = p_content,
        updated_at = greatest(clock_timestamp(), updated_at + interval '1 microsecond')
    where id = p_idea_id
      and user_id = v_user_id
      and updated_at = p_expected_updated_at;

    if not found then
        if not exists (
            select 1
            from overthink_private.ideas
            where id = p_idea_id
              and user_id = v_user_id
        ) then
            return jsonb_build_object('ok', false, 'code', 'IDEA_NOT_FOUND');
        end if;

        return jsonb_build_object('ok', false, 'code', 'VERSION_CONFLICT');
    end if;

    return jsonb_build_object(
        'ok', true,
        'code', 'IDEA_UPDATED'
    );
end;
$$;

revoke all on function public.update_idea_checked(uuid, text, text, timestamptz)
from public, anon, authenticated;

grant execute on function public.update_idea_checked(uuid, text, text, timestamptz)
to authenticated;


notify pgrst, 'reload schema';

commit;
