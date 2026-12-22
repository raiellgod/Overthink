-- NÃO EXECUTAR ATÉ aprovação explícita, backup restaurável, ensaio e janela de manutenção.
-- Este arquivo altera a fonte oficial e desativa APIs legadas; não é um teste.
begin;
do $$
begin
    if to_regprocedure('public.v11_transfer_entry(text,text,uuid,timestamptz,text)') is null
        or to_regprocedure('public.v11_set_favorite(text,text,uuid,boolean,boolean)') is null
        or to_regprocedure('public.v11_manage_entry_pin(text,text,uuid,text,timestamptz,text,text)') is null
        then raise exception 'V11_RELEASE_MIGRATIONS_MISSING'; end if;
    if not exists(select 1 from overthink_private.v11_storage_state where singleton and activated_at is null)
        then raise exception 'V11_RELEASE_NOT_IN_PREPARATION'; end if;
end;
$$;
-- A rotina bloqueia escritas legadas, reconstrói a cópia, compara valores
-- e vínculos, revoga RPCs antigas e marca o modelo ativo atomicamente.
select overthink_private.activate_v11_storage();
select activated_at is not null as modelo_ativo, refreshed_at is not null as copia_criada
from overthink_private.v11_storage_state where singleton;
commit;
