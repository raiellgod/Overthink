-- 1.2.01C-A: cadastro sintético e provisionamento de PIN profissional.
-- Não desbloqueia perfil profissional nem altera sessões, PIN ou conteúdo pessoal.
begin;

alter table overthink_private.connect_state
    add column dev_enrollment_enabled boolean not null default false;

create table overthink_private.connect_dev_enrollment_accounts (
    user_id uuid primary key references auth.users(id) on delete cascade,
    created_at timestamptz not null default now(),
    expires_at timestamptz not null,
    check (expires_at > created_at and expires_at <= created_at + interval '24 hours')
);

create table overthink_private.connect_professional_pin_settings (
    user_id uuid primary key references overthink_private.connect_professional_profiles(user_id) on delete cascade,
    pin_hash text not null check (char_length(pin_hash) = 60),
    revision bigint not null default 1 check (revision > 0),
    created_at timestamptz not null default now()
);

alter table overthink_private.connect_dev_enrollment_accounts enable row level security;
alter table overthink_private.connect_professional_pin_settings enable row level security;
revoke all privileges on table
    overthink_private.connect_dev_enrollment_accounts,
    overthink_private.connect_professional_pin_settings
from public, anon, authenticated, service_role;

-- O lock por conta serializa submissões sem usar o lock do cofre pessoal.
create function overthink_private.connect_lock_enrollment(p_user_id uuid)
returns boolean language plpgsql security invoker set search_path=''
as $$
declare allowed_until timestamptz;
begin
    if p_user_id is null then return false; end if;
    perform pg_catalog.pg_advisory_xact_lock(
        pg_catalog.hashtextextended('overthink-connect-enrollment:' || p_user_id::text, 0));
    -- Lock até o fim da RPC. Não permitir cadastro DEV quando Connect real estiver ativo.
    perform 1 from overthink_private.connect_state
        where singleton and dev_enrollment_enabled and not enabled for share;
    if not found then return false; end if;
    select expires_at into allowed_until from overthink_private.connect_dev_enrollment_accounts
        where user_id=p_user_id for share;
    return coalesce(allowed_until > clock_timestamp(), false);
end;
$$;
revoke all on function overthink_private.connect_lock_enrollment(uuid)
from public, anon, authenticated, service_role;

-- Retorno mínimo da própria conta. Não expõe registros, hash, token ou terceiros.
create function public.connect_enrollment_status()
returns jsonb language plpgsql security definer set search_path=''
as $$
declare u uuid := auth.uid(); e text; p text;
begin
    if u is null or overthink_private.v11_auth_session() is null then
        return jsonb_build_object('ok',false,'code','AUTH_REQUIRED');
    end if;
    if not overthink_private.connect_lock_enrollment(u) then
        return jsonb_build_object('ok',false,'code','ENROLLMENT_UNAVAILABLE');
    end if;
    select status into e from overthink_private.connect_eligibility where user_id=u;
    select status into p from overthink_private.connect_professional_profiles where user_id=u;
    return jsonb_build_object('ok',true,'code','ENROLLMENT_STATUS',
        'eligibility',coalesce(e,'unconfirmed'),
        'professional_status',coalesce(p,'not_submitted'),
        'pin_configured',exists(select 1 from overthink_private.connect_professional_pin_settings where user_id=u));
end;
$$;

-- Submissão única e atômica; NÃO é aprovação, troca de perfil, login ou recuperação.
create function public.connect_submit_professional(
    p_category text, p_professional_name text, p_registration_number text,
    p_registration_uf text, p_crp_region text, p_rqe text,
    p_adult_attested boolean, p_pin text, p_pin_confirmation text
)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
    u uuid := auth.uid();
    e text;
    n text;
    reg text;
    uf text;
    crp text;
    rq text;
begin
    if u is null or overthink_private.v11_auth_session() is null then
        return jsonb_build_object('ok',false,'code','AUTH_REQUIRED');
    end if;
    if not overthink_private.connect_lock_enrollment(u) then
        return jsonb_build_object('ok',false,'code','ENROLLMENT_UNAVAILABLE');
    end if;
    if exists(select 1 from overthink_private.connect_professional_profiles where user_id=u) then
        return jsonb_build_object('ok',false,'code','ALREADY_SUBMITTED');
    end if;
    if p_adult_attested is distinct from true then
        return jsonb_build_object('ok',false,'code','ADULT_DECLARATION_REQUIRED');
    end if;
    select status into e from overthink_private.connect_eligibility where user_id=u for update;
    if e='ineligible' then
        return jsonb_build_object('ok',false,'code','NOT_ELIGIBLE');
    end if;
    if p_category is null or p_category not in ('psychologist','psychiatrist')
        or p_professional_name is null or char_length(p_professional_name)>160
        or p_registration_number is null or char_length(p_registration_number)>30
        or p_registration_uf is null or char_length(p_registration_uf)>2
        or coalesce(char_length(p_crp_region),0)>2
        or coalesce(char_length(p_rqe),0)>20
    then return jsonb_build_object('ok',false,'code','INVALID_PROFILE'); end if;
    n:=btrim(p_professional_name);
    reg:=upper(btrim(p_registration_number));
    uf:=upper(btrim(p_registration_uf));
    crp:=nullif(btrim(p_crp_region),'');
    rq:=nullif(btrim(p_rqe),'');
    if char_length(n)<1 or n ~ '[[:cntrl:]]'
        or reg !~ '^[A-Z0-9]{1,30}$'
        or uf not in (
            'AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA',
            'PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO')
        or (p_category='psychologist' and (crp is null or crp !~ '^[0-9]{2}$' or rq is not null))
        or (p_category='psychiatrist' and (crp is not null or (rq is not null and rq !~ '^[0-9]{1,20}$')))
    then return jsonb_build_object('ok',false,'code','INVALID_PROFILE'); end if;
    if char_length(p_pin) is distinct from 6 or char_length(p_pin_confirmation) is distinct from 6
        or not overthink_private.valid_pin(p_pin)
        or not overthink_private.valid_pin(p_pin_confirmation)
    then return jsonb_build_object('ok',false,'code','INVALID_PIN_FORMAT'); end if;
    if p_pin is distinct from p_pin_confirmation then
        return jsonb_build_object('ok',false,'code','PIN_CONFIRMATION_MISMATCH');
    end if;

    -- Não promover declaração a verificação nem alterar estado já verificado.
    if e is null then
        insert into overthink_private.connect_eligibility(user_id,status,declared_at,policy_version)
            values(u,'declared_adult',clock_timestamp(),'dev-enrollment-v1');
    elsif e='unconfirmed' then
        update overthink_private.connect_eligibility set status='declared_adult',
            declared_at=clock_timestamp(),policy_version='dev-enrollment-v1'
            where user_id=u and status='unconfirmed';
    end if;
    insert into overthink_private.connect_professional_profiles
        (user_id,category,professional_name,registration_number,registration_uf,crp_region,rqe)
        values(u,p_category,n,reg,uf,crp,rq);
    insert into overthink_private.connect_professional_pin_settings(user_id,pin_hash)
        values(u,overthink_private.hash_pin(p_pin));

    return jsonb_build_object('ok',true,'code','PENDING_REVIEW');
end;
$$;

revoke all on function public.connect_enrollment_status()
    from public, anon, authenticated, service_role;
revoke all on function public.connect_submit_professional(text,text,text,text,text,text,boolean,text,text)
    from public, anon, authenticated, service_role;
grant execute on function public.connect_enrollment_status() to authenticated;
grant execute on function public.connect_submit_professional(text,text,text,text,text,text,boolean,text,text)
    to authenticated;

-- Auditar grants efetivos antes do commit.
do $$
declare r text; t text; f text;
begin
    foreach r in array array['anon','authenticated','service_role'] loop
        foreach t in array array['connect_state','connect_eligibility','connect_professional_profiles',
            'connect_dev_enrollment_accounts','connect_professional_pin_settings'] loop
            if pg_catalog.has_table_privilege(r,'overthink_private.'||t,
                'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
                or pg_catalog.has_any_column_privilege(r,'overthink_private.'||t,'SELECT,INSERT,UPDATE,REFERENCES')
            then raise exception 'CONNECT_UNEXPECTED_TABLE_GRANT'; end if;
        end loop;
        if pg_catalog.has_function_privilege(r,'overthink_private.connect_lock_enrollment(uuid)','EXECUTE')
            or pg_catalog.has_function_privilege(r,'overthink_private.connect_professional_registration_ready(uuid)','EXECUTE')
        then raise exception 'CONNECT_UNEXPECTED_INTERNAL_GRANT'; end if;
        foreach f in array array['public.connect_enrollment_status()',
            'public.connect_submit_professional(text,text,text,text,text,text,boolean,text,text)'] loop
            if pg_catalog.has_function_privilege(r,f,'EXECUTE') is distinct from (r='authenticated')
            then raise exception 'CONNECT_UNEXPECTED_RPC_GRANT'; end if;
        end loop;
    end loop;
end;
$$;
commit;
