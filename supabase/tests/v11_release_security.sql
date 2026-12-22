-- Auditoria sem fixtures nem escritas. Executar no DEV ativo; após cutover,
-- pode ser repetida na produção, sem retornar dados de usuários.
begin read only;
do $$
declare
    role_name text; rel_name text; signature text; fn record;
    state_active boolean;
begin
    select activated_at is not null into state_active from overthink_private.v11_storage_state where singleton;
    if state_active is distinct from true then raise exception 'FAIL 01: modelo não ativo'; end if;
    foreach rel_name in array array['v11_storage_state','v11_folders','v11_entries','v11_sessions'] loop
        if not exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
            where n.nspname='overthink_private' and c.relname=rel_name and c.relrowsecurity)
            then raise exception 'FAIL 02: RLS %',rel_name; end if;
        foreach role_name in array array['anon','authenticated'] loop
            if has_table_privilege(role_name,'overthink_private.'||rel_name,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
                then raise exception 'FAIL 03: acesso direto %',rel_name; end if;
        end loop;
    end loop;
    foreach signature in array array[
        'public.v11_unlock(text,text)',
        'public.v11_vault(text,text,text,uuid,uuid,text,timestamptz,text,boolean)',
        'public.v11_manage_entry_pin(text,text,uuid,text,timestamptz,text,text)',
        'public.v11_set_favorite(text,text,uuid,boolean,boolean)',
        'public.v11_transfer_entry(text,text,uuid,timestamptz,text)'
    ] loop
        if has_function_privilege('anon',signature,'execute') or not has_function_privilege('authenticated',signature,'execute')
            then raise exception 'FAIL 04: privilégios RPC %',signature; end if;
    end loop;
    foreach signature in array array[
        'overthink_private.refresh_v11_snapshot()',
        'overthink_private.activate_v11_storage()'
    ] loop
        if has_function_privilege('anon',signature,'execute') or has_function_privilege('authenticated',signature,'execute')
            then raise exception 'FAIL 05: função administrativa exposta'; end if;
    end loop;
    for fn in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid=p.pronamespace
        where n.nspname='public' and p.proname in (
            'list_thoughts','create_thought','read_thought','update_thought','delete_thought','change_thought_pin',
            'list_folders','create_folder','update_folder','delete_folder',
            'list_projects','create_project','read_project','update_project','delete_project',
            'list_ideas','create_idea','read_idea','update_idea','delete_idea',
            'transfer_thought_to_project','transfer_idea_to_thought',
            'update_thought_checked','update_folder_checked','update_project_checked','update_idea_checked'
        )
    loop
        if has_function_privilege('anon',fn.sig::oid,'execute') or has_function_privilege('authenticated',fn.sig::oid,'execute')
            then raise exception 'FAIL 06: RPC legada exposta %',fn.sig; end if;
    end loop;
    foreach rel_name in array array['thoughts','folders','projects','ideas'] loop
        if not exists(select 1 from pg_trigger t join pg_class c on c.oid=t.tgrelid
            join pg_namespace n on n.oid=c.relnamespace where n.nspname='overthink_private'
            and c.relname=rel_name and t.tgname='v11_guard_legacy' and t.tgenabled in ('O','A'))
            then raise exception 'FAIL 07: escrita legada sem guarda %',rel_name; end if;
    end loop;
    if exists(select 1 from overthink_private.v11_entries e left join overthink_private.v11_folders f
        on f.user_id=e.user_id and f.area=e.area and f.id=e.folder_id
        where e.folder_id is not null and f.id is null)
        then raise exception 'FAIL 08: vínculo inválido'; end if;
end;
$$;
select '8/8 V11 RELEASE SECURITY TESTS PASSED' as result;
rollback;
