-- Executar integralmente apenas em banco DEV com migrations 0001–0007.
-- Fixtures fictícias; rollback remove todos os registros criados neste teste.
begin;

insert into auth.users (id, email)
values
    ('10000000-0000-4000-8000-000000000071', 'overthink-concurrency-a@example.invalid'),
    ('10000000-0000-4000-8000-000000000072', 'overthink-concurrency-b@example.invalid');

set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000071';

do $$
declare
    v_pin text := '739251';
    v_individual text := '825194';
    v_thought uuid;
    v_folder uuid;
    v_project uuid;
    v_idea uuid;
    v_result jsonb;
    v_item jsonb;
    v_version timestamptz;
    v_new_version timestamptz;
begin
    v_result := public.setup_default_pin(v_pin);
    if v_result ->> 'ok' is distinct from 'true' then
        raise exception 'FAIL: setup A';
    end if;

    v_result := public.create_thought('original', v_individual);
    if v_result ->> 'ok' is distinct from 'true' then
        raise exception 'FAIL: setup thought';
    end if;
    v_thought := (v_result ->> 'id')::uuid;

    v_result := public.create_folder('original', v_pin);
    if v_result ->> 'ok' is distinct from 'true' then
        raise exception 'FAIL: setup folder';
    end if;
    v_folder := (v_result ->> 'id')::uuid;

    v_result := public.create_project(v_folder, 'original', 'descricao original', v_pin);
    if v_result ->> 'ok' is distinct from 'true' then
        raise exception 'FAIL: setup project';
    end if;
    v_project := (v_result ->> 'id')::uuid;

    v_result := public.create_idea(v_project, 'original', v_pin);
    if v_result ->> 'ok' is distinct from 'true' then
        raise exception 'FAIL: setup idea';
    end if;
    v_idea := (v_result ->> 'id')::uuid;

    -- 01. Duas edições iniciadas na mesma versão: somente a primeira sucede.
    v_item := public.read_thought(v_thought, v_individual) -> 'item';
    v_version := (v_item ->> 'updated_at')::timestamptz;
    v_result := public.update_thought_checked(v_thought, v_individual, 'primeira', v_version);
    if v_result ->> 'code' is distinct from 'THOUGHT_UPDATED'
       or v_result ->> 'ok' is distinct from 'true'
    then
        raise exception 'FAIL: thought primeira';
    end if;
    v_result := public.update_thought_checked(v_thought, v_individual, 'segunda', v_version);
    if v_result ->> 'code' is distinct from 'VERSION_CONFLICT'
       or v_result ->> 'ok' is distinct from 'false'
    then
        raise exception 'FAIL: thought conflito';
    end if;
    v_item := public.read_thought(v_thought, v_individual) -> 'item';
    v_new_version := (v_item ->> 'updated_at')::timestamptz;
    if v_item ->> 'content' is distinct from 'primeira'
       or v_new_version is null or v_new_version <= v_version
    then
        raise exception 'FAIL: thought preservacao';
    end if;
    raise notice 'PASS 01: thought';

    -- 02. Duas edições iniciadas na mesma versão: somente a primeira sucede.
    v_item := (select item from jsonb_array_elements(public.list_folders(v_pin) -> 'items') as items(item) where item ->> 'id' = v_folder::text);
    v_version := (v_item ->> 'updated_at')::timestamptz;
    v_result := public.update_folder_checked(v_folder, 'primeira', v_pin, v_version);
    if v_result ->> 'code' is distinct from 'FOLDER_UPDATED'
       or v_result ->> 'ok' is distinct from 'true'
    then
        raise exception 'FAIL: folder primeira';
    end if;
    v_result := public.update_folder_checked(v_folder, 'segunda', v_pin, v_version);
    if v_result ->> 'code' is distinct from 'VERSION_CONFLICT'
       or v_result ->> 'ok' is distinct from 'false'
    then
        raise exception 'FAIL: folder conflito';
    end if;
    v_item := (select item from jsonb_array_elements(public.list_folders(v_pin) -> 'items') as items(item) where item ->> 'id' = v_folder::text);
    v_new_version := (v_item ->> 'updated_at')::timestamptz;
    if v_item ->> 'name' is distinct from 'primeira'
       or v_new_version is null or v_new_version <= v_version
    then
        raise exception 'FAIL: folder preservacao';
    end if;
    raise notice 'PASS 02: folder';

    -- 03. Duas edições iniciadas na mesma versão: somente a primeira sucede.
    v_item := public.read_project(v_project, v_pin) -> 'item';
    v_version := (v_item ->> 'updated_at')::timestamptz;
    v_result := public.update_project_checked(v_project, 'primeira', 'descricao primeira', v_pin, v_version);
    if v_result ->> 'code' is distinct from 'PROJECT_UPDATED'
       or v_result ->> 'ok' is distinct from 'true'
    then
        raise exception 'FAIL: project primeira';
    end if;
    v_result := public.update_project_checked(v_project, 'segunda', 'descricao segunda', v_pin, v_version);
    if v_result ->> 'code' is distinct from 'VERSION_CONFLICT'
       or v_result ->> 'ok' is distinct from 'false'
    then
        raise exception 'FAIL: project conflito';
    end if;
    v_item := public.read_project(v_project, v_pin) -> 'item';
    v_new_version := (v_item ->> 'updated_at')::timestamptz;
    if v_item ->> 'name' is distinct from 'primeira'
       or v_new_version is null or v_new_version <= v_version
       or v_item ->> 'description' is distinct from 'descricao primeira'
    then
        raise exception 'FAIL: project preservacao';
    end if;
    raise notice 'PASS 03: project';

    -- 04. Duas edições iniciadas na mesma versão: somente a primeira sucede.
    v_item := public.read_idea(v_idea, v_pin) -> 'item';
    v_version := (v_item ->> 'updated_at')::timestamptz;
    v_result := public.update_idea_checked(v_idea, 'primeira', v_pin, v_version);
    if v_result ->> 'code' is distinct from 'IDEA_UPDATED'
       or v_result ->> 'ok' is distinct from 'true'
    then
        raise exception 'FAIL: idea primeira';
    end if;
    v_result := public.update_idea_checked(v_idea, 'segunda', v_pin, v_version);
    if v_result ->> 'code' is distinct from 'VERSION_CONFLICT'
       or v_result ->> 'ok' is distinct from 'false'
    then
        raise exception 'FAIL: idea conflito';
    end if;
    v_item := public.read_idea(v_idea, v_pin) -> 'item';
    v_new_version := (v_item ->> 'updated_at')::timestamptz;
    if v_item ->> 'content' is distinct from 'primeira'
       or v_new_version is null or v_new_version <= v_version
    then
        raise exception 'FAIL: idea preservacao';
    end if;
    raise notice 'PASS 04: idea';

    -- 05. Versão nula não autoriza atualização.
    v_result := public.update_thought_checked(v_thought, v_individual, 'nula', null);
    if v_result ->> 'code' is distinct from 'INVALID_VERSION'
       or v_result ->> 'ok' is distinct from 'false'
    then
        raise exception 'FAIL: versao nula';
    end if;
    raise notice 'PASS 05: versao obrigatoria';

    -- 06. Uma edição da API 1.0 invalida a versão anterior da 1.1.
    v_item := public.read_thought(v_thought, v_individual) -> 'item';
    v_version := (v_item ->> 'updated_at')::timestamptz;
    v_result := public.update_thought(v_thought, v_individual, 'legado');
    if v_result ->> 'code' is distinct from 'THOUGHT_UPDATED'
       or v_result ->> 'ok' is distinct from 'true'
    then
        raise exception 'FAIL: legado';
    end if;
    v_result := public.update_thought_checked(v_thought, v_individual, 'segunda', v_version);
    if v_result ->> 'code' is distinct from 'VERSION_CONFLICT'
       or v_result ->> 'ok' is distinct from 'false'
    then
        raise exception 'FAIL: legado invalida';
    end if;
    raise notice 'PASS 06: compatibilidade legada';

    perform set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000072', true);
    v_result := public.setup_default_pin(v_pin);
    if v_result ->> 'ok' is distinct from 'true' then
        raise exception 'FAIL: setup B';
    end if;

    v_result := public.update_thought_checked(v_thought, v_individual, 'invasao', v_version);
    if v_result ->> 'code' is distinct from 'THOUGHT_NOT_FOUND'
       or v_result ->> 'ok' is distinct from 'false'
    then
        raise exception 'FAIL: thought isolamento';
    end if;
    raise notice 'PASS 07: isolamento thought';

    v_result := public.update_folder_checked(v_folder, 'invasao', v_pin, v_version);
    if v_result ->> 'code' is distinct from 'FOLDER_NOT_FOUND'
       or v_result ->> 'ok' is distinct from 'false'
    then
        raise exception 'FAIL: folder isolamento';
    end if;
    raise notice 'PASS 08: isolamento folder';

    v_result := public.update_project_checked(v_project, 'invasao', 'descricao invasao', v_pin, v_version);
    if v_result ->> 'code' is distinct from 'PROJECT_NOT_FOUND'
       or v_result ->> 'ok' is distinct from 'false'
    then
        raise exception 'FAIL: project isolamento';
    end if;
    raise notice 'PASS 09: isolamento project';

    v_result := public.update_idea_checked(v_idea, 'invasao', v_pin, v_version);
    if v_result ->> 'code' is distinct from 'IDEA_NOT_FOUND'
       or v_result ->> 'ok' is distinct from 'false'
    then
        raise exception 'FAIL: idea isolamento';
    end if;
    raise notice 'PASS 10: isolamento idea';

    -- 11. PIN universal não substitui o individual no fluxo normal.
    perform set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000071', true);
    v_item := public.read_thought(v_thought, v_individual) -> 'item';
    v_version := (v_item ->> 'updated_at')::timestamptz;
    v_result := public.update_thought_checked(v_thought, v_pin, 'incorreta', v_version);
    if v_result ->> 'code' is distinct from 'INVALID_PIN'
       or v_result ->> 'ok' is distinct from 'false'
    then
        raise exception 'FAIL: PIN individual';
    end if;
    v_result := public.update_thought_checked(v_thought, v_individual, 'bloqueada', v_version);
    if v_result ->> 'code' is distinct from 'PIN_BLOCKED'
       or v_result ->> 'ok' is distinct from 'false'
    then
        raise exception 'FAIL: limite de tentativas';
    end if;
    raise notice 'PASS 11: PIN individual e rate limit';

end;
$$;

reset role;

-- 12. Somente autenticados podem executar as novas RPCs.
do $$
declare
    v_signature text;
begin
    foreach v_signature in array array[
        'public.update_thought_checked(uuid,text,text,timestamptz)',
        'public.update_folder_checked(uuid,text,text,timestamptz)',
        'public.update_project_checked(uuid,text,text,text,timestamptz)',
        'public.update_idea_checked(uuid,text,text,timestamptz)'
    ] loop
        if has_function_privilege('anon', v_signature, 'execute')
           or not has_function_privilege('authenticated', v_signature, 'execute')
        then
            raise exception 'FAIL: privilegios %', v_signature;
        end if;
    end loop;
    raise notice 'PASS 12: privilegios';
end;
$$;

select '12/12 OPTIMISTIC CONCURRENCY TESTS PASSED' as result;

rollback;
