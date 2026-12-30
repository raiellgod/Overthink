-- Executar exclusivamente no painel Overthink DEV; leitura, sem alterações.
begin read only;
select
    to_regclass('overthink_private.connect_eligibility') is not null as eligibility_0013,
    to_regclass('overthink_private.connect_professional_profiles') is not null as profiles_0013,
    (select enabled=false from overthink_private.connect_state where singleton) as connect_off,
    (select count(*)=0 from overthink_private.connect_eligibility) as eligibility_empty,
    (select count(*)=0 from overthink_private.connect_professional_profiles) as profiles_empty,
    to_regclass('overthink_private.connect_dev_enrollment_accounts') is null as dev_allowlist_absent,
    to_regclass('overthink_private.connect_professional_pin_settings') is null as pin_settings_absent,
    not exists(select 1 from information_schema.columns where table_schema='overthink_private'
        and table_name='connect_state' and column_name='dev_enrollment_enabled') as enrollment_flag_absent,
    to_regprocedure('public.connect_enrollment_status()') is null as status_rpc_absent,
    to_regprocedure('public.connect_submit_professional(text,text,text,text,text,text,boolean,text,text)') is null as submit_rpc_absent,
    to_regprocedure('overthink_private.connect_lock_enrollment(uuid)') is null as lock_absent,
    to_regprocedure('overthink_private.v11_auth_session()') is not null as auth_session_present,
    to_regprocedure('overthink_private.hash_pin(text)') is not null as hash_pin_present;
rollback;
