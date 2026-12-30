-- Inspeção de leitura. Conferir primeiro no painel que o projeto é Overthink DEV.
-- Marcadores não provam que migrations anteriores foram inteiramente aplicadas.
begin read only;
select
    to_regclass('overthink_private.v11_entries') is not null as vault_entries,
    to_regclass('overthink_private.v11_folders') is not null as vault_folders,
    to_regclass('overthink_private.v11_sessions') is not null as vault_sessions,
    to_regprocedure('public.v11_transfer_entry(text,text,uuid,timestamptz,text)') is not null as transfer_0012,
    to_regclass('overthink_private.connect_state') is null as connect_state_absent,
    to_regclass('overthink_private.connect_eligibility') is null as eligibility_absent,
    to_regclass('overthink_private.connect_professional_profiles') is null as profiles_absent,
    to_regprocedure('overthink_private.connect_professional_registration_ready(uuid)') is null as helper_absent;
rollback;
