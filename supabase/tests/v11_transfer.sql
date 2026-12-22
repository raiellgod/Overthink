-- Exclusivamente DEV ativo após 0012; fixtures revertidas por rollback.
begin;
do $$
begin
    if not overthink_private.v11_active() then raise exception 'TEST_REQUIRES_ACTIVE_DEV'; end if;
    if has_function_privilege('anon','public.v11_transfer_entry(text,text,uuid,timestamptz,text)','execute')
      or not has_function_privilege('authenticated','public.v11_transfer_entry(text,text,uuid,timestamptz,text)','execute')
      then raise exception 'FAIL 01: privilégios'; end if;
end;
$$;
insert into auth.users(id,email) values
 ('10000000-0000-4000-8000-000000000141','v11-transfer-a@example.invalid'),
 ('10000000-0000-4000-8000-000000000142','v11-transfer-b@example.invalid');
insert into auth.sessions(id,user_id,created_at,updated_at) values
 ('20000000-0000-4000-8000-000000000141','10000000-0000-4000-8000-000000000141',now(),now()),
 ('20000000-0000-4000-8000-000000000142','10000000-0000-4000-8000-000000000142',now(),now());
insert into overthink_private.privacy_settings(user_id,default_pin_hash) values
 ('10000000-0000-4000-8000-000000000141',overthink_private.hash_pin('739251')),
 ('10000000-0000-4000-8000-000000000142',overthink_private.hash_pin('739251'));
set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000141';
set local request.jwt.claims='{"sub":"10000000-0000-4000-8000-000000000141","session_id":"20000000-0000-4000-8000-000000000141","role":"authenticated"}';
do $$
declare t text; t2 text; f uuid; e uuid; common uuid; v timestamptz; cv timestamptz; r jsonb; x jsonb; copied uuid; moved uuid; src_created text;
begin
    t:=public.v11_unlock('thoughts','739251')->>'token';
    f:=(public.v11_vault('thoughts',t,'create_folder',p_text=>'FIXTURE PASTA')->>'id')::uuid;
    r:=public.v11_vault('thoughts',t,'create_entry',p_folder=>f,p_text=>'FIXTURE PROTEGIDA',p_pin=>'825194',p_hidden=>true);
    e:=(r->>'id')::uuid; v:=(r->>'updated_at')::timestamptz;
    r:=public.v11_vault('thoughts',t,'create_entry',p_text=>'FIXTURE COMUM'); common:=(r->>'id')::uuid; cv:=(r->>'updated_at')::timestamptz;
    if t is null or f is null or e is null or common is null then raise exception 'FAIL 02: fixtures'; end if;
    if public.v11_transfer_entry('thoughts','invalid',e,v,'copy')->>'code' is distinct from 'VAULT_LOCKED'
       or public.v11_transfer_entry('projects',t,e,v,'copy')->>'code' is distinct from 'VAULT_LOCKED'
       then raise exception 'FAIL 03: token ou área'; end if;
    if public.v11_transfer_entry('thoughts',t,e,v,'bad')->>'code' is distinct from 'INVALID_ACTION'
       then raise exception 'FAIL 04: ação inválida'; end if;
    if public.v11_transfer_entry('thoughts',t,e,v,'copy')->>'code' is distinct from 'INDIVIDUAL_PIN_REQUIRED'
       then raise exception 'FAIL 05: PIN necessário'; end if;
    if public.v11_transfer_entry('thoughts',t,common,cv,'copy')->>'code' is distinct from 'ENTRY_NOT_OPEN'
       then raise exception 'FAIL 06: comum também precisa estar aberto'; end if;
    if public.v11_set_favorite('thoughts',t,e,false,true)->>'code' is distinct from 'FAVORITE_SET'
       then raise exception 'FAIL 07: favorito na origem'; end if;
    r:=public.v11_vault('thoughts',t,'list');
    select j into x from jsonb_array_elements(r->'entries') j where j->>'id'=e::text;
    src_created:=x->>'created_at';
    r:=public.v11_vault('thoughts',t,'open_entry',e,p_pin=>'825194');
    if r->>'content' is distinct from 'FIXTURE PROTEGIDA' then raise exception 'FAIL 08: leitura'; end if;
    if public.v11_transfer_entry('thoughts',t,e,v-interval '1 microsecond','copy')->>'code' is distinct from 'VERSION_CONFLICT'
       then raise exception 'FAIL 09: conflito'; end if;
    r:=public.v11_transfer_entry('thoughts',t,e,v,'copy');
    if r is distinct from '{"ok":true,"code":"ENTRY_COPIED"}'::jsonb then raise exception 'FAIL 10: cópia mínima'; end if;
    if public.v11_transfer_entry('thoughts',t,e,v,'copy')->>'code' is distinct from 'INDIVIDUAL_PIN_REQUIRED'
       then raise exception 'FAIL 11: autorização consumida'; end if;
    r:=public.v11_vault('thoughts',t,'list');
    select j into x from jsonb_array_elements(r->'entries') j where j->>'id'=e::text;
    if x->>'folder_id' is distinct from f::text or x->'favorite' is distinct from 'true'::jsonb
       then raise exception 'FAIL 12: origem preservada'; end if;

    t2:=public.v11_unlock('projects','739251')->>'token';
    r:=public.v11_vault('projects',t2,'list');
    select j into x from jsonb_array_elements(r->'entries') j;
    copied:=(x->>'id')::uuid;
    if jsonb_array_length(r->'entries') is distinct from 1 or copied is null or copied=e
       or x->'folder_id' is distinct from 'null'::jsonb or x->'favorite' is distinct from 'true'::jsonb
       or x->'preview' is distinct from 'null'::jsonb or x->'individual' is distinct from 'true'::jsonb
       then raise exception 'FAIL 13: cópia protegida avulsa'; end if;
    if public.v11_vault('projects',t2,'open_entry',copied)->>'code' is distinct from 'INDIVIDUAL_PIN_REQUIRED'
       then raise exception 'FAIL 14: PIN preservado'; end if;
    r:=public.v11_vault('projects',t2,'open_entry',copied,p_pin=>'825194');
    if r->>'content' is distinct from 'FIXTURE PROTEGIDA' then raise exception 'FAIL 15: conteúdo preservado'; end if;

    t:=public.v11_unlock('thoughts','739251')->>'token';
    r:=public.v11_vault('thoughts',t,'open_entry',e,p_pin=>'825194');
    if public.v11_transfer_entry('thoughts',t,e,v,'move') is distinct from '{"ok":true,"code":"ENTRY_MOVED"}'::jsonb
       then raise exception 'FAIL 16: movimentação'; end if;
    r:=public.v11_vault('thoughts',t,'list');
    if jsonb_array_length(r->'entries') is distinct from 1
       or exists(select 1 from jsonb_array_elements(r->'entries') j where j->>'id'=e::text)
       then raise exception 'FAIL 17: origem removida, pasta preservada'; end if;
    if jsonb_array_length(r->'folders') is distinct from 1 then raise exception 'FAIL 17: pasta preservada'; end if;

    t2:=public.v11_unlock('projects','739251')->>'token';
    r:=public.v11_vault('projects',t2,'list');
    select j into x from jsonb_array_elements(r->'entries') j where j->>'id'<>copied::text;
    moved:=(x->>'id')::uuid;
    if jsonb_array_length(r->'entries') is distinct from 2 or moved is null or moved=e
       or x->>'created_at' is distinct from src_created or (x->>'updated_at')::timestamptz<=v
       or x->'folder_id' is distinct from 'null'::jsonb or x->'favorite' is distinct from 'true'::jsonb
       or x->'individual' is distinct from 'true'::jsonb or x->'preview' is distinct from 'null'::jsonb
       then raise exception 'FAIL 18: metadados do movimento'; end if;
    r:=public.v11_vault('projects',t2,'open_entry',moved,p_pin=>'825194');
    if r->>'content' is distinct from 'FIXTURE PROTEGIDA' then raise exception 'FAIL 19: conteúdo movido'; end if;
    if public.v11_transfer_entry('projects',t2,moved,(r->>'updated_at')::timestamptz,'move')->>'code' is distinct from 'ENTRY_MOVED'
       then raise exception 'FAIL 20: movimento inverso'; end if;
    perform set_config('overthink.test.transfer_entry',common::text,true);
    perform set_config('overthink.test.transfer_version',cv::text,true);
    perform set_config('overthink.test.transfer_token',t2,true);
    perform public.v11_vault('projects',t2,'close');
    if public.v11_transfer_entry('projects',t2,copied,v,'copy')->>'code' is distinct from 'VAULT_LOCKED'
       then raise exception 'FAIL 21: revogação'; end if;
end;
$$;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000142';
set local request.jwt.claims='{"sub":"10000000-0000-4000-8000-000000000142","session_id":"20000000-0000-4000-8000-000000000142","role":"authenticated"}';
do $$
declare t text;
begin
    t:=public.v11_unlock('thoughts','739251')->>'token';
    if public.v11_transfer_entry('thoughts',t,current_setting('overthink.test.transfer_entry')::uuid,
        current_setting('overthink.test.transfer_version')::timestamptz,'move')->>'code' is distinct from 'NOT_FOUND'
        then raise exception 'FAIL 22: isolamento entre contas'; end if;
end;
$$;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000141';
set local request.jwt.claims='{"sub":"10000000-0000-4000-8000-000000000141","session_id":"20000000-0000-4000-8000-000000000141","role":"authenticated"}';
do $$
declare t text; e uuid; v timestamptz; r jsonb;
begin
    t:=public.v11_unlock('thoughts','739251')->>'token';
    e:=current_setting('overthink.test.transfer_entry')::uuid;
    v:=current_setting('overthink.test.transfer_version')::timestamptz;
    r:=public.v11_vault('thoughts',t,'open_entry',e);
    if r->>'content' is distinct from 'FIXTURE COMUM' then raise exception 'FAIL 23: abrir comum'; end if;
    if public.v11_transfer_entry('thoughts',t,e,v,'copy')->>'code' is distinct from 'ENTRY_COPIED'
       then raise exception 'FAIL 23: cópia comum'; end if;
    r:=public.v11_vault('thoughts',t,'open_entry',e);
    if r->>'content' is distinct from 'FIXTURE COMUM' then raise exception 'FAIL 24: reabrir comum'; end if;
    if public.v11_transfer_entry('thoughts',t,e,v,'move')->>'code' is distinct from 'ENTRY_MOVED'
       then raise exception 'FAIL 24: movimento comum'; end if;
end;
$$;
reset role;
select '24/24 V11 TRANSFER TESTS PASSED' as result;
rollback;
