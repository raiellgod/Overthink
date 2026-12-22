-- Executar exclusivamente no banco DEV, após a migration 0008.
-- Todos os registros e a reconstrução da cópia são revertidos no final.
begin;

do $$
declare
    a uuid := gen_random_uuid();
    b uuid := gen_random_uuid();
    f uuid := gen_random_uuid();
    empty_f uuid := gen_random_uuid();
    p uuid := gen_random_uuid();
    p2 uuid := gen_random_uuid();
    t uuid := gen_random_uuid();
    t2 uuid := gen_random_uuid();
    i uuid := t; -- Colisão proposital de IDs entre áreas.
    other_f uuid := gen_random_uuid();
    h text := overthink_private.hash_pin('825194');
    created timestamptz := '2025-01-02T10:00:00Z';
    modified timestamptz := '2025-01-03T12:00:00Z';
    result jsonb;
begin
    insert into auth.users (id, email) values
        (a, a::text || '@example.invalid'), (b, b::text || '@example.invalid');
    insert into overthink_private.folders (id, user_id, name, created_at, updated_at)
    values (f, a, 'Trabalho', created, modified),
        (empty_f, a, 'Vazia', created, modified),
        (other_f, b, 'Outra conta', created, modified);
    insert into overthink_private.projects
        (id, user_id, folder_id, name, description, created_at, updated_at)
    values (p, a, f, 'Aplicativo', 'Descrição original', created, modified),
        (p2, a, f, 'Sem descrição', '', created, modified);
    insert into overthink_private.thoughts
        (id, user_id, content, individual_pin_hash, created_at, updated_at)
    values (t, a, 'Pensamento privado', h, created, modified),
        (t2, a, 'Pensamento comum', null, created, modified);
    insert into overthink_private.ideas
        (id, user_id, project_id, content, created_at, updated_at)
    values (i, a, p, 'Ideia original', created, modified);

    perform overthink_private.refresh_v11_snapshot();

    -- 01. Pastas planas, nomes compostos e datas.
    if not exists (select 1 from overthink_private.v11_folders
        where user_id = a and area = 'projects' and id = p
          and name = 'Trabalho / Aplicativo' and legacy_kind = 'project'
          and legacy_id = p and legacy_parent_id = f
          and created_at = created and updated_at = modified)
        or (select count(*) from overthink_private.v11_folders where user_id = a) <> 3
    then raise exception 'FAIL 01: pastas planas'; end if;
    raise notice 'PASS 01: pastas planas';

    -- 02. Pastas antigas vazias permanecem.
    if not exists (select 1 from overthink_private.v11_folders
        where user_id = a and area = 'projects' and legacy_kind = 'empty_folder'
          and legacy_id = empty_f and name = 'Vazia'
          and created_at = created and updated_at = modified)
    then raise exception 'FAIL 02: pasta vazia'; end if;
    raise notice 'PASS 02: pasta vazia';

    -- 03. Conteúdo, hash individual, datas e ID preservados.
    if not exists (select 1 from overthink_private.v11_entries
        where user_id = a and area = 'thoughts' and id = t
          and folder_id is null and content = 'Pensamento privado'
          and individual_pin_hash = h and preview_hidden and not favorite
          and legacy_kind = 'thought' and legacy_id = t
          and created_at = created and updated_at = modified)
    then raise exception 'FAIL 03: pensamento individual'; end if;
    raise notice 'PASS 03: pensamento individual';

    -- 04. Pensamento comum sem PIN individual.
    if not exists (select 1 from overthink_private.v11_entries
        where user_id = a and area = 'thoughts' and id = t2
          and folder_id is null and content = 'Pensamento comum'
          and individual_pin_hash is null and not preview_hidden)
    then raise exception 'FAIL 04: pensamento comum'; end if;
    raise notice 'PASS 04: pensamento comum';

    -- 05. Ideia preservada inclusive se o ID coincide com um pensamento.
    if not exists (select 1 from overthink_private.v11_entries
        where user_id = a and area = 'projects' and id = i and folder_id = p
          and content = 'Ideia original' and individual_pin_hash is null
          and legacy_kind = 'idea' and legacy_id = i
          and created_at = created and updated_at = modified)
    then raise exception 'FAIL 05: ideia'; end if;
    raise notice 'PASS 05: ideia e colisao entre areas';

    -- 06. Descrição é uma entrada; descrição vazia não cria registro.
    if not exists (select 1 from overthink_private.v11_entries
        where user_id = a and area = 'projects' and folder_id = p
          and content = 'Descrição original' and legacy_kind = 'project_description'
          and legacy_id = p and preview_hidden
          and created_at = created and updated_at = modified)
        or exists (select 1 from overthink_private.v11_entries
            where user_id = a and legacy_kind = 'project_description' and legacy_id = p2)
        or (select count(*) from overthink_private.v11_entries where user_id = a) <> 4
    then raise exception 'FAIL 06: descricao'; end if;
    raise notice 'PASS 06: descricao';

    -- 07. Outro usuário recebe somente seus próprios vínculos.
    if (select count(*) from overthink_private.v11_folders where user_id = b) <> 1
        or not exists (select 1 from overthink_private.v11_folders
            where user_id = b and legacy_id = other_f and name = 'Outra conta')
        or exists (select 1 from overthink_private.v11_entries where user_id = b)
    then raise exception 'FAIL 07: conta B'; end if;
    raise notice 'PASS 07: contas independentes';

    -- 08. Chave estrangeira impede referência cruzada de conta.
    begin
        insert into overthink_private.v11_entries(user_id, area, folder_id, content)
        values (b, 'projects', p, 'invalido');
        raise exception 'FAIL 08: vinculo entre contas permitido';
    exception when foreign_key_violation then null;
    end;
    raise notice 'PASS 08: vinculo entre contas negado';

    -- 09. Chave estrangeira impede referência cruzada de área.
    begin
        insert into overthink_private.v11_entries(user_id, area, folder_id, content)
        values (a, 'thoughts', p, 'invalido');
        raise exception 'FAIL 09: vinculo entre areas permitido';
    exception when foreign_key_violation then null;
    end;
    raise notice 'PASS 09: vinculo entre areas negado';

    -- 10. Pastas com textos não são apagadas acidentalmente por cascade.
    begin
        delete from overthink_private.v11_folders
        where user_id = a and area = 'projects' and id = p;
        raise exception 'FAIL 10: exclusao implicitamente permitida';
    exception when foreign_key_violation then null;
    end;
    raise notice 'PASS 10: exclusao protegida';

    -- 11. API antiga continua ativa, snapshot não vira fonte editável.
    perform set_config('request.jwt.claim.sub', a::text, true);
    result := public.setup_default_pin('739251');
    if result ->> 'ok' is distinct from 'true' then
        raise exception 'FAIL 11: setup';
    end if;
    result := public.update_thought(t2, '739251', 'Versao posterior');
    if result ->> 'ok' is distinct from 'true'
        or not exists (select 1 from overthink_private.v11_entries
            where user_id = a and area = 'thoughts' and id = t2
              and content = 'Pensamento comum')
    then raise exception 'FAIL 11: compatibilidade'; end if;
    raise notice 'PASS 11: API legada ativa';

    -- 12. Nova preparação incorpora mudanças sem duplicar origens.
    perform overthink_private.refresh_v11_snapshot();
    if not exists (select 1 from overthink_private.v11_entries
            where user_id = a and area = 'thoughts' and id = t2
              and content = 'Versao posterior')
        or (select count(*) from overthink_private.v11_entries where user_id = a) <> 4
        or (select count(*) from overthink_private.v11_folders where user_id = a) <> 3
    then raise exception 'FAIL 12: nova preparacao'; end if;
    raise notice 'PASS 12: nova preparacao';

    -- 13. Não altera os registros originais durante a migração.
    if not exists (select 1 from overthink_private.thoughts
            where user_id = a and id = t and content = 'Pensamento privado'
              and individual_pin_hash = h and created_at = created and updated_at = modified)
        or not exists (select 1 from overthink_private.projects
            where user_id = a and id = p and description = 'Descrição original'
              and folder_id = f)
        or not exists (select 1 from overthink_private.ideas
            where user_id = a and id = i and project_id = p and content = 'Ideia original')
    then raise exception 'FAIL 13: dados legados'; end if;
    raise notice 'PASS 13: dados legados';

    -- 14. Depois de ativado, o snapshot não pode ser reconstruído.
    update overthink_private.v11_storage_state set activated_at = clock_timestamp();
    begin
        perform overthink_private.refresh_v11_snapshot();
        raise exception 'FAIL 14: reconstrução após ativação';
    exception when raise_exception then
        if sqlerrm <> 'V11_SNAPSHOT_NOT_ALLOWED' then raise; end if;
    end;
    raise notice 'PASS 14: guarda de ativacao';
end;
$$;

-- 15. RLS ativo e nenhum acesso de cliente direto às novas tabelas.
do $$
declare
    t text;
    role_name text;
begin
    foreach t in array array['v11_storage_state','v11_entries','v11_folders'] loop
        if not exists (select 1 from pg_tables
            where schemaname = 'overthink_private' and tablename = t and rowsecurity)
        then raise exception 'FAIL 15: RLS %', t; end if;
        foreach role_name in array array['anon','authenticated'] loop
            if has_table_privilege(role_name, 'overthink_private.' || t,
                'select,insert,update,delete,truncate,references,trigger')
            then raise exception 'FAIL 15: acesso direto %', t; end if;
        end loop;
    end loop;
    if has_function_privilege('anon', 'overthink_private.refresh_v11_snapshot()', 'execute')
        or has_function_privilege('authenticated', 'overthink_private.refresh_v11_snapshot()', 'execute')
    then raise exception 'FAIL 15: rotina administrativa exposta'; end if;
    raise notice 'PASS 15: RLS e permissoes';
end;
$$;

select '15/15 SIMPLE VAULT STORAGE TESTS PASSED' as result;
rollback;
