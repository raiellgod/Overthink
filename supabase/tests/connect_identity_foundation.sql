-- Exclusivamente no DEV isolado, após 0013, como operador autorizado.
-- Fixtures sintéticas e alteração da flag em transação, sempre rollback.
begin;

do $$
declare t text; r text;
begin
    foreach t in array array['connect_state','connect_eligibility','connect_professional_profiles'] loop
        if not exists (
            select 1 from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace
            where n.nspname='overthink_private' and c.relname=t and c.relrowsecurity
        ) then raise exception 'FAIL 01: RLS'; end if;
        if exists (
            select 1 from pg_catalog.pg_policies
            where schemaname='overthink_private' and tablename=t
        ) then raise exception 'FAIL 02: policies prematuras'; end if;
        foreach r in array array['anon','authenticated','service_role'] loop
            if pg_catalog.has_table_privilege(r,'overthink_private.'||t,
                'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
                or pg_catalog.has_any_column_privilege(r,'overthink_private.'||t,'SELECT,INSERT,UPDATE,REFERENCES')
            then raise exception 'FAIL 03: acesso direto'; end if;
        end loop;
    end loop;
    foreach r in array array['anon','authenticated','service_role'] loop
        if pg_catalog.has_function_privilege(r,
            'overthink_private.connect_professional_registration_ready(uuid)','EXECUTE')
        then raise exception 'FAIL 04: helper exposto'; end if;
    end loop;
    if exists(select 1 from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid=p.pronamespace
        where n.nspname='public' and left(p.proname,8)='connect_')
    then raise exception 'FAIL 05: RPC Connect pública'; end if;
    if (select enabled from overthink_private.connect_state where singleton) is distinct from false
        or (select count(*) from overthink_private.connect_state) <> 1
    then raise exception 'FAIL 06: flag inicial desligada'; end if;
    if pg_catalog.has_function_privilege('anon','public.v11_unlock(text,text)','EXECUTE')
        or not pg_catalog.has_function_privilege('authenticated','public.v11_unlock(text,text)','EXECUTE')
        or not pg_catalog.has_function_privilege('authenticated',
            'public.v11_transfer_entry(text,text,uuid,timestamptz,text)','EXECUTE')
    then raise exception 'FAIL 07: contratos de cofre'; end if;
end;
$$;

insert into auth.users(id,email) values
 ('13000000-0000-4000-8000-000000000001','connect-fixture-a@example.invalid'),
 ('13000000-0000-4000-8000-000000000002','connect-fixture-b@example.invalid'),
 ('13000000-0000-4000-8000-000000000003','connect-fixture-c@example.invalid'),
 ('13000000-0000-4000-8000-000000000004','connect-fixture-d@example.invalid');

do $$
declare
    a uuid := '13000000-0000-4000-8000-000000000001';
    b uuid := '13000000-0000-4000-8000-000000000002';
    c uuid := '13000000-0000-4000-8000-000000000003';
    d uuid := '13000000-0000-4000-8000-000000000004';
begin
    if overthink_private.connect_professional_registration_ready(null)
        or overthink_private.connect_professional_registration_ready(d)
    then raise exception 'FAIL 08: identidade ausente'; end if;

    insert into overthink_private.connect_eligibility(user_id) values(a);
    if (select status from overthink_private.connect_eligibility where user_id=a)
        is distinct from 'unconfirmed'
    then raise exception 'FAIL 09: maioridade inicial'; end if;

    begin
        update overthink_private.connect_eligibility set status='verified_adult' where user_id=a;
        raise exception 'FAIL 10: verificação sem evidência mínima';
    exception when check_violation then null;
    end;

    insert into overthink_private.connect_eligibility(user_id,status,declared_at,policy_version)
        values(b,'declared_adult',now(),'fixture-policy');
    insert into overthink_private.connect_eligibility(user_id,status) values(c,'ineligible');

    begin
        insert into overthink_private.connect_professional_profiles
            (user_id,category,professional_name,registration_number,registration_uf,crp_region)
        values(d,'psychologist','FIXTURE','A001','SP','06');
        raise exception 'FAIL 11: perfil sem elegibilidade registrada';
    exception when foreign_key_violation then null;
    end;

    begin
        insert into overthink_private.connect_professional_profiles
            (user_id,category,professional_name,registration_number,registration_uf,crp_region)
        values(a,'other','FIXTURE','A001','SP','06');
        raise exception 'FAIL 12: categoria inválida';
    exception when check_violation then null;
    end;

    begin
        insert into overthink_private.connect_professional_profiles
            (user_id,category,professional_name,registration_number,registration_uf,crp_region)
        values(a,'psychologist','FIXTURE','A001','ZZ','06');
        raise exception 'FAIL 13: UF inválida';
    exception when check_violation then null;
    end;

    begin
        insert into overthink_private.connect_professional_profiles
            (user_id,category,professional_name,registration_number,registration_uf,crp_region,rqe)
        values(a,'psychologist','FIXTURE','A001','SP','06','123');
        raise exception 'FAIL 14: RQE indevido em CRP';
    exception when check_violation then null;
    end;

    insert into overthink_private.connect_professional_profiles
        (user_id,category,professional_name,registration_number,registration_uf,crp_region)
    values(a,'psychologist','FIXTURE A','A001','SP','06'),
          (b,'psychologist','FIXTURE B','A001','SP','06');
    if (select count(*) from overthink_private.connect_professional_profiles
        where user_id in (a,b) and status='pending') <> 2
    then raise exception 'FAIL 15: padrão pendente e duplicatas pendentes'; end if;

    begin
        insert into overthink_private.connect_professional_profiles
            (user_id,category,professional_name,registration_number,registration_uf,crp_region)
        values(a,'psychologist','FIXTURE DUP','A002','SP','06');
        raise exception 'FAIL 16: mais de um perfil por conta';
    exception when unique_violation then null;
    end;

    insert into overthink_private.connect_professional_profiles
        (user_id,category,professional_name,registration_number,registration_uf)
    values(c,'psychiatrist','FIXTURE C','C001','SP');

    begin
        update overthink_private.connect_professional_profiles
        set status='verified', verified_at=now() where user_id=c;
        raise exception 'FAIL 17: psiquiatra verificado sem RQE';
    exception when check_violation then null;
    end;

    update overthink_private.connect_eligibility
        set status='verified_adult',declared_at=now(),verified_at=now(),policy_version='fixture-policy'
        where user_id=a;
    update overthink_private.connect_professional_profiles
        set status='verified',verified_at=now() where user_id=a;
    if overthink_private.connect_professional_registration_ready(a)
    then raise exception 'FAIL 18: flag desligada prevalece'; end if;

    begin
        update overthink_private.connect_professional_profiles
            set status='verified',verified_at=now() where user_id=b;
        raise exception 'FAIL 19: CRP verificado duplicado';
    exception when unique_violation then null;
    end;

    update overthink_private.connect_state set enabled=true where singleton;
    if not overthink_private.connect_professional_registration_ready(a)
        or overthink_private.connect_professional_registration_ready(b)
        or overthink_private.connect_professional_registration_ready(c)
    then raise exception 'FAIL 20: estados elegíveis versus pendentes'; end if;

    update overthink_private.connect_professional_profiles
        set rqe='123',status='verified',verified_at=now() where user_id=c;
    if overthink_private.connect_professional_registration_ready(c)
    then raise exception 'FAIL 21: ineligível mesmo com registro verificado'; end if;

    update overthink_private.connect_professional_profiles
        set status='suspended',verified_at=null where user_id=a;
    if overthink_private.connect_professional_registration_ready(a)
    then raise exception 'FAIL 22: suspensão'; end if;

    update overthink_private.connect_professional_profiles
        set status='verified',verified_at=now() where user_id=a;
    delete from overthink_private.connect_state where singleton;
    if overthink_private.connect_professional_registration_ready(a)
    then raise exception 'FAIL 23: ausência da flag bloqueia'; end if;
    insert into overthink_private.connect_state(singleton,enabled) values(true,true);

    -- Mesmo registro CRM/RQE pendente pode ser submetido, mas não confirmado duas vezes.
    insert into overthink_private.connect_eligibility(user_id,status,declared_at,policy_version)
        values(d,'declared_adult',now(),'fixture-policy');
    insert into overthink_private.connect_professional_profiles
        (user_id,category,professional_name,registration_number,registration_uf,rqe)
    values(d,'psychiatrist','FIXTURE D','C001','SP','123');
    begin
        update overthink_private.connect_professional_profiles set status='verified',verified_at=now()
            where user_id=d;
        raise exception 'FAIL 24: CRM verificado duplicado';
    exception when unique_violation then null;
    end;

    update overthink_private.connect_professional_profiles set status='withdrawn',verified_at=null
        where user_id=c;
    update overthink_private.connect_professional_profiles set status='verified',verified_at=now()
        where user_id=d;
    if overthink_private.connect_professional_registration_ready(d)
    then raise exception 'FAIL 25: autodeclaração não equivale a maioridade verificada'; end if;

    begin
        update overthink_private.connect_professional_profiles set status='verified',verified_at=null
            where user_id=d;
        raise exception 'FAIL 26: estado verificado sem data';
    exception when check_violation then null;
    end;
    update overthink_private.connect_state set enabled=false where singleton;
end;
$$;

set local role authenticated;
set local request.jwt.claim.sub='13000000-0000-4000-8000-000000000002';
set local request.jwt.claims='{"sub":"13000000-0000-4000-8000-000000000002","role":"authenticated"}';
do $$
begin
    begin
        perform 1 from overthink_private.connect_professional_profiles;
        raise exception 'FAIL 27: leitura direta autenticada';
    exception when insufficient_privilege then null;
    end;
    begin
        update overthink_private.connect_professional_profiles set status='verified',verified_at=now()
            where user_id='13000000-0000-4000-8000-000000000002';
        raise exception 'FAIL 28: autoaprovação';
    exception when insufficient_privilege then null;
    end;
    begin
        update overthink_private.connect_state set enabled=true;
        raise exception 'FAIL 29: autoativação';
    exception when insufficient_privilege then null;
    end;
end;
$$;
reset role;
set local role anon;
do $$
begin
    begin
        perform 1 from overthink_private.connect_eligibility;
        raise exception 'FAIL 30: leitura anônima';
    exception when insufficient_privilege then null;
    end;
end;
$$;
reset role;

select '30/30 CONNECT IDENTITY FOUNDATION TESTS PASSED' as result;
rollback;
