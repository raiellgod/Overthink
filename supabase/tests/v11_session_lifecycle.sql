-- Executar integralmente apenas no DEV com armazenamento 1.1 ativo.
-- Fixtures fictícias; o rollback desfaz todas as alterações.
begin;
do $$
begin
    if not overthink_private.v11_active() then raise exception 'TEST_REQUIRES_ACTIVE_DEV'; end if;
end;
$$;
insert into auth.users(id,email) values
 ('10000000-0000-4000-8000-000000000111','v11-session-test@example.invalid');
insert into auth.sessions(id,user_id,created_at,updated_at) values
 ('20000000-0000-4000-8000-000000000111','10000000-0000-4000-8000-000000000111',now(),now()),
 ('20000000-0000-4000-8000-000000000112','10000000-0000-4000-8000-000000000111',now(),now());
insert into overthink_private.privacy_settings(user_id,default_pin_hash)
values ('10000000-0000-4000-8000-000000000111',overthink_private.hash_pin('739251'));

set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000111';
set local request.jwt.claims='{"sub":"10000000-0000-4000-8000-000000000111","session_id":"20000000-0000-4000-8000-000000000111","role":"authenticated"}';

do $$
declare t text; r jsonb; e uuid; v timestamptz;
begin
    t:=public.v11_unlock('thoughts','739251')->>'token';
    if t is null or length(t)<>64 then raise exception 'FAIL 01: desbloqueio'; end if;
    if public.v11_vault('projects',t,'list')->>'code' is distinct from 'VAULT_LOCKED' then
        raise exception 'FAIL 02: área'; end if;
    r:=public.v11_vault('thoughts',t,'create_entry',p_text=>'FIXTURE SESSAO',p_pin=>'825194');
    e:=(r->>'id')::uuid; v:=(r->>'updated_at')::timestamptz;
    r:=public.v11_vault('thoughts',t,'open_entry',e,p_pin=>'825194');
    if r->>'content' is distinct from 'FIXTURE SESSAO' then raise exception 'FAIL 03: leitura'; end if;
    if public.v11_vault('thoughts',t,'close_item')->>'code' is distinct from 'ITEM_CLOSED' then
        raise exception 'FAIL 04: fechar item'; end if;
    if public.v11_vault('thoughts',t,'update_entry',e,p_text=>'indevido',p_expected=>v)->>'code'
        is distinct from 'INDIVIDUAL_PIN_REQUIRED' then raise exception 'FAIL 05: autorização descartada'; end if;
    if public.v11_vault('thoughts',t,'activity')->>'code' is distinct from 'ACTIVITY_RECORDED' then
        raise exception 'FAIL 06: atividade'; end if;
    perform set_config('overthink.test.session_token',t,true);
end;
$$;
reset role;
do $$
declare a overthink_private.v11_sessions%rowtype;
begin
    select * into a from overthink_private.v11_sessions
    where user_id='10000000-0000-4000-8000-000000000111';
    if not found or a.idle_until<=clock_timestamp()
        or a.idle_until>clock_timestamp()+interval '15 minutes'
        or a.hard_until>clock_timestamp()+interval '8 hours' then
        raise exception 'FAIL 07: prazos iniciais'; end if;
end;
$$;
-- Simular proximidade do limite absoluto sem aguardar horas.
update overthink_private.v11_sessions
set idle_until=clock_timestamp()+interval '1 minute',hard_until=clock_timestamp()+interval '5 minutes'
where user_id='10000000-0000-4000-8000-000000000111';
set local role authenticated;
do $$
begin
    if public.v11_vault('thoughts',current_setting('overthink.test.session_token'),'activity')->>'code'
        is distinct from 'ACTIVITY_RECORDED' then raise exception 'FAIL 08: atividade'; end if;
end;
$$;
reset role;
do $$
begin
    if not exists(select 1 from overthink_private.v11_sessions
        where user_id='10000000-0000-4000-8000-000000000111' and idle_until=hard_until) then
        raise exception 'FAIL 08: atividade ultrapassou limite absoluto'; end if;
end;
$$;
update overthink_private.v11_sessions set idle_until=clock_timestamp()-interval '1 second'
where user_id='10000000-0000-4000-8000-000000000111';
set local role authenticated;
do $$
declare t text := current_setting('overthink.test.session_token'); t2 text;
begin
    if public.v11_vault('thoughts',t,'list')->>'code' is distinct from 'VAULT_LOCKED' then
        raise exception 'FAIL 09: expiração ociosa'; end if;
    if public.v11_vault('thoughts',t,'activity')->>'code' is distinct from 'VAULT_LOCKED' then
        raise exception 'FAIL 10: atividade não ressuscita'; end if;
    t2:=public.v11_unlock('projects','739251')->>'token';
    if t2 is null then raise exception 'FAIL 11: desbloqueio outra aba'; end if;
    if public.v11_vault('thoughts',t,'list')->>'code' is distinct from 'VAULT_LOCKED' then
        raise exception 'FAIL 12: token antigo'; end if;
    if public.v11_vault('projects',t2,'list')->>'ok' is distinct from 'true' then
        raise exception 'FAIL 13: aba nova'; end if;
    perform set_config('overthink.test.session_token',t2,true);
end;
$$;
reset role;
update overthink_private.v11_sessions set idle_until=clock_timestamp()+interval '5 minutes',
    hard_until=clock_timestamp()-interval '1 second'
where user_id='10000000-0000-4000-8000-000000000111';
set local role authenticated;
do $$
declare t text := current_setting('overthink.test.session_token');
begin
    if public.v11_vault('projects',t,'activity')->>'code' is distinct from 'VAULT_LOCKED' then
        raise exception 'FAIL 14: limite absoluto'; end if;
    t:=public.v11_unlock('projects','739251')->>'token';
    if t is null then raise exception 'FAIL 15: nova autorização'; end if;
    if public.v11_vault('projects',t,'close')->>'code' is distinct from 'VAULT_CLOSED' then
        raise exception 'FAIL 15: encerramento'; end if;
    if public.v11_vault('projects',t,'list')->>'code' is distinct from 'VAULT_LOCKED' then
        raise exception 'FAIL 16: token revogado'; end if;
    t:=public.v11_unlock('thoughts','739251')->>'token';
    perform set_config('overthink.test.session_token',t,true);
end;
$$;
reset role;
update overthink_private.privacy_settings set default_pin_hash=overthink_private.hash_pin('947825')
where user_id='10000000-0000-4000-8000-000000000111';
set local role authenticated;
do $$
declare t text := current_setting('overthink.test.session_token');
begin
    if public.v11_vault('thoughts',t,'list')->>'code' is distinct from 'VAULT_LOCKED' then
        raise exception 'FAIL 17: alteração de PIN'; end if;
    t:=public.v11_unlock('thoughts','947825')->>'token';
    if t is null then raise exception 'FAIL 18: novo PIN'; end if;
    perform set_config('overthink.test.session_token',t,true);
    perform set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000111","session_id":"20000000-0000-4000-8000-000000000112","role":"authenticated"}',true);
    if public.v11_vault('thoughts',t,'list')->>'code' is distinct from 'VAULT_LOCKED' then
        raise exception 'FAIL 18: outra sessão de login'; end if;
    perform set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000111","session_id":"20000000-0000-4000-8000-000000000111","role":"authenticated"}',true);
end;
$$;
reset role;
delete from auth.sessions where id='20000000-0000-4000-8000-000000000111';
set local role authenticated;
do $$
begin
    if public.v11_vault('thoughts',current_setting('overthink.test.session_token'),'list')->>'code'
        is distinct from 'AUTH_REQUIRED' then raise exception 'FAIL 19: login revogado'; end if;
end;
$$;
-- Usar a segunda sessão fictícia, ainda válida, para testar troca de área com token ativo.
set local request.jwt.claims='{"sub":"10000000-0000-4000-8000-000000000111","session_id":"20000000-0000-4000-8000-000000000112","role":"authenticated"}';
do $$
declare t text; t2 text;
begin
    t:=public.v11_unlock('thoughts','947825')->>'token';
    if t is null then raise exception 'FAIL 20: autorização'; end if;
    t2:=public.v11_unlock('projects','947825')->>'token';
    if t2 is null or public.v11_vault('thoughts',t,'list')->>'code' is distinct from 'VAULT_LOCKED'
        then raise exception 'FAIL 20: troca não revogou token ativo'; end if;
    if public.v11_unlock('thoughts','111111')->>'code' is distinct from 'INVALID_PIN' then
        raise exception 'FAIL 21: tentativa inválida'; end if;
    if public.v11_vault('projects',t2,'list')->>'code' is distinct from 'VAULT_LOCKED' then
        raise exception 'FAIL 21: tentativa falha não revogou autorização'; end if;
end;
$$;
reset role;
select '21/21 V11 SESSION LIFECYCLE TESTS PASSED' as result;
rollback;
