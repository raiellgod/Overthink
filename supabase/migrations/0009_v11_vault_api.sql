begin;

-- Instalação não ativa o modelo. A interface antiga continua operacional.
create table overthink_private.v11_sessions (
    user_id uuid not null references auth.users(id) on delete cascade,
    auth_session_id uuid not null,
    area text not null check (area in ('thoughts', 'projects')),
    token_hash bytea not null,
    pin_revision bytea not null,
    idle_until timestamptz not null,
    hard_until timestamptz not null,
    opened_entry uuid,
    opened_version timestamptz,
    primary key (user_id, auth_session_id)
);
alter table overthink_private.v11_sessions enable row level security;
revoke all on overthink_private.v11_sessions from public, anon, authenticated;

create function overthink_private.v11_auth_session()
returns uuid language sql stable set search_path = ''
as $$
    select s.id from auth.sessions s
    where s.user_id = auth.uid()
      and s.id::text = auth.jwt()->>'session_id'
$$;

create function overthink_private.v11_active()
returns boolean language plpgsql set search_path = ''
as $$
declare v_active boolean;
begin
    select activated_at is not null into v_active
    from overthink_private.v11_storage_state where singleton for share;
    return coalesce(v_active, false);
end;
$$;

create function public.v11_unlock(p_area text, p_pin text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
    u uuid := auth.uid();
    s uuid := overthink_private.v11_auth_session();
    r jsonb;
    t text;
    h bytea;
begin
    if u is null or s is null then
        return jsonb_build_object('ok',false,'code','AUTH_REQUIRED');
    end if;
    if not overthink_private.v11_active() then
        return jsonb_build_object('ok',false,'code','V11_NOT_ACTIVE');
    end if;
    if p_area is null or p_area not in ('thoughts','projects') then
        return jsonb_build_object('ok',false,'code','INVALID_AREA');
    end if;
    perform overthink_private.lock_pin_account(u);
    -- Uma tentativa de trocar a aba encerra a autorização anterior.
    delete from overthink_private.v11_sessions where user_id=u and auth_session_id=s;
    r := overthink_private.require_default_pin(u,'default',p_pin);
    if not coalesce((r->>'ok')::boolean,false) then return r; end if;
    select extensions.digest(default_pin_hash,'sha256') into h
    from overthink_private.privacy_settings where user_id=u;
    t := encode(extensions.gen_random_bytes(32),'hex');
    insert into overthink_private.v11_sessions
        (user_id,auth_session_id,area,token_hash,pin_revision,idle_until,hard_until)
    values (u,s,p_area,extensions.digest(t,'sha256'),h,
        clock_timestamp()+interval '15 minutes',clock_timestamp()+interval '8 hours');
    return jsonb_build_object('ok',true,'code','VAULT_UNLOCKED','token',t);
end;
$$;

-- API de operações: argumentos explícitos, sem SQL dinâmico de cliente.
-- Token efêmero vinculado à sessão de autenticação e à aba.
create function public.v11_vault(
    p_area text, p_token text, p_action text,
    p_id uuid default null, p_folder uuid default null,
    p_text text default null, p_expected timestamptz default null,
    p_pin text default null, p_hidden boolean default null
)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
    u uuid := auth.uid();
    s uuid := overthink_private.v11_auth_session();
    a overthink_private.v11_sessions%rowtype;
    e overthink_private.v11_entries%rowtype;
    f overthink_private.v11_folders%rowtype;
    r jsonb;
    h text;
    n timestamptz;
begin
    if u is null or s is null then
        return jsonb_build_object('ok',false,'code','AUTH_REQUIRED');
    end if;
    if not overthink_private.v11_active() then
        return jsonb_build_object('ok',false,'code','V11_NOT_ACTIVE');
    end if;
    perform overthink_private.lock_pin_account(u);
    select * into a from overthink_private.v11_sessions
        where user_id=u and auth_session_id=s and area=p_area
        and token_hash=extensions.digest(p_token,'sha256')
        and idle_until>clock_timestamp() and hard_until>clock_timestamp()
        and pin_revision=(select extensions.digest(default_pin_hash,'sha256')
            from overthink_private.privacy_settings where user_id=u)
        for update;
    if not found then return jsonb_build_object('ok',false,'code','VAULT_LOCKED'); end if;

    if p_action='close' then
        delete from overthink_private.v11_sessions where user_id=u and auth_session_id=s;
        return jsonb_build_object('ok',true,'code','VAULT_CLOSED');
    elsif p_action='activity' then
        -- Somente eventos efetivos da interface devem chamar esta operação.
        update overthink_private.v11_sessions
            set idle_until=least(hard_until,clock_timestamp()+interval '15 minutes')
            where user_id=u and auth_session_id=s;
        return jsonb_build_object('ok',true,'code','ACTIVITY_RECORDED');
    elsif p_action in ('list','close_item','show_folder','open_entry') then
        update overthink_private.v11_sessions set opened_entry=null,opened_version=null
            where user_id=u and auth_session_id=s;
    end if;

    if p_action='close_item' then
        return jsonb_build_object('ok',true,'code','ITEM_CLOSED');
    elsif p_action='list' then
        return jsonb_build_object('ok',true,'folders',(
            select coalesce(jsonb_agg(jsonb_build_object('id',id,
                'name',left(ltrim(name),1)||repeat('•',8),
                'created_at',created_at,'updated_at',updated_at) order by updated_at desc),'[]'::jsonb)
            from overthink_private.v11_folders where user_id=u and area=p_area
        ),'entries',(
            select coalesce(jsonb_agg(jsonb_build_object('id',id,'folder_id',folder_id,
                'preview',case when preview_hidden then null else left(content,20)||
                    case when char_length(content)>20 then '…' else '' end end,
                'preview_hidden',preview_hidden,'individual',individual_pin_hash is not null,
                'favorite',favorite,'created_at',created_at,'updated_at',updated_at)
                order by updated_at desc),'[]'::jsonb)
            from overthink_private.v11_entries where user_id=u and area=p_area
        ));
    end if;

    if p_action in ('create_folder','rename_folder','show_folder','delete_folder') then
        if p_action in ('create_folder','rename_folder') and
           (p_text is null or btrim(p_text)='' or char_length(p_text)>255) then
            return jsonb_build_object('ok',false,'code','INVALID_NAME');
        end if;
        if p_action='create_folder' then
            insert into overthink_private.v11_folders(user_id,area,name)
                values(u,p_area,btrim(p_text)) returning * into f;
            return jsonb_build_object('ok',true,'id',f.id,'updated_at',f.updated_at);
        end if;
        select * into f from overthink_private.v11_folders
            where user_id=u and area=p_area and id=p_id for update;
        if not found then return jsonb_build_object('ok',false,'code','NOT_FOUND'); end if;
        if p_action='show_folder' then
            return jsonb_build_object('ok',true,'id',f.id,'name',f.name,'updated_at',f.updated_at);
        end if;
        if p_expected is distinct from f.updated_at then
            return jsonb_build_object('ok',false,'code','VERSION_CONFLICT');
        end if;
        if p_action='rename_folder' then
            update overthink_private.v11_folders set name=btrim(p_text),
                updated_at=greatest(clock_timestamp(),updated_at+interval '1 microsecond')
                where user_id=u and area=p_area and id=p_id returning updated_at into n;
            return jsonb_build_object('ok',true,'updated_at',n);
        end if;
        -- Excluir pasta mantendo os textos avulsos; nunca contorna PIN individual.
        update overthink_private.v11_entries set folder_id=null,
            updated_at=greatest(clock_timestamp(),updated_at+interval '1 microsecond')
            where user_id=u and area=p_area and folder_id=p_id;
        delete from overthink_private.v11_folders where user_id=u and area=p_area and id=p_id;
        return jsonb_build_object('ok',true,'code','FOLDER_DELETED_KEEP_ENTRIES');
    end if;

    if p_action in ('create_entry','update_entry') and
        (p_text is null or btrim(p_text)='') then
        return jsonb_build_object('ok',false,'code','EMPTY_CONTENT');
    end if;
    if p_action in ('create_entry','move_entry') and p_folder is not null
        and not exists(select 1 from overthink_private.v11_folders
            where user_id=u and area=p_area and id=p_folder) then
        return jsonb_build_object('ok',false,'code','NOT_FOUND');
    end if;
    if p_action='create_entry' then
        if p_pin is not null then
            if not overthink_private.valid_pin(p_pin) then
                return jsonb_build_object('ok',false,'code','INVALID_PIN_FORMAT');
            end if;
            h := overthink_private.hash_pin(p_pin);
        end if;
        insert into overthink_private.v11_entries(user_id,area,folder_id,content,individual_pin_hash,preview_hidden)
            values(u,p_area,p_folder,p_text,h,coalesce(p_hidden,h is not null)) returning * into e;
        return jsonb_build_object('ok',true,'id',e.id,'updated_at',e.updated_at);
    end if;

    if p_action not in ('open_entry','update_entry','move_entry','delete_entry') or p_action is null then
        return jsonb_build_object('ok',false,'code','INVALID_ACTION');
    end if;
    select * into e from overthink_private.v11_entries
        where user_id=u and area=p_area and id=p_id for update;
    if not found then return jsonb_build_object('ok',false,'code','NOT_FOUND'); end if;
    if p_action='open_entry' then
        if e.individual_pin_hash is not null then
            if p_pin is null then return jsonb_build_object('ok',false,'code','INDIVIDUAL_PIN_REQUIRED'); end if;
            r := overthink_private.verify_pin(u,'v11:'||p_area||':'||p_id::text,p_pin,e.individual_pin_hash);
            if not coalesce((r->>'ok')::boolean,false) then return r; end if;
        end if;
        update overthink_private.v11_sessions set opened_entry=e.id,opened_version=e.updated_at
            where user_id=u and auth_session_id=s;
        return jsonb_build_object('ok',true,'id',e.id,'content',e.content,
            'folder_id',e.folder_id,'updated_at',e.updated_at,'preview_hidden',e.preview_hidden,
            'individual',e.individual_pin_hash is not null);
    end if;
    if e.individual_pin_hash is not null and
       (a.opened_entry is distinct from e.id or a.opened_version is distinct from e.updated_at) then
        return jsonb_build_object('ok',false,'code','INDIVIDUAL_PIN_REQUIRED');
    end if;
    if p_expected is distinct from e.updated_at then
        return jsonb_build_object('ok',false,'code','VERSION_CONFLICT');
    end if;
    if p_action='delete_entry' then
        delete from overthink_private.v11_entries where user_id=u and area=p_area and id=p_id;
        update overthink_private.v11_sessions set opened_entry=null,opened_version=null
            where user_id=u and auth_session_id=s;
        return jsonb_build_object('ok',true,'code','ENTRY_DELETED');
    end if;
    update overthink_private.v11_entries set
        content=case when p_action='update_entry' then p_text else content end,
        folder_id=case when p_action='move_entry' then p_folder else folder_id end,
        preview_hidden=case when p_action='update_entry' then coalesce(p_hidden,preview_hidden) else preview_hidden end,
        updated_at=greatest(clock_timestamp(),updated_at+interval '1 microsecond')
        where user_id=u and area=p_area and id=p_id returning updated_at into n;
    update overthink_private.v11_sessions set opened_version=n
        where user_id=u and auth_session_id=s and opened_entry=p_id;
    return jsonb_build_object('ok',true,'updated_at',n);
end;
$$;

-- Defesa adicional contra escritas legadas que já estavam em trânsito.
create function overthink_private.v11_guard_legacy()
returns trigger language plpgsql set search_path = ''
as $$
begin
    if overthink_private.v11_active() then
        -- Preservar o cascade de exclusão da conta pela administração.
        if tg_op='DELETE' and not exists(select 1 from auth.users where id=old.user_id) then
            return old;
        end if;
        raise exception 'LEGACY_STORAGE_DISABLED';
    end if;
    if tg_op='DELETE' then return old; end if;
    return new;
end;
$$;

create trigger v11_guard_legacy before insert or update or delete on overthink_private.thoughts
for each row execute function overthink_private.v11_guard_legacy();
create trigger v11_guard_legacy before insert or update or delete on overthink_private.folders
for each row execute function overthink_private.v11_guard_legacy();
create trigger v11_guard_legacy before insert or update or delete on overthink_private.projects
for each row execute function overthink_private.v11_guard_legacy();
create trigger v11_guard_legacy before insert or update or delete on overthink_private.ideas
for each row execute function overthink_private.v11_guard_legacy();

-- Administrativa, para ensaio com rollback nesta fase. Não chamar em produção.
create function overthink_private.activate_v11_storage()
returns void language plpgsql security invoker set search_path = ''
as $$
declare
    v_active timestamptz;
    fn record;
begin
    select activated_at into v_active from overthink_private.v11_storage_state where singleton for update;
    if not found or v_active is not null then raise exception 'V11_ALREADY_ACTIVE'; end if;
    lock table overthink_private.thoughts,overthink_private.folders,
        overthink_private.projects,overthink_private.ideas in access exclusive mode nowait;
    perform overthink_private.refresh_v11_snapshot();
    for fn in select p.oid::regprocedure as sig from pg_catalog.pg_proc p
        join pg_catalog.pg_namespace n on n.oid=p.pronamespace
        where n.nspname='public' and p.proname in (
            'list_thoughts','create_thought','read_thought','update_thought','delete_thought','change_thought_pin',
            'list_folders','create_folder','update_folder','delete_folder',
            'list_projects','create_project','read_project','update_project','delete_project',
            'list_ideas','create_idea','read_idea','update_idea','delete_idea',
            'transfer_thought_to_project','transfer_idea_to_thought',
            'update_thought_checked','update_folder_checked','update_project_checked','update_idea_checked'
        )
    loop
        execute format('revoke all on function %s from public, anon, authenticated',fn.sig);
    end loop;
    update overthink_private.v11_storage_state set activated_at=clock_timestamp() where singleton;
end;
$$;

revoke all on function overthink_private.v11_auth_session(),
    overthink_private.v11_active(),overthink_private.v11_guard_legacy(),
    overthink_private.activate_v11_storage() from public,anon,authenticated;
revoke all on function public.v11_unlock(text,text),
    public.v11_vault(text,text,text,uuid,uuid,text,timestamptz,text,boolean)
    from public,anon,authenticated;
grant execute on function public.v11_unlock(text,text),
    public.v11_vault(text,text,text,uuid,uuid,text,timestamptz,text,boolean)
    to authenticated;

commit;
