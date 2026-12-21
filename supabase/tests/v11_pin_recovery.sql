-- Executar o arquivo inteiro, exclusivamente no DEV já ativo.
-- Fixtures fictícias; rollback preserva os dados reais.
begin;
do $$
begin
    if not overthink_private.v11_active() then
        raise exception 'TEST_REQUIRES_ACTIVE_DEV';
    end if;
    if has_function_privilege('anon','public.v11_manage_entry_pin(text,text,uuid,text,timestamptz,text,text)','execute')
       or not has_function_privilege('authenticated','public.v11_manage_entry_pin(text,text,uuid,text,timestamptz,text,text)','execute') then
        raise exception 'FAIL 01: privilégios';
    end if;
end;
$$;
insert into auth.users(id,email) values
 ('10000000-0000-4000-8000-000000000101','v11-recovery-a@example.invalid'),
 ('10000000-0000-4000-8000-000000000102','v11-recovery-b@example.invalid');
insert into auth.sessions(id,user_id,created_at,updated_at) values
 ('20000000-0000-4000-8000-000000000101','10000000-0000-4000-8000-000000000101',now(),now()),
 ('20000000-0000-4000-8000-000000000102','10000000-0000-4000-8000-000000000101',now(),now()),
 ('20000000-0000-4000-8000-000000000103','10000000-0000-4000-8000-000000000102',now(),now());
insert into overthink_private.privacy_settings(user_id,default_pin_hash)
select id,overthink_private.hash_pin('739251') from auth.users
where id in ('10000000-0000-4000-8000-000000000101','10000000-0000-4000-8000-000000000102');
set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000101';
set local request.jwt.claims='{"sub":"10000000-0000-4000-8000-000000000101","session_id":"20000000-0000-4000-8000-000000000101","role":"authenticated"}';

do $$
declare
    t text; t2 text; tb text;
    r jsonb;
    e uuid; v timestamptz; nv timestamptz;
    ua text := '10000000-0000-4000-8000-000000000101';
    ub text := '10000000-0000-4000-8000-000000000102';
    sa text := '20000000-0000-4000-8000-000000000101';
    sb text := '20000000-0000-4000-8000-000000000102';
    sc text := '20000000-0000-4000-8000-000000000103';
begin
    t:=public.v11_unlock('thoughts','739251')->>'token';
    r:=public.v11_vault('thoughts',t,'create_entry',p_text=>'SEGREDO FICTICIO',p_pin=>'825194',p_hidden=>false);
    e:=(r->>'id')::uuid; v:=(r->>'updated_at')::timestamptz;
    if t is null or e is null or v is null then raise exception 'FAIL 02: fixtures'; end if;
    if public.v11_manage_entry_pin('thoughts','fake',e,'set_pin',v,'739251','947825')->>'code' is distinct from 'VAULT_LOCKED' then
        raise exception 'FAIL 03: token falso'; end if;
    if public.v11_manage_entry_pin('projects',t,e,'set_pin',v,'739251','947825')->>'code' is distinct from 'VAULT_LOCKED' then
        raise exception 'FAIL 04: área incorreta'; end if;
    if public.v11_manage_entry_pin('thoughts',t,e,'open_entry',v,'739251')->>'code' is distinct from 'INVALID_ACTION' then
        raise exception 'FAIL 05: leitura não permitida'; end if;
    if public.v11_manage_entry_pin('thoughts',t,e,'set_pin',v,'739251','123')->>'code' is distinct from 'INVALID_PIN_FORMAT' then
        raise exception 'FAIL 06: formato inválido'; end if;
    if public.v11_manage_entry_pin('thoughts',t,e,'set_pin',null,'739251','947825')->>'code' is distinct from 'VERSION_CONFLICT' then
        raise exception 'FAIL 07: versão obrigatória'; end if;
    if public.v11_manage_entry_pin('thoughts',t,e,'delete',v-interval '1 second','739251')->>'code' is distinct from 'VERSION_CONFLICT' then
        raise exception 'FAIL 08: exclusão obsoleta'; end if;

    perform set_config('request.jwt.claims',jsonb_build_object('sub',ua,'session_id',sb,'role','authenticated')::text,true);
    if public.v11_manage_entry_pin('thoughts',t,e,'remove_pin',v,'739251')->>'code' is distinct from 'VAULT_LOCKED' then
        raise exception 'FAIL 09: outra sessão'; end if;
    t2:=public.v11_unlock('thoughts','739251')->>'token';
    r:=public.v11_vault('thoughts',t2,'open_entry',e,p_pin=>'825194');
    if r->>'content' is distinct from 'SEGREDO FICTICIO' then raise exception 'FAIL 10: abrir no segundo dispositivo'; end if;

    perform set_config('request.jwt.claim.sub',ub,true);
    perform set_config('request.jwt.claims',jsonb_build_object('sub',ub,'session_id',sc,'role','authenticated')::text,true);
    tb:=public.v11_unlock('thoughts','739251')->>'token';
    if public.v11_manage_entry_pin('thoughts',tb,e,'remove_pin',v,'739251')->>'code' is distinct from 'NOT_FOUND' then
        raise exception 'FAIL 11: isolamento de conta'; end if;
    perform set_config('request.jwt.claim.sub',ua,true);
    perform set_config('request.jwt.claims',jsonb_build_object('sub',ua,'session_id',sa,'role','authenticated')::text,true);

    r:=public.v11_manage_entry_pin('thoughts',t,e,'set_pin',v,'739251','947825');
    nv:=(r->>'updated_at')::timestamptz;
    if r->>'code' is distinct from 'PIN_SET' or nv is null or nv<=v
        or r ? 'content' or r ? 'individual_pin_hash' then raise exception 'FAIL 12: redefinição sem conteúdo'; end if;
    r:=public.v11_vault('thoughts',t,'list');
    if not exists(select 1 from jsonb_array_elements(r->'entries') x where x->>'id'=e::text
        and x->>'preview_hidden'='true' and x->>'preview' is null and x->>'individual'='true') then
        raise exception 'FAIL 13: prévia protegida'; end if;
    if public.v11_vault('thoughts',t,'open_entry',e)->>'code' is distinct from 'INDIVIDUAL_PIN_REQUIRED' then
        raise exception 'FAIL 14: recuperação não abre texto'; end if;

    perform set_config('request.jwt.claims',jsonb_build_object('sub',ua,'session_id',sb,'role','authenticated')::text,true);
    if public.v11_vault('thoughts',t2,'update_entry',e,p_text=>'indevido',p_expected=>nv)->>'code' is distinct from 'INDIVIDUAL_PIN_REQUIRED' then
        raise exception 'FAIL 15: autorização antiga invalidada'; end if;
    perform set_config('request.jwt.claims',jsonb_build_object('sub',ua,'session_id',sa,'role','authenticated')::text,true);
    r:=public.v11_vault('thoughts',t,'open_entry',e,p_pin=>'947825');
    if r->>'content' is distinct from 'SEGREDO FICTICIO' then raise exception 'FAIL 16: novo PIN lê conteúdo intacto'; end if;
    r:=public.v11_manage_entry_pin('thoughts',t,e,'remove_pin',nv,'739251');
    v:=(r->>'updated_at')::timestamptz;
    if r->>'code' is distinct from 'PIN_REMOVED' or v is null or v<=nv or r ? 'content' then
        raise exception 'FAIL 17: voltar ao universal'; end if;
    r:=public.v11_vault('thoughts',t,'open_entry',e);
    if r->>'content' is distinct from 'SEGREDO FICTICIO' or r->>'individual' is distinct from 'false'
        or r->>'preview_hidden' is distinct from 'true' then raise exception 'FAIL 18: acesso universal e prévia'; end if;
    if public.v11_manage_entry_pin('thoughts',t,e,'delete',v,'739251')->>'code' is distinct from 'NO_INDIVIDUAL_PIN' then
        raise exception 'FAIL 19: rota recuperação não exclui texto universal'; end if;
    r:=public.v11_manage_entry_pin('thoughts',t,e,'set_pin',v,'739251','947825');
    v:=(r->>'updated_at')::timestamptz;
    if r->>'code' is distinct from 'PIN_SET' or v is null then raise exception 'FAIL 20: adicionar proteção'; end if;
    r:=public.v11_manage_entry_pin('thoughts',t,e,'delete',v,'739251');
    if r->>'code' is distinct from 'ENTRY_DELETED' then raise exception 'FAIL 21: exclusão explícita'; end if;
    if public.v11_vault('thoughts',t,'open_entry',e)->>'code' is distinct from 'NOT_FOUND' then
        raise exception 'FAIL 21: registro ainda existe'; end if;

    r:=public.v11_vault('thoughts',t,'create_entry',p_text=>'OUTRA FIXTURE',p_pin=>'947825');
    e:=(r->>'id')::uuid; v:=(r->>'updated_at')::timestamptz;
    perform public.v11_vault('thoughts',t,'open_entry',e,p_pin=>'947825');
    r:=public.v11_manage_entry_pin('thoughts',t,e,'remove_pin',v,'947825');
    if r->>'code' is distinct from 'INVALID_PIN' then raise exception 'FAIL 22: individual não substitui universal'; end if;
    if public.v11_vault('thoughts',t,'update_entry',e,p_text=>'indevido',p_expected=>v)->>'code' is distinct from 'INDIVIDUAL_PIN_REQUIRED' then
        raise exception 'FAIL 23: falha encerra autorização individual'; end if;
    -- Guardar valores fictícios para confirmar rate limit e expiração fora do papel do cliente.
    perform set_config('overthink.test.recovery_token',t,true);
    perform set_config('overthink.test.recovery_entry',e::text,true);
    perform set_config('overthink.test.recovery_version',v::text,true);
end;
$$;
reset role;
do $$
begin
    if (select count(*) from overthink_private.pin_rate_limits
        where user_id='10000000-0000-4000-8000-000000000101' and scope in ('account','default')
        and failed_attempts>=1)<>2 then raise exception 'FAIL 24: rate limit compartilhado'; end if;
end;
$$;
-- Prolongar apenas o bloqueio da fixture para teste determinístico.
update overthink_private.pin_rate_limits set blocked_until=clock_timestamp()+interval '1 minute'
where user_id='10000000-0000-4000-8000-000000000101' and scope in ('account','default');
set local role authenticated;
do $$
begin
    if public.v11_manage_entry_pin('thoughts',current_setting('overthink.test.recovery_token'),
        current_setting('overthink.test.recovery_entry')::uuid,'remove_pin',
        current_setting('overthink.test.recovery_version')::timestamptz,'739251')->>'code'
        is distinct from 'PIN_BLOCKED' then raise exception 'FAIL 25: bloqueio de tentativas'; end if;
end;
$$;
reset role;
update overthink_private.v11_sessions set idle_until=clock_timestamp()-interval '1 second'
where user_id='10000000-0000-4000-8000-000000000101';
set local role authenticated;
do $$
begin
    if public.v11_manage_entry_pin('thoughts',current_setting('overthink.test.recovery_token'),
        current_setting('overthink.test.recovery_entry')::uuid,'remove_pin',
        current_setting('overthink.test.recovery_version')::timestamptz,'739251')->>'code'
        is distinct from 'VAULT_LOCKED' then raise exception 'FAIL 26: sessão expirada'; end if;
end;
$$;
reset role;
set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000102';
set local request.jwt.claims='{"sub":"10000000-0000-4000-8000-000000000102","session_id":"20000000-0000-4000-8000-000000000103","role":"authenticated"}';
do $$
declare t text; r jsonb; e uuid; v timestamptz;
begin
    t:=public.v11_unlock('thoughts','739251')->>'token';
    r:=public.v11_vault('thoughts',t,'create_entry',p_text=>'FIXTURE PIN ANTIGO',p_pin=>'825194');
    e:=(r->>'id')::uuid; v:=(r->>'updated_at')::timestamptz;
    r:=public.v11_manage_entry_pin('thoughts',t,e,'set_pin',v,'739251','947825');
    if r->>'code' is distinct from 'PIN_SET' then raise exception 'FAIL 27: redefinição'; end if;
    if public.v11_vault('thoughts',t,'open_entry',e,p_pin=>'825194')->>'code' is distinct from 'INVALID_PIN' then
        raise exception 'FAIL 27: PIN antigo ainda funciona'; end if;
end;
$$;
reset role;
select '27/27 V11 PIN RECOVERY TESTS PASSED' as result;
rollback;
