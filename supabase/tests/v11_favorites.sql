-- Executar integralmente exclusivamente no DEV ativo, após 0011.
-- Dados fictícios, removidos pelo rollback.
begin;
do $$
begin
    if not overthink_private.v11_active() then raise exception 'TEST_REQUIRES_ACTIVE_DEV'; end if;
    if has_function_privilege('anon','public.v11_set_favorite(text,text,uuid,boolean,boolean)','execute')
        or not has_function_privilege('authenticated','public.v11_set_favorite(text,text,uuid,boolean,boolean)','execute')
        then raise exception 'FAIL 01: privilégios'; end if;
end;
$$;
insert into auth.users(id,email) values
 ('10000000-0000-4000-8000-000000000121','v11-favorite-a@example.invalid'),
 ('10000000-0000-4000-8000-000000000122','v11-favorite-b@example.invalid');
insert into auth.sessions(id,user_id,created_at,updated_at) values
 ('20000000-0000-4000-8000-000000000121','10000000-0000-4000-8000-000000000121',now(),now()),
 ('20000000-0000-4000-8000-000000000122','10000000-0000-4000-8000-000000000122',now(),now()),
 ('20000000-0000-4000-8000-000000000123','10000000-0000-4000-8000-000000000121',now(),now());
insert into overthink_private.privacy_settings(user_id,default_pin_hash) values
 ('10000000-0000-4000-8000-000000000121',overthink_private.hash_pin('739251')),
 ('10000000-0000-4000-8000-000000000122',overthink_private.hash_pin('739251'));

set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000121';
set local request.jwt.claims='{"sub":"10000000-0000-4000-8000-000000000121","session_id":"20000000-0000-4000-8000-000000000121","role":"authenticated"}';
do $$
declare t text; e uuid; f uuid; r jsonb; before_item jsonb; after_item jsonb; plain uuid;
begin
    t:=public.v11_unlock('thoughts','739251')->>'token';
    f:=(public.v11_vault('thoughts',t,'create_folder',p_text=>'FIXTURE PASTA')->>'id')::uuid;
    e:=(public.v11_vault('thoughts',t,'create_entry',p_folder=>f,p_text=>'FIXTURE OCULTA',p_pin=>'825194',p_hidden=>true)->>'id')::uuid;
    plain:=(public.v11_vault('thoughts',t,'create_entry',p_text=>'FIXTURE AVULSA')->>'id')::uuid;
    select x into before_item from jsonb_array_elements(public.v11_vault('thoughts',t,'list')->'entries') x where x->>'id'=e::text;
    if t is null or f is null or e is null or plain is null or before_item->'favorite' is distinct from 'false'::jsonb
        then raise exception 'FAIL 02: fixtures e valor inicial'; end if;
    if public.v11_set_favorite('thoughts','invalid',e,false,true)->>'code' is distinct from 'VAULT_LOCKED'
        then raise exception 'FAIL 03: token'; end if;
    if public.v11_set_favorite('projects',t,e,false,true)->>'code' is distinct from 'VAULT_LOCKED'
        then raise exception 'FAIL 04: área'; end if;
    if public.v11_set_favorite('thoughts',t,e,null,true)->>'code' is distinct from 'INVALID_FAVORITE'
        or public.v11_set_favorite('thoughts',t,e,false,null)->>'code' is distinct from 'INVALID_FAVORITE'
        then raise exception 'FAIL 05: parâmetros nulos'; end if;
    r:=public.v11_set_favorite('thoughts',t,e,false,true);
    if r is distinct from '{"ok":true,"code":"FAVORITE_SET","favorite":true}'::jsonb
        then raise exception 'FAIL 06: marcar item protegido, retorno mínimo'; end if;
    select x into after_item from jsonb_array_elements(public.v11_vault('thoughts',t,'list')->'entries') x where x->>'id'=e::text;
    if after_item->'favorite' is distinct from 'true'::jsonb or after_item->'preview' is distinct from 'null'::jsonb or after_item ? 'content'
        then raise exception 'FAIL 07: listagem e prévia oculta'; end if;
    if (after_item - 'favorite') is distinct from (before_item - 'favorite')
        then raise exception 'FAIL 08: datas, pasta, proteção e demais metadados preservados'; end if;
    if public.v11_vault('thoughts',t,'open_entry',e)->>'code' is distinct from 'INDIVIDUAL_PIN_REQUIRED'
        then raise exception 'FAIL 09: PIN individual obrigatório'; end if;
    if public.v11_set_favorite('thoughts',t,e,false,false)->>'code' is distinct from 'FAVORITE_CONFLICT'
        then raise exception 'FAIL 10: conflito'; end if;
    select x into after_item from jsonb_array_elements(public.v11_vault('thoughts',t,'list')->'entries') x where x->>'id'=e::text;
    if after_item->'favorite' is distinct from 'true'::jsonb then raise exception 'FAIL 11: conflito sem mutação'; end if;
    if public.v11_set_favorite('thoughts',t,plain,false,true)->>'code' is distinct from 'FAVORITE_SET'
        then raise exception 'FAIL 12: avulso'; end if;
    if public.v11_vault('thoughts',t,'close')->>'code' is distinct from 'VAULT_CLOSED'
        then raise exception 'FAIL 13: fechamento'; end if;
    if public.v11_set_favorite('thoughts',t,e,true,false)->>'code' is distinct from 'VAULT_LOCKED'
        then raise exception 'FAIL 13: revogação'; end if;
    t:=public.v11_unlock('thoughts','739251')->>'token';
    select x into after_item from jsonb_array_elements(public.v11_vault('thoughts',t,'list')->'entries') x where x->>'id'=e::text;
    if after_item->'favorite' is distinct from 'true'::jsonb then raise exception 'FAIL 14: persistência'; end if;
    if public.v11_set_favorite('thoughts',t,e,true,false)->>'code' is distinct from 'FAVORITE_SET'
        then raise exception 'FAIL 15: remover favorito'; end if;
    select x into after_item from jsonb_array_elements(public.v11_vault('thoughts',t,'list')->'entries') x where x->>'id'=e::text;
    if after_item is distinct from before_item then raise exception 'FAIL 16: remoção preserva metadados'; end if;
    perform set_config('overthink.test.favorite_token',t,true);
    perform set_config('overthink.test.favorite_entry',e::text,true);
end;
$$;
set local request.jwt.claims='{"sub":"10000000-0000-4000-8000-000000000121","session_id":"20000000-0000-4000-8000-000000000123","role":"authenticated"}';
do $$
begin
    if public.v11_set_favorite('thoughts',current_setting('overthink.test.favorite_token'),current_setting('overthink.test.favorite_entry')::uuid,false,true)->>'code'
        is distinct from 'VAULT_LOCKED' then raise exception 'FAIL 17: outra sessão da mesma conta'; end if;
end;
$$;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000122';
set local request.jwt.claims='{"sub":"10000000-0000-4000-8000-000000000122","session_id":"20000000-0000-4000-8000-000000000122","role":"authenticated"}';
do $$
declare t text;
begin
    t:=public.v11_unlock('thoughts','739251')->>'token';
    if public.v11_set_favorite('thoughts',t,current_setting('overthink.test.favorite_entry')::uuid,false,true)->>'code'
        is distinct from 'NOT_FOUND' then raise exception 'FAIL 18: isolamento de contas'; end if;
end;
$$;
reset role;
update overthink_private.v11_sessions set idle_until=clock_timestamp()-interval '1 second'
where user_id='10000000-0000-4000-8000-000000000121';
set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000121';
set local request.jwt.claims='{"sub":"10000000-0000-4000-8000-000000000121","session_id":"20000000-0000-4000-8000-000000000121","role":"authenticated"}';
do $$
begin
    if public.v11_set_favorite('thoughts',current_setting('overthink.test.favorite_token'),current_setting('overthink.test.favorite_entry')::uuid,false,true)->>'code'
        is distinct from 'VAULT_LOCKED' then raise exception 'FAIL 19: expiração'; end if;
end;
$$;
reset role;
select '19/19 V11 FAVORITES TESTS PASSED' as result;
rollback;
