-- Inspeção somente leitura; conferir projeto selecionado antes de executar.
-- São marcadores de instalação, não prova de que migrations completas foram aplicadas.
begin read only;
select
    to_regclass('overthink_private.thoughts') is not null as thoughts_legacy,
    to_regclass('overthink_private.projects') is not null as projects_legacy,
    to_regprocedure('public.recover_default_pin(text,text)') is not null as pin_recovery_0006,
    to_regprocedure('public.update_thought_checked(uuid,text,text,timestamptz)') is not null as checked_0007,
    to_regclass('overthink_private.v11_storage_state') is not null as storage_0008,
    to_regprocedure('overthink_private.activate_v11_storage()') is not null as api_0009,
    to_regprocedure('public.v11_manage_entry_pin(text,text,uuid,text,timestamptz,text,text)') is not null as pin_0010,
    to_regprocedure('public.v11_set_favorite(text,text,uuid,boolean,boolean)') is not null as favorites_0011,
    to_regprocedure('public.v11_transfer_entry(text,text,uuid,timestamptz,text)') is not null as transfer_0012;
rollback;
