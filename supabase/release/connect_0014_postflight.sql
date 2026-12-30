-- Executar exclusivamente no DEV após a suite 0014 e seu rollback.
begin read only;
select
    (select enabled=false from overthink_private.connect_state where singleton) as connect_off,
    (select dev_enrollment_enabled=false from overthink_private.connect_state where singleton) as enrollment_off,
    (select count(*)=0 from overthink_private.connect_dev_enrollment_accounts) as allowlist_empty,
    (select count(*)=0 from overthink_private.connect_eligibility) as eligibility_empty,
    (select count(*)=0 from overthink_private.connect_professional_profiles) as profiles_empty,
    (select count(*)=0 from overthink_private.connect_professional_pin_settings) as professional_pins_empty,
    not exists(select 1 from auth.users where id in (
        '14000000-0000-4000-8000-000000000001','14000000-0000-4000-8000-000000000002',
        '14000000-0000-4000-8000-000000000003','14000000-0000-4000-8000-000000000004',
        '14000000-0000-4000-8000-000000000005')) as fixtures_removed;
rollback;
