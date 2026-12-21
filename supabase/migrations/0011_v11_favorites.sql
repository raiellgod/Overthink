-- Favoritos: metadados da aba, sem leitura de conteúdo nem alteração da versão do texto.
begin;

create function public.v11_set_favorite(
    p_area text, p_token text, p_id uuid,
    p_expected_favorite boolean, p_favorite boolean
)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
    u uuid := auth.uid();
    s uuid := overthink_private.v11_auth_session();
    a overthink_private.v11_sessions%rowtype;
    old_favorite boolean;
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
    if p_expected_favorite is null or p_favorite is null then
        return jsonb_build_object('ok',false,'code','INVALID_FAVORITE');
    end if;
    select favorite into old_favorite from overthink_private.v11_entries
        where user_id=u and area=p_area and id=p_id for update;
    if a.idle_until<=clock_timestamp() or a.hard_until<=clock_timestamp() then
        return jsonb_build_object('ok',false,'code','VAULT_LOCKED');
    end if;
    if old_favorite is null then return jsonb_build_object('ok',false,'code','NOT_FOUND'); end if;
    if old_favorite is distinct from p_expected_favorite then
        return jsonb_build_object('ok',false,'code','FAVORITE_CONFLICT');
    end if;
    update overthink_private.v11_entries set favorite=p_favorite
        where user_id=u and area=p_area and id=p_id;
    return jsonb_build_object('ok',true,'code','FAVORITE_SET','favorite',p_favorite);
end;
$$;

revoke all on function public.v11_set_favorite(text,text,uuid,boolean,boolean)
    from public,anon,authenticated;
grant execute on function public.v11_set_favorite(text,text,uuid,boolean,boolean)
    to authenticated;
commit;
