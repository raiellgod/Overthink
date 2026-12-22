begin;

-- Estrutura privada 1.1. Durante a preparação, a 1.0 continua sendo
-- a única fonte editável. Nenhuma RPC de cliente acessa estas tabelas.
create table overthink_private.v11_storage_state (
    singleton boolean primary key default true check (singleton),
    activated_at timestamptz,
    refreshed_at timestamptz
);

insert into overthink_private.v11_storage_state (singleton) values (true);

create table overthink_private.v11_folders (
    user_id uuid not null references auth.users(id) on delete cascade,
    area text not null check (area in ('thoughts', 'projects')),
    id uuid not null default gen_random_uuid(),
    name text not null check (length(btrim(name)) > 0),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    legacy_kind text,
    legacy_id uuid,
    legacy_parent_id uuid,

    primary key (user_id, area, id),
    unique (user_id, legacy_kind, legacy_id),
    check (
        (legacy_kind is null and legacy_id is null and legacy_parent_id is null)
        or (
            legacy_kind is not null and legacy_id is not null
            and (
                (legacy_kind = 'project' and legacy_parent_id is not null)
                or (legacy_kind = 'empty_folder' and legacy_parent_id is null)
            )
        )
    )
);

create table overthink_private.v11_entries (
    user_id uuid not null references auth.users(id) on delete cascade,
    area text not null check (area in ('thoughts', 'projects')),
    id uuid not null default gen_random_uuid(),
    folder_id uuid,
    content text not null,
    individual_pin_hash text,
    preview_hidden boolean not null default false,
    favorite boolean not null default false,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    legacy_kind text,
    legacy_id uuid,

    primary key (user_id, area, id),
    unique (user_id, legacy_kind, legacy_id),
    foreign key (user_id, area, folder_id)
        references overthink_private.v11_folders(user_id, area, id)
        on delete no action,
    check (
        (legacy_kind is null and legacy_id is null)
        or (
            legacy_kind is not null and legacy_id is not null
            and legacy_kind in ('thought', 'idea', 'project_description')
        )
    )
);

create index v11_entries_folder_idx
    on overthink_private.v11_entries(user_id, area, folder_id);

create index v11_entries_updated_idx
    on overthink_private.v11_entries(user_id, area, updated_at desc);

alter table overthink_private.v11_storage_state enable row level security;
alter table overthink_private.v11_folders enable row level security;
alter table overthink_private.v11_entries enable row level security;

revoke all on overthink_private.v11_storage_state,
    overthink_private.v11_folders, overthink_private.v11_entries
from public, anon, authenticated;

-- Rotina administrativa, não uma RPC. Atualiza uma cópia de preparação
-- somente antes da ativação do novo modelo. Se o legado estiver sendo
-- alterado, aborta em vez de aguardar indefinidamente.
create function overthink_private.refresh_v11_snapshot()
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
    v_activated_at timestamptz;
begin
    select activated_at into v_activated_at
    from overthink_private.v11_storage_state
    where singleton
    for update;

    if not found or v_activated_at is not null then
        raise exception 'V11_SNAPSHOT_NOT_ALLOWED';
    end if;

    lock table overthink_private.thoughts,
        overthink_private.folders, overthink_private.projects,
        overthink_private.ideas in share mode nowait;

    -- Apenas a cópia de preparação pode ser reconstruída.
    truncate table overthink_private.v11_entries, overthink_private.v11_folders;

    -- Projetos tornam-se pastas, conservando seus identificadores.
    insert into overthink_private.v11_folders (
        user_id, area, id, name, created_at, updated_at,
        legacy_kind, legacy_id, legacy_parent_id
    )
    select p.user_id, 'projects', p.id, f.name || ' / ' || p.name,
        p.created_at, p.updated_at, 'project', p.id, f.id
    from overthink_private.projects p
    join overthink_private.folders f
      on f.user_id = p.user_id and f.id = p.folder_id;

    -- Preservar também pastas sem projetos. Gerar IDs novos para evitar
    -- colisões entre as duas tabelas legadas de origem.
    insert into overthink_private.v11_folders (
        user_id, area, name, created_at, updated_at, legacy_kind, legacy_id
    )
    select f.user_id, 'projects', f.name, f.created_at, f.updated_at,
        'empty_folder', f.id
    from overthink_private.folders f
    where not exists (
        select 1 from overthink_private.projects p
        where p.user_id = f.user_id and p.folder_id = f.id
    );

    -- Pensamentos são avulsos. Não ampliar a exposição de pensamentos
    -- que já tinham PIN individual: a prévia permanece oculta por padrão.
    insert into overthink_private.v11_entries (
        user_id, area, id, content, individual_pin_hash, preview_hidden,
        created_at, updated_at, legacy_kind, legacy_id
    )
    select user_id, 'thoughts', id, content, individual_pin_hash,
        individual_pin_hash is not null, created_at, updated_at, 'thought', id
    from overthink_private.thoughts;

    insert into overthink_private.v11_entries (
        user_id, area, id, folder_id, content, created_at, updated_at,
        legacy_kind, legacy_id
    )
    select user_id, 'projects', id, project_id, content,
        created_at, updated_at, 'idea', id
    from overthink_private.ideas;

    -- A descrição não possui ID próprio no legado; vira uma entrada nova
    -- rastreável pelo ID original do projeto. Preservar até espaços.
    insert into overthink_private.v11_entries (
        user_id, area, folder_id, content, preview_hidden,
        created_at, updated_at, legacy_kind, legacy_id
    )
    select user_id, 'projects', id, description, true,
        created_at, updated_at, 'project_description', id
    from overthink_private.projects
    where description <> '';

    -- Conferir contagem e origem de todas as linhas esperadas.
    -- As restrições de unicidade impedem duas cópias da mesma origem.
    if (select count(*) from overthink_private.v11_folders) <>
        (select count(*) from overthink_private.projects)
        + (select count(*) from overthink_private.folders f where not exists (
            select 1 from overthink_private.projects p
            where p.user_id = f.user_id and p.folder_id = f.id
        ))
        or (select count(*) from overthink_private.v11_entries) <>
        (select count(*) from overthink_private.thoughts)
        + (select count(*) from overthink_private.ideas)
        + (select count(*) from overthink_private.projects where description <> '')
    then
        raise exception 'V11_SNAPSHOT_COUNT_MISMATCH';
    end if;

    -- Conferir valores e vínculos por conta sem retornar conteúdo.
    if exists (
        select 1 from overthink_private.thoughts t
        left join overthink_private.v11_entries e
          on e.user_id = t.user_id and e.legacy_kind = 'thought' and e.legacy_id = t.id
        where e.id is distinct from t.id or e.area is distinct from 'thoughts'
           or e.folder_id is not null or e.content is distinct from t.content
           or e.individual_pin_hash is distinct from t.individual_pin_hash
           or e.preview_hidden is distinct from (t.individual_pin_hash is not null)
           or e.created_at is distinct from t.created_at
           or e.updated_at is distinct from t.updated_at
    ) or exists (
        select 1 from overthink_private.ideas i
        left join overthink_private.v11_entries e
          on e.user_id = i.user_id and e.legacy_kind = 'idea' and e.legacy_id = i.id
        where e.id is distinct from i.id or e.area is distinct from 'projects'
           or e.folder_id is distinct from i.project_id
           or e.content is distinct from i.content
           or e.individual_pin_hash is not null
           or e.created_at is distinct from i.created_at
           or e.updated_at is distinct from i.updated_at
    ) or exists (
        select 1 from overthink_private.projects p
        join overthink_private.folders parent
          on parent.user_id = p.user_id and parent.id = p.folder_id
        left join overthink_private.v11_folders f
          on f.user_id = p.user_id and f.legacy_kind = 'project' and f.legacy_id = p.id
        where f.id is distinct from p.id or f.area is distinct from 'projects'
           or f.name is distinct from (parent.name || ' / ' || p.name)
           or f.legacy_parent_id is distinct from parent.id
           or f.created_at is distinct from p.created_at
           or f.updated_at is distinct from p.updated_at
    ) or exists (
        select 1 from overthink_private.folders old
        left join overthink_private.v11_folders f
          on f.user_id = old.user_id and f.legacy_kind = 'empty_folder' and f.legacy_id = old.id
        where not exists (
            select 1 from overthink_private.projects p
            where p.user_id = old.user_id and p.folder_id = old.id
        ) and (
            f.id is null or f.area is distinct from 'projects'
            or f.name is distinct from old.name
            or f.created_at is distinct from old.created_at
            or f.updated_at is distinct from old.updated_at
        )
    ) or exists (
        select 1 from overthink_private.projects p
        left join overthink_private.v11_entries e
          on e.user_id = p.user_id and e.legacy_kind = 'project_description' and e.legacy_id = p.id
        where p.description <> '' and (
            e.id is null or e.area is distinct from 'projects'
            or e.folder_id is distinct from p.id
            or e.content is distinct from p.description
            or e.individual_pin_hash is not null
            or e.preview_hidden is distinct from true
            or e.created_at is distinct from p.created_at
            or e.updated_at is distinct from p.updated_at
        )
    ) then
        raise exception 'V11_SNAPSHOT_DATA_MISMATCH';
    end if;

    update overthink_private.v11_storage_state
    set refreshed_at = clock_timestamp()
    where singleton;
end;
$$;

revoke all on function overthink_private.refresh_v11_snapshot()
from public, anon, authenticated;

-- Produzir a primeira cópia, na mesma transação da criação da estrutura.
-- A fonte oficial continua sendo o modelo legado até o cutover.
select overthink_private.refresh_v11_snapshot();

commit;
