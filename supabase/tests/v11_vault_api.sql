-- Executar integralmente apenas em DEV antes da ativação.
-- O rollback desfaz inclusive o ensaio de cutover e as revogações.
begin;
insert into auth.users(id,email) values
 ('10000000-0000-4000-8000-000000000091','v11-a@example.invalid'),
 ('10000000-0000-4000-8000-000000000092','v11-b@example.invalid');
insert into auth.sessions(id,user_id,created_at,updated_at) values
 ('20000000-0000-4000-8000-000000000091','10000000-0000-4000-8000-000000000091',now(),now()),
 ('20000000-0000-4000-8000-000000000092','10000000-0000-4000-8000-000000000092',now(),now()),
 ('20000000-0000-4000-8000-000000000093','10000000-0000-4000-8000-000000000091',now(),now());
insert into overthink_private.privacy_settings(user_id,default_pin_hash)
select id,overthink_private.hash_pin('739251') from auth.users
where id in ('10000000-0000-4000-8000-000000000091','10000000-0000-4000-8000-000000000092');
insert into overthink_private.thoughts(id,user_id,content,individual_pin_hash) values
 ('30000000-0000-4000-8000-000000000091','10000000-0000-4000-8000-000000000091',
 'Conteúdo legado protegido',overthink_private.hash_pin('825194'));

set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000091';
set local request.jwt.claims='{"sub":"10000000-0000-4000-8000-000000000091","session_id":"20000000-0000-4000-8000-000000000091","role":"authenticated"}';

do $$
begin
    if public.v11_unlock('thoughts','739251')->>'code' is distinct from 'V11_NOT_ACTIVE' then
        raise exception 'FAIL 01: ativação indevida';
    end if;
    if not coalesce((public.read_thought('30000000-0000-4000-8000-000000000091','825194')->>'ok')::boolean,false) then
        raise exception 'FAIL 02: legado indisponível antes da ativação';
    end if;
    raise notice 'PASS 01-02: instalação não ativa o modelo';
end;
$$;
reset role;
select overthink_private.activate_v11_storage();
do $$
begin
    if has_function_privilege('authenticated','public.read_thought(uuid,text)','execute')
        or has_function_privilege('authenticated','public.update_thought_checked(uuid,text,text,timestamptz)','execute')
        or has_function_privilege('anon','public.v11_unlock(text,text)','execute')
        or has_function_privilege('authenticated','overthink_private.activate_v11_storage()','execute')
        or has_table_privilege('authenticated','overthink_private.v11_sessions','select') then
        raise exception 'FAIL 03: privilégios';
    end if;
    begin
        update overthink_private.thoughts set content='não permitido' where id='30000000-0000-4000-8000-000000000091';
        raise exception 'FAIL 04: escrita legada permitida';
    exception when others then
        if sqlerrm <> 'LEGACY_STORAGE_DISABLED' then raise; end if;
    end;
    raise notice 'PASS 03-04: revogações e barreira de escrita';
end;
$$;

set local role authenticated;
do $$
declare
    t text;
    t2 text;
    r jsonb;
    f uuid;
    fv timestamptz;
    e uuid;
    ev timestamptz;
    old_id uuid := '30000000-0000-4000-8000-000000000091';
begin
    if public.v11_vault('thoughts','fake','list')->>'code' is distinct from 'VAULT_LOCKED' then
        raise exception 'FAIL 05: token falso';
    end if;
    r:=public.v11_unlock('thoughts','739251');
    t:=r->>'token';
    if t is null or length(t)<>64 then raise exception 'FAIL 06: sessão'; end if;
    r:=public.v11_vault('thoughts',t,'list');
    if not coalesce((r->>'ok')::boolean,false) or r::text like '%Conteúdo legado protegido%'
        or r::text like '%individual_pin_hash%' then raise exception 'FAIL 07: vazamento na lista'; end if;
    if public.v11_vault('projects',t,'list')->>'code' is distinct from 'VAULT_LOCKED' then
        raise exception 'FAIL 08: token atravessa áreas';
    end if;
    if public.v11_vault('thoughts',t,'open_entry',old_id)->>'code' is distinct from 'INDIVIDUAL_PIN_REQUIRED' then
        raise exception 'FAIL 09: PIN individual ignorado';
    end if;
    r:=public.v11_vault('thoughts',t,'open_entry',old_id,p_pin=>'825194');
    if r->>'content' is distinct from 'Conteúdo legado protegido' then raise exception 'FAIL 10: leitura individual'; end if;
    perform public.v11_vault('thoughts',t,'close_item');
    if public.v11_vault('thoughts',t,'delete_entry',old_id,p_expected=>(r->>'updated_at')::timestamptz)->>'code'
        is distinct from 'INDIVIDUAL_PIN_REQUIRED' then raise exception 'FAIL 11: exclusão sem autorização'; end if;
    r:=public.v11_vault('thoughts',t,'create_folder',p_text=>'Rotina');
    f:=(r->>'id')::uuid; fv:=(r->>'updated_at')::timestamptz;
    r:=public.v11_vault('thoughts',t,'create_entry',p_folder=>f,p_text=>'12345678901234567890 texto privado');
    e:=(r->>'id')::uuid; ev:=(r->>'updated_at')::timestamptz;
    if f is null or e is null then raise exception 'FAIL 12: criação'; end if;
    r:=public.v11_vault('thoughts',t,'list');
    if not exists(select 1 from jsonb_array_elements(r->'folders') x where x->>'id'=f::text and x->>'name'='R••••••••')
        or not exists(select 1 from jsonb_array_elements(r->'entries') x where x->>'id'=e::text and x->>'preview'='12345678901234567890…')
        or r::text like '%texto privado%' then raise exception 'FAIL 13: máscara ou prévia'; end if;
    if public.v11_vault('thoughts',t,'update_entry',e,p_text=>'mudança',p_expected=>ev-interval '1 second')->>'code'
        is distinct from 'VERSION_CONFLICT' then raise exception 'FAIL 14: concorrência'; end if;
    r:=public.v11_vault('thoughts',t,'update_entry',e,p_text=>'nova versão',p_expected=>ev,p_hidden=>true);
    if not coalesce((r->>'ok')::boolean,false) then raise exception 'FAIL 15: edição'; end if;
    r:=public.v11_vault('thoughts',t,'list');
    if r::text like '%nova versão%' then raise exception 'FAIL 16: prévia oculta'; end if;
    r:=public.v11_vault('thoughts',t,'delete_folder',f,p_expected=>fv);
    if r->>'code' is distinct from 'FOLDER_DELETED_KEEP_ENTRIES' then raise exception 'FAIL 17: excluir pasta'; end if;
    r:=public.v11_vault('thoughts',t,'open_entry',e);
    if r->>'content' is distinct from 'nova versão' or r->>'folder_id' is not null then raise exception 'FAIL 18: preservar avulso'; end if;

    perform set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000091","session_id":"20000000-0000-4000-8000-000000000093","role":"authenticated"}',true);
    if public.v11_vault('thoughts',t,'list')->>'code' is distinct from 'VAULT_LOCKED' then raise exception 'FAIL 19: sessão diferente'; end if;
    perform set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000092',true);
    perform set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000092","session_id":"20000000-0000-4000-8000-000000000092","role":"authenticated"}',true);
    t2:=public.v11_unlock('thoughts','739251')->>'token';
    if t2 is null or public.v11_vault('thoughts',t2,'open_entry',e)->>'code' is distinct from 'NOT_FOUND'
        or public.v11_vault('thoughts',t,'list')->>'code' is distinct from 'VAULT_LOCKED' then raise exception 'FAIL 20: outra conta'; end if;
    perform set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000091',true);
    perform set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000091","session_id":"20000000-0000-4000-8000-000000000091","role":"authenticated"}',true);
    t2:=public.v11_unlock('projects','739251')->>'token';
    if t2 is null or public.v11_vault('thoughts',t,'list')->>'code' is distinct from 'VAULT_LOCKED' then
        raise exception 'FAIL 21: revogação na troca';
    end if;
    r:=public.v11_vault('projects',t2,'create_entry',p_text=>'Ideia avulsa');
    if not coalesce((r->>'ok')::boolean,false) then raise exception 'FAIL 22: projetos'; end if;
    perform public.v11_vault('projects',t2,'close');
    if public.v11_vault('projects',t2,'list')->>'code' is distinct from 'VAULT_LOCKED' then
        raise exception 'FAIL 23: revogação manual';
    end if;
    r:=public.v11_unlock('projects','000000');
    if r->>'code' is distinct from 'INVALID_PIN' then raise exception 'FAIL 24: PIN errado'; end if;
    r:=public.v11_unlock('projects','739251');
    if r->>'code' is distinct from 'PIN_BLOCKED' then raise exception 'FAIL 25: limite de tentativas'; end if;
    raise notice 'PASS 05-25: sessões, isolamento, CRUD, versões, PIN e prévias';
end;
$$;
reset role;
-- Testar validade e mudança de PIN sem esperar o relógio.
update overthink_private.v11_sessions set idle_until=clock_timestamp()-interval '1 second'
where user_id='10000000-0000-4000-8000-000000000092';
set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000092';
set local request.jwt.claims='{"sub":"10000000-0000-4000-8000-000000000092","session_id":"20000000-0000-4000-8000-000000000092","role":"authenticated"}';
do $$
declare t text;
begin
    t:=public.v11_unlock('thoughts','739251')->>'token';
    if t is null then raise exception 'FAIL 26: nova sessão'; end if;
    perform set_config('overthink.test.token',t,true);
end;
$$;
reset role;
update overthink_private.v11_sessions set idle_until=clock_timestamp()-interval '1 second'
where user_id='10000000-0000-4000-8000-000000000092';
set local role authenticated;
do $$
declare t text := current_setting('overthink.test.token',true);
begin
    if public.v11_vault('thoughts',t,'activity')->>'code' is distinct from 'VAULT_LOCKED' then
        raise exception 'FAIL 26: sessão expirada renovada';
    end if;
    t:=public.v11_unlock('thoughts','739251')->>'token';
    perform set_config('overthink.test.token',t,true);
    raise notice 'PASS 26: expiração';
end;
$$;
reset role;
update overthink_private.privacy_settings set default_pin_hash=overthink_private.hash_pin('947825')
where user_id='10000000-0000-4000-8000-000000000092';
set local role authenticated;
do $$
begin
    if public.v11_vault('thoughts',current_setting('overthink.test.token',true),'list')->>'code'
        is distinct from 'VAULT_LOCKED' then raise exception 'FAIL 27: PIN alterado'; end if;
    raise notice 'PASS 27: alteração do PIN invalida sessão';
end;
$$;
reset role;
select '27/27 V11 VAULT API TESTS PASSED' as result;
rollback;
