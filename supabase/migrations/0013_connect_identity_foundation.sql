-- 1.2.01B: fundação privada. Somente instalar com aprovação explícita.
-- Não ativa Connect, não altera tabelas/API do cofre e não cria RPC pública.
begin;

create table overthink_private.connect_state (
    singleton boolean primary key default true check (singleton),
    enabled boolean not null default false
);
insert into overthink_private.connect_state (singleton) values (true);

create table overthink_private.connect_eligibility (
    user_id uuid primary key references auth.users(id) on delete cascade,
    status text not null default 'unconfirmed'
        check (status in ('unconfirmed','declared_adult','verified_adult','ineligible')),
    declared_at timestamptz,
    verified_at timestamptz,
    policy_version text,
    created_at timestamptz not null default now(),
    check (
        (status in ('unconfirmed','ineligible') and declared_at is null
            and verified_at is null and policy_version is null)
        or
        (status = 'declared_adult' and declared_at is not null
            and verified_at is null and policy_version is not null
            and char_length(btrim(policy_version)) between 1 and 80)
        or
        (status = 'verified_adult' and declared_at is not null
            and verified_at is not null and verified_at >= declared_at
            and policy_version is not null
            and char_length(btrim(policy_version)) between 1 and 80)
    )
);

create table overthink_private.connect_professional_profiles (
    user_id uuid primary key references overthink_private.connect_eligibility(user_id) on delete cascade,
    category text not null check (category in ('psychologist','psychiatrist')),
    professional_name text not null check (char_length(btrim(professional_name)) between 1 and 160),
    registration_number text not null check (registration_number ~ '^[A-Z0-9]{1,30}$'),
    registration_uf text not null check (registration_uf in (
        'AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA',
        'PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'
    )),
    crp_region text,
    rqe text check (rqe is null or rqe ~ '^[0-9]{1,20}$'),
    status text not null default 'pending'
        check (status in ('pending','verified','rejected','suspended','withdrawn')),
    verified_at timestamptz,
    created_at timestamptz not null default now(),
    check (
        (category = 'psychologist' and crp_region is not null
            and crp_region ~ '^[0-9]{2}$' and rqe is null)
        or (category = 'psychiatrist' and crp_region is null)
    ),
    check ((status = 'verified') = (verified_at is not null)),
    check (status <> 'verified' or category <> 'psychiatrist' or rqe is not null)
);

-- Pedidos pendentes duplicados não impedem o titular legítimo de se candidatar.
-- A revisão manual futura precisa resolver divergências; não basta comparar números.
create unique index connect_verified_crp_unique
    on overthink_private.connect_professional_profiles (crp_region, registration_number)
    where category = 'psychologist' and status = 'verified';
create unique index connect_verified_crm_unique
    on overthink_private.connect_professional_profiles (registration_uf, registration_number)
    where category = 'psychiatrist' and status = 'verified';

alter table overthink_private.connect_state enable row level security;
alter table overthink_private.connect_eligibility enable row level security;
alter table overthink_private.connect_professional_profiles enable row level security;

-- Sem policies nesta fase. Negar também os privilégios diretos e grants padrão.
revoke all privileges on table
    overthink_private.connect_state,
    overthink_private.connect_eligibility,
    overthink_private.connect_professional_profiles
from public, anon, authenticated, service_role;

-- Invoker privado, não é RPC nem autorização para sessão, leitura ou escrita.
-- Ausência da linha de controle ou de identidade resulta em false.
create function overthink_private.connect_professional_registration_ready(p_user_id uuid)
returns boolean language sql stable security invoker set search_path = ''
as $$
    select exists (
        select 1
        from overthink_private.connect_state s
        join overthink_private.connect_eligibility e on e.user_id = p_user_id
        join overthink_private.connect_professional_profiles p on p.user_id = e.user_id
        where s.singleton and s.enabled
            and e.status = 'verified_adult'
            and p.status = 'verified'
    );
$$;
revoke all on function overthink_private.connect_professional_registration_ready(uuid)
    from public, anon, authenticated, service_role;

-- Falhar na instalação se grants herdados tornarem objetos acessíveis a clientes.
do $$
declare r text; t text;
begin
    foreach r in array array['anon','authenticated','service_role'] loop
        foreach t in array array['connect_state','connect_eligibility','connect_professional_profiles'] loop
            if pg_catalog.has_table_privilege(r,'overthink_private.'||t,
               'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
               or pg_catalog.has_any_column_privilege(r,'overthink_private.'||t,'SELECT,INSERT,UPDATE,REFERENCES')
            then raise exception 'CONNECT_UNEXPECTED_TABLE_GRANT'; end if;
        end loop;
        if pg_catalog.has_function_privilege(r,'overthink_private.connect_professional_registration_ready(uuid)','EXECUTE')
        then raise exception 'CONNECT_UNEXPECTED_FUNCTION_GRANT'; end if;
    end loop;
end;
$$;
commit;
