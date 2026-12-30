-- Exclusivo DEV. Fixtures fictícias; todos os writes revertidos.
begin;
do $$
declare t text; r text; f text;
begin
    if (select enabled or dev_enrollment_enabled from overthink_private.connect_state where singleton)
        is distinct from false then raise exception 'FAIL 01: flags iniciais'; end if;
    if exists(select 1 from overthink_private.connect_dev_enrollment_accounts)
        then raise exception 'FAIL 02: allowlist deve estar vazia'; end if;
    foreach t in array array['connect_state','connect_eligibility','connect_professional_profiles',
        'connect_dev_enrollment_accounts','connect_professional_pin_settings'] loop
        if not exists(select 1 from pg_catalog.pg_class c join pg_catalog.pg_namespace n
            on n.oid=c.relnamespace where n.nspname='overthink_private' and c.relname=t and c.relrowsecurity)
            or exists(select 1 from pg_catalog.pg_policies where schemaname='overthink_private' and tablename=t)
        then raise exception 'FAIL 03: RLS/policies'; end if;
        foreach r in array array['anon','authenticated','service_role'] loop
            if pg_catalog.has_table_privilege(r,'overthink_private.'||t,
                'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
                or pg_catalog.has_any_column_privilege(r,'overthink_private.'||t,'SELECT,INSERT,UPDATE,REFERENCES')
            then raise exception 'FAIL 04: grants privados'; end if;
        end loop;
    end loop;
    foreach r in array array['anon','authenticated','service_role'] loop
        if pg_catalog.has_function_privilege(r,'overthink_private.connect_lock_enrollment(uuid)','EXECUTE')
            or pg_catalog.has_function_privilege(r,'overthink_private.connect_professional_registration_ready(uuid)','EXECUTE')
        then raise exception 'FAIL 05: helpers privados'; end if;
        foreach f in array array['public.connect_enrollment_status()',
            'public.connect_submit_professional(text,text,text,text,text,text,boolean,text,text)'] loop
            if pg_catalog.has_function_privilege(r,f,'EXECUTE') is distinct from (r='authenticated')
            then raise exception 'FAIL 06: grants RPC'; end if;
        end loop;
    end loop;
    if (select array_agg(p.proname::text order by p.proname)
        from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid=p.pronamespace
        where n.nspname='public' and left(p.proname,8)='connect_')
        is distinct from array['connect_enrollment_status','connect_submit_professional']::text[]
        then raise exception 'FAIL 07: superfície RPC não prevista'; end if;
end;
$$;

insert into auth.users(id,email) values
 ('14000000-0000-4000-8000-000000000001','connect-enroll-a@example.invalid'),
 ('14000000-0000-4000-8000-000000000002','connect-enroll-b@example.invalid'),
 ('14000000-0000-4000-8000-000000000003','connect-enroll-c@example.invalid'),
 ('14000000-0000-4000-8000-000000000004','connect-enroll-d@example.invalid'),
 ('14000000-0000-4000-8000-000000000005','connect-enroll-e@example.invalid');
insert into auth.sessions(id,user_id,created_at,updated_at) values
 ('24000000-0000-4000-8000-000000000001','14000000-0000-4000-8000-000000000001',now(),now()),
 ('24000000-0000-4000-8000-000000000002','14000000-0000-4000-8000-000000000002',now(),now()),
 ('24000000-0000-4000-8000-000000000003','14000000-0000-4000-8000-000000000003',now(),now()),
 ('24000000-0000-4000-8000-000000000004','14000000-0000-4000-8000-000000000004',now(),now()),
 ('24000000-0000-4000-8000-000000000005','14000000-0000-4000-8000-000000000005',now(),now());
insert into overthink_private.connect_dev_enrollment_accounts(user_id,created_at,expires_at) values
 ('14000000-0000-4000-8000-000000000001',now(),now()+interval '1 hour'),
 ('14000000-0000-4000-8000-000000000003',now()-interval '2 hours',now()-interval '1 hour'),
 ('14000000-0000-4000-8000-000000000004',now(),now()+interval '1 hour'),
 ('14000000-0000-4000-8000-000000000005',now(),now()+interval '1 hour');
insert into overthink_private.connect_eligibility(user_id,status)
    values('14000000-0000-4000-8000-000000000004','ineligible');
-- PINs exclusivamente sintéticos para comprovar isolamento.
insert into overthink_private.privacy_settings(user_id,default_pin_hash)
    values('14000000-0000-4000-8000-000000000001',overthink_private.hash_pin('739251'));
create temporary table connect_personal_baseline as
    select default_pin_hash from overthink_private.privacy_settings
    where user_id='14000000-0000-4000-8000-000000000001';

set local role authenticated;
set local request.jwt.claim.sub='14000000-0000-4000-8000-000000000001';
set local request.jwt.claims='{"sub":"14000000-0000-4000-8000-000000000001","session_id":"24000000-0000-4000-8000-000000000001","role":"authenticated"}';
do $$
begin
    if public.connect_enrollment_status()->>'code' is distinct from 'ENROLLMENT_UNAVAILABLE'
        or public.connect_submit_professional('psychologist','FIXTURE A','00001','SP','06',null,true,'825194','825194')->>'code'
            is distinct from 'ENROLLMENT_UNAVAILABLE'
    then raise exception 'FAIL 08: flag desligada'; end if;
end;
$$;
reset role;
update overthink_private.connect_state set dev_enrollment_enabled=true where singleton;

set local role authenticated;
set local request.jwt.claims='{"sub":"14000000-0000-4000-8000-000000000001","session_id":"24000000-0000-4000-8000-000000000002","role":"authenticated"}';
do $$
begin
    if public.connect_enrollment_status()->>'code' is distinct from 'AUTH_REQUIRED'
        or public.connect_submit_professional('psychologist','FIXTURE A','00001','SP','06',null,true,'825194','825194')->>'code'
            is distinct from 'AUTH_REQUIRED'
    then raise exception 'FAIL 09: sessão de outra conta'; end if;
end;
$$;
set local request.jwt.claim.sub='14000000-0000-4000-8000-000000000002';
set local request.jwt.claims='{"sub":"14000000-0000-4000-8000-000000000002","session_id":"24000000-0000-4000-8000-000000000002","role":"authenticated"}';
do $$
begin
    if public.connect_enrollment_status()->>'code' is distinct from 'ENROLLMENT_UNAVAILABLE'
        or public.connect_submit_professional('psychologist','FIXTURE B','00002','SP','06',null,true,'825194','825194')->>'code'
            is distinct from 'ENROLLMENT_UNAVAILABLE'
    then raise exception 'FAIL 10: conta fora da allowlist'; end if;
end;
$$;
set local request.jwt.claim.sub='14000000-0000-4000-8000-000000000003';
set local request.jwt.claims='{"sub":"14000000-0000-4000-8000-000000000003","session_id":"24000000-0000-4000-8000-000000000003","role":"authenticated"}';
do $$
begin
    if public.connect_enrollment_status()->>'code' is distinct from 'ENROLLMENT_UNAVAILABLE'
        or public.connect_submit_professional('psychologist','FIXTURE C','00003','SP','06',null,true,'825194','825194')->>'code'
            is distinct from 'ENROLLMENT_UNAVAILABLE'
    then raise exception 'FAIL 11: autorização expirada'; end if;
end;
$$;
set local request.jwt.claim.sub='14000000-0000-4000-8000-000000000004';
set local request.jwt.claims='{"sub":"14000000-0000-4000-8000-000000000004","session_id":"24000000-0000-4000-8000-000000000004","role":"authenticated"}';
do $$
begin
    if public.connect_submit_professional('psychologist','FIXTURE D','00004','SP','06',null,true,'825194','825194')->>'code'
        is distinct from 'NOT_ELIGIBLE'
    then raise exception 'FAIL 12: ineligível'; end if;
end;
$$;

set local request.jwt.claim.sub='14000000-0000-4000-8000-000000000001';
set local request.jwt.claims='{"sub":"14000000-0000-4000-8000-000000000001","session_id":"24000000-0000-4000-8000-000000000001","role":"authenticated"}';
do $$
declare r jsonb;
begin
    r:=public.connect_enrollment_status();
    if r is distinct from '{"ok":true,"code":"ENROLLMENT_STATUS","eligibility":"unconfirmed","professional_status":"not_submitted","pin_configured":false}'::jsonb
    then raise exception 'FAIL 13: status inicial mínimo'; end if;
    if public.connect_submit_professional('psychologist','FIXTURE A','00001','SP','06',null,false,'825194','825194')->>'code'
        is distinct from 'ADULT_DECLARATION_REQUIRED'
        or public.connect_submit_professional('psychologist','FIXTURE A','00001','SP','06',null,null,'825194','825194')->>'code'
        is distinct from 'ADULT_DECLARATION_REQUIRED'
    then raise exception 'FAIL 14: declaração explícita'; end if;
    if public.connect_submit_professional('other','FIXTURE A','00001','SP','06',null,true,'825194','825194')->>'code'
        is distinct from 'INVALID_PROFILE'
        or public.connect_submit_professional('psychologist','   ','00001','SP','06',null,true,'825194','825194')->>'code'
        is distinct from 'INVALID_PROFILE'
    then raise exception 'FAIL 15: categoria/nome inválidos'; end if;
    if public.connect_submit_professional('psychologist','FIXTURE A','00001','ZZ','06',null,true,'825194','825194')->>'code'
        is distinct from 'INVALID_PROFILE'
        or public.connect_submit_professional('psychologist','FIXTURE A','00001','SP',null,null,true,'825194','825194')->>'code'
        is distinct from 'INVALID_PROFILE'
        or public.connect_submit_professional('psychologist','FIXTURE A','00001','SP','06','123',true,'825194','825194')->>'code'
        is distinct from 'INVALID_PROFILE'
    then raise exception 'FAIL 16: campos CRP/UF'; end if;
    if public.connect_submit_professional('psychologist','FIXTURE A','00001','SP','06',null,true,'12345','12345')->>'code'
        is distinct from 'INVALID_PIN_FORMAT'
        or public.connect_submit_professional('psychologist','FIXTURE A','00001','SP','06',null,true,null,null)->>'code'
        is distinct from 'INVALID_PIN_FORMAT'
    then raise exception 'FAIL 17: formato do PIN'; end if;
    if public.connect_submit_professional('psychologist','FIXTURE A','00001','SP','06',null,true,'825194','825195')->>'code'
        is distinct from 'PIN_CONFIRMATION_MISMATCH'
    then raise exception 'FAIL 18: confirmação divergente'; end if;
    if public.connect_enrollment_status() is distinct from r
    then raise exception 'FAIL 19: tentativas inválidas sem mutação'; end if;
    if public.connect_submit_professional('psychologist',' FIXTURE A ','00001','sp','06',null,true,'825194','825194')
        is distinct from '{"ok":true,"code":"PENDING_REVIEW"}'::jsonb
    then raise exception 'FAIL 20: submissão atômica'; end if;
    if public.connect_enrollment_status() is distinct from
        '{"ok":true,"code":"ENROLLMENT_STATUS","eligibility":"declared_adult","professional_status":"pending","pin_configured":true}'::jsonb
    then raise exception 'FAIL 21: status pendente, sem segredo'; end if;
    if public.connect_submit_professional('psychiatrist','FIXTURE ALTERADA','00002','SP',null,'123',true,'111222','111222')->>'code'
        is distinct from 'ALREADY_SUBMITTED'
    then raise exception 'FAIL 22: reenvio não sobrescreve PIN/perfil'; end if;
    begin
        perform pin_hash from overthink_private.connect_professional_pin_settings;
        raise exception 'FAIL 23: hash inacessível';
    exception when insufficient_privilege then null;
    end;
    begin
        update overthink_private.connect_professional_profiles set status='verified',verified_at=now();
        raise exception 'FAIL 24: autoaprovação';
    exception when insufficient_privilege then null;
    end;
end;
$$;
reset role;
do $$
declare u uuid:='14000000-0000-4000-8000-000000000001'; h text; ph text;
begin
    select pin_hash into h from overthink_private.connect_professional_pin_settings where user_id=u;
    select default_pin_hash into ph from overthink_private.privacy_settings where user_id=u;
    if h is null or extensions.crypt('825194',h) is distinct from h
        or extensions.crypt('739251',h) is not distinct from h
        or ph is distinct from (select default_pin_hash from connect_personal_baseline)
        or extensions.crypt('739251',ph) is distinct from ph
    then raise exception 'FAIL 25: hash profissional separado, PIN pessoal intacto'; end if;
    if not exists(select 1 from overthink_private.connect_professional_profiles where user_id=u
        and professional_name='FIXTURE A' and registration_number='00001' and registration_uf='SP'
        and category='psychologist' and status='pending' and verified_at is null)
        or overthink_private.connect_professional_registration_ready(u)
        or exists(select 1 from overthink_private.v11_sessions where user_id=u)
    then raise exception 'FAIL 26: preservação, sem promoção ou sessão'; end if;
end;
$$;

set local role authenticated;
set local request.jwt.claim.sub='14000000-0000-4000-8000-000000000005';
set local request.jwt.claims='{"sub":"14000000-0000-4000-8000-000000000005","session_id":"24000000-0000-4000-8000-000000000005","role":"authenticated"}';
do $$
begin
    if public.connect_enrollment_status() is distinct from
        '{"ok":true,"code":"ENROLLMENT_STATUS","eligibility":"unconfirmed","professional_status":"not_submitted","pin_configured":false}'::jsonb
    then raise exception 'FAIL 27: isolamento de contas'; end if;
    if public.connect_submit_professional('psychiatrist','FIXTURE E','00005','SP','06','123',true,'825194','825194')->>'code'
        is distinct from 'INVALID_PROFILE'
        or public.connect_submit_professional('psychiatrist','FIXTURE E','00005','SP',null,'abc',true,'825194','825194')->>'code'
        is distinct from 'INVALID_PROFILE'
        or public.connect_submit_professional('psychiatrist','FIXTURE E','00005','SP',null,'00123',true,'825194','825194')->>'code'
        is distinct from 'PENDING_REVIEW'
    then raise exception 'FAIL 28: CRM/RQE'; end if;
end;
$$;
reset role;
update overthink_private.connect_state set enabled=true where singleton;
set local role authenticated;
do $$
begin
    if public.connect_enrollment_status()->>'code' is distinct from 'ENROLLMENT_UNAVAILABLE'
    then raise exception 'FAIL 29: modo real exclui cadastro DEV'; end if;
end;
$$;
reset role;
update overthink_private.connect_state set enabled=false,dev_enrollment_enabled=false where singleton;
set local role anon;
do $$
begin
    begin
        perform public.connect_enrollment_status();
        raise exception 'FAIL 30: RPC anônima';
    exception when insufficient_privilege then null;
    end;
end;
$$;
reset role;
select '30/30 CONNECT DEV ENROLLMENT TESTS PASSED' as result;
rollback;
