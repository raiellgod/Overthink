begin;

-- O PIN universal autoriza uma alteração explícita de proteção, nunca uma leitura.
create function public.v11_manage_entry_pin(
    p_area text, p_token text, p_id uuid, p_action text,
    p_expected timestamptz, p_universal_pin text, p_new_pin text default null
)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
    u uuid := auth.uid();
    s uuid := overthink_private.v11_auth_session();
    a overthink_private.v11_sessions%rowtype;
    e overthink_private.v11_entries%rowtype;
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

    -- Uma tentativa de recuperação encerra a autorização individual anterior.
    update overthink_private.v11_sessions set opened_entry=null,opened_version=null
        where user_id=u and auth_session_id=s;
    if p_action is null or p_action not in ('set_pin','remove_pin','delete') then
        return jsonb_build_object('ok',false,'code','INVALID_ACTION');
    end if;
    if p_action='set_pin' then
        if p_new_pin is null or not overthink_private.valid_pin(p_new_pin) then
            return jsonb_build_object('ok',false,'code','INVALID_PIN_FORMAT');
        end if;
    elsif p_new_pin is not null then
        return jsonb_build_object('ok',false,'code','INVALID_ACTION');
    end if;

    -- Compartilhar o limite de tentativas da autenticação universal.
    -- Falhas voltam como JSON para preservar o registro de tentativas.
    r := overthink_private.require_default_pin(u,'default',p_universal_pin);
    if not coalesce((r->>'ok')::boolean,false) then return r; end if;
    select * into e from overthink_private.v11_entries
        where user_id=u and area=p_area and id=p_id for update;
    if not found then return jsonb_build_object('ok',false,'code','NOT_FOUND'); end if;
    if p_expected is distinct from e.updated_at then
        return jsonb_build_object('ok',false,'code','VERSION_CONFLICT');
    end if;
    if p_action in ('remove_pin','delete') and e.individual_pin_hash is null then
        return jsonb_build_object('ok',false,'code','NO_INDIVIDUAL_PIN');
    end if;
    if p_action='set_pin' then
        h := overthink_private.hash_pin(p_new_pin);
    end if;
    if a.idle_until<=clock_timestamp() or a.hard_until<=clock_timestamp() then
        return jsonb_build_object('ok',false,'code','VAULT_LOCKED');
    end if;

    -- Invalidar permissões individuais também em outros dispositivos.
    update overthink_private.v11_sessions set opened_entry=null,opened_version=null
        where user_id=u and area=p_area and opened_entry=p_id;
    if p_action='delete' then
        delete from overthink_private.v11_entries where user_id=u and area=p_area and id=p_id;
        return jsonb_build_object('ok',true,'code','ENTRY_DELETED');
    end if;
    update overthink_private.v11_entries set
        individual_pin_hash=h,
        preview_hidden=case when p_action='set_pin' then true else preview_hidden end,
        updated_at=greatest(clock_timestamp(),updated_at+interval '1 microsecond')
        where user_id=u and area=p_area and id=p_id returning updated_at into n;
    return jsonb_build_object('ok',true,
        'code',case when p_action='set_pin' then 'PIN_SET' else 'PIN_REMOVED' end,
        'updated_at',n);
end;
$$;
revoke all on function public.v11_manage_entry_pin(text,text,uuid,text,timestamptz,text,text)
    from public,anon,authenticated;
grant execute on function public.v11_manage_entry_pin(text,text,uuid,text,timestamptz,text,text)
    to authenticated;
commit;
