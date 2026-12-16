begin;

-- Schema privado
create schema overthink_private;

revoke all on schema overthink_private
from public, anon, authenticated;

-- Configurações de privacidade
create table overthink_private.privacy_settings (
    user_id uuid primary key
        references auth.users(id) on delete cascade,

    default_pin_hash text not null,

    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- Pensamentos
create table overthink_private.thoughts (
    id uuid primary key default gen_random_uuid(),

    user_id uuid not null
        references auth.users(id) on delete cascade,

    content text not null,
    individual_pin_hash text,

    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),

    unique (user_id, id)
);

-- Pastas
create table overthink_private.folders (
    id uuid primary key default gen_random_uuid(),

    user_id uuid not null
        references auth.users(id) on delete cascade,

    name text not null
        check (length(trim(name)) > 0),

    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),

    unique (user_id, id)
);

-- Projetos
create table overthink_private.projects (
    id uuid primary key default gen_random_uuid(),

    user_id uuid not null
        references auth.users(id) on delete cascade,

    folder_id uuid not null,

    name text not null
        check (length(trim(name)) > 0),

    description text not null default '',

    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),

    unique (user_id, id),

    foreign key (user_id, folder_id)
        references overthink_private.folders(user_id, id)
        on delete cascade
);

-- Ideias
create table overthink_private.ideas (
    id uuid primary key default gen_random_uuid(),

    user_id uuid not null
        references auth.users(id) on delete cascade,

    project_id uuid not null,

    content text not null,

    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),

    unique (user_id, id),

    foreign key (user_id, project_id)
        references overthink_private.projects(user_id, id)
        on delete cascade
);

-- Controle de tentativas de PIN
create table overthink_private.pin_attempts (
    user_id uuid not null
        references auth.users(id) on delete cascade,

    scope_key text not null,

    failed_attempts integer not null default 0
        check (failed_attempts >= 0),

    blocked_until timestamptz,

    last_attempt_at timestamptz,

    primary key (user_id, scope_key)
);

-- Índices
create index thoughts_user_created_idx
    on overthink_private.thoughts
    (user_id, created_at desc);

create index folders_user_idx
    on overthink_private.folders (user_id);

create index projects_folder_idx
    on overthink_private.projects (user_id, folder_id);

create index ideas_project_idx
    on overthink_private.ideas (user_id, project_id);

-- Habilitar RLS
alter table overthink_private.privacy_settings
    enable row level security;

alter table overthink_private.thoughts
    enable row level security;

alter table overthink_private.folders
    enable row level security;

alter table overthink_private.projects
    enable row level security;

alter table overthink_private.ideas
    enable row level security;

alter table overthink_private.pin_attempts
    enable row level security;

-- Bloquear acesso direto
revoke all privileges on all tables
in schema overthink_private
from public, anon, authenticated;

revoke all privileges on all sequences
in schema overthink_private
from public, anon, authenticated;

-- Restringir privilégios de objetos futuros
alter default privileges in schema overthink_private
    revoke all on tables from public, anon, authenticated;

alter default privileges in schema overthink_private
    revoke execute on functions
    from public, anon, authenticated;

alter default privileges in schema overthink_private
    revoke all on sequences
    from public, anon, authenticated;

commit;