-- Transferências atômicas. Somente o texto aberto na aba de origem pode ser transferido.
begin;

create function public.v11_transfer_entry(
    p_area text, p_token text, p_id uuid, p_expected timestamptz, p_action text
)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
    u uuid := auth.uid();
    s uuid := overthink_private.v11_auth_session();
    a overthink_private.v11_sessions%rowtype;
    e overthink_private.v11_entries%rowtype;
    dest text;
    new_id uuid;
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
    if p_action is null or p_action not in ('copy','move') then
        return jsonb_build_object('ok',false,'code','INVALID_ACTION');
    end if;
    dest:=case p_area when 'thoughts' then 'projects' else 'thoughts' end;
    select * into e from overthink_private.v11_entries where user_id=u and area=p_area and id=p_id for update;
    if not found then return jsonb_build_object('ok',false,'code','NOT_FOUND'); end if;
    if a.idle_until<=clock_timestamp() or a.hard_until<=clock_timestamp() then
        return jsonb_build_object('ok',false,'code','VAULT_LOCKED');
    end if;
    if p_expected is distinct from e.updated_at then
        return jsonb_build_object('ok',false,'code','VERSION_CONFLICT');
    end if;
    if a.opened_entry is distinct from e.id or a.opened_version is distinct from e.updated_at then
        return jsonb_build_object('ok',false,'code',
            case when e.individual_pin_hash is not null then 'INDIVIDUAL_PIN_REQUIRED' else 'ENTRY_NOT_OPEN' end);
    end if;
    -- Nova identidade em ambos os casos: evita colisões, reuso de autorizações
    -- e rascunhos antigos no destino. Origem legada só acompanha a movimentação.
    new_id:=gen_random_uuid();
    n:=clock_timestamp();
    if p_action='copy' then
        insert into overthink_private.v11_entries(
            user_id, area, id, folder_id, content, individual_pin_hash, preview_hidden,
            favorite, created_at, updated_at)
        values(u,dest,new_id,null,e.content,e.individual_pin_hash,e.preview_hidden,e.favorite,n,n);
    else
        update overthink_private.v11_entries
        set area=dest,id=new_id,folder_id=null,
            updated_at=greatest(n,updated_at+interval '1 microsecond')
        where user_id=u and area=p_area and id=e.id;
    end if;
    -- Consumir a autorização do item. Não abrir nem prolongar a aba de destino.
    update overthink_private.v11_sessions set opened_entry=null,opened_version=null
        where user_id=u and auth_session_id=s;
    return jsonb_build_object('ok',true,'code',case p_action when 'copy' then 'ENTRY_COPIED' else 'ENTRY_MOVED' end);
end;
$$;
revoke all on function public.v11_transfer_entry(text,text,uuid,timestamptz,text) from public,anon,authenticated;
grant execute on function public.v11_transfer_entry(text,text,uuid,timestamptz,text) to authenticated;
commit;
