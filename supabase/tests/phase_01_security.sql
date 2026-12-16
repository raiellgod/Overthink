begin;

-- Contas temporárias, exclusivas para testes.

insert into auth.users (id, email)
values
    (
        '10000000-0000-4000-8000-000000000001',
        'overthink-test-a@example.invalid'
    ),
    (
        '10000000-0000-4000-8000-000000000002',
        'overthink-test-b@example.invalid'
    );

set local role authenticated;

set local request.jwt.claim.sub =
    '10000000-0000-4000-8000-000000000001';

do $$
declare
    v_result jsonb;
    v_thought_id uuid;
    v_folder_id uuid;
    v_project_id uuid;
    v_idea_id uuid;
    v_new_thought_id uuid;

    v_default_pin text := '739251';
    v_individual_pin text := '825194';
    v_content text := 'Conteúdo temporário de teste.';
begin

    -- 01. Configurar PIN padrão.

    v_result := public.setup_default_pin(
        v_default_pin
    );

    if (v_result ->> 'ok') is distinct from 'true' then
        raise exception 'TEST 01 FAILED: %', v_result;
    end if;


    -- 02. Validar PIN padrão.

    v_result := public.verify_default_pin(
        v_default_pin
    );

    if (v_result ->> 'ok') is distinct from 'true' then
        raise exception 'TEST 02 FAILED: %', v_result;
    end if;


    -- 03. Criar pensamento protegido.

    v_result := public.create_thought(
        v_content,
        v_individual_pin
    );

    if (v_result ->> 'ok') is distinct from 'true' then
        raise exception 'TEST 03 FAILED: %', v_result;
    end if;

    v_thought_id := (v_result ->> 'id')::uuid;


    -- 04. Listagem sem exposição do conteúdo.

    v_result := public.list_thoughts();

    if (v_result ->> 'ok') is distinct from 'true'
       or v_result::text like '%Conteúdo temporário%'
       or v_result::text like '%pin_hash%'
    then
        raise exception 'TEST 04 FAILED: %', v_result;
    end if;


    -- 05. Ler usando PIN individual.

    v_result := public.read_thought(
        v_thought_id,
        v_individual_pin
    );

    if (v_result ->> 'ok') is distinct from 'true'
       or (v_result -> 'item' ->> 'content')
          is distinct from v_content
    then
        raise exception 'TEST 05 FAILED: %', v_result;
    end if;


    -- 06. Editar pensamento.

    v_content := 'Pensamento atualizado para teste.';

    v_result := public.update_thought(
        v_thought_id,
        v_individual_pin,
        v_content
    );

    if (v_result ->> 'ok') is distinct from 'true' then
        raise exception 'TEST 06 FAILED: %', v_result;
    end if;


    -- 07. Criar pasta.

    v_result := public.create_folder(
        'Pasta de teste',
        v_default_pin
    );

    if (v_result ->> 'ok') is distinct from 'true' then
        raise exception 'TEST 07 FAILED: %', v_result;
    end if;

    v_folder_id := (v_result ->> 'id')::uuid;


    -- 08. Criar projeto.

    v_result := public.create_project(
        v_folder_id,
        'Projeto de teste',
        'Descrição de teste',
        v_default_pin
    );

    if (v_result ->> 'ok') is distinct from 'true' then
        raise exception 'TEST 08 FAILED: %', v_result;
    end if;

    v_project_id := (v_result ->> 'id')::uuid;


    -- 09. Copiar pensamento para projeto.

    v_result := public.transfer_thought_to_project(
        v_thought_id,
        v_project_id,
        v_individual_pin,
        v_default_pin,
        false
    );

    if (v_result ->> 'ok') is distinct from 'true' then
        raise exception 'TEST 09 FAILED: %', v_result;
    end if;

    v_idea_id := (v_result ->> 'id')::uuid;


    -- 10. Conferir conteúdo transferido.

    v_result := public.read_idea(
        v_idea_id,
        v_default_pin
    );

    if (v_result ->> 'ok') is distinct from 'true'
       or (v_result -> 'item' ->> 'content')
          is distinct from v_content
    then
        raise exception 'TEST 10 FAILED: %', v_result;
    end if;


    -- 11. Mover ideia para pensamentos.

    v_result := public.transfer_idea_to_thought(
        v_idea_id,
        v_default_pin,
        null,
        true
    );

    if (v_result ->> 'ok') is distinct from 'true' then
        raise exception 'TEST 11 FAILED: %', v_result;
    end if;

    v_new_thought_id := (v_result ->> 'id')::uuid;


    -- 12. Conferir pensamento com PIN padrão.

    v_result := public.read_thought(
        v_new_thought_id,
        v_default_pin
    );

    if (v_result ->> 'ok') is distinct from 'true'
       or (v_result -> 'item' ->> 'content')
          is distinct from v_content
    then
        raise exception 'TEST 12 FAILED: %', v_result;
    end if;


    -- 13. Conferir remoção da ideia original.

    v_result := public.read_idea(
        v_idea_id,
        v_default_pin
    );

    if (v_result ->> 'code')
        is distinct from 'IDEA_NOT_FOUND'
    then
        raise exception 'TEST 13 FAILED: %', v_result;
    end if;


    -- 14. Bloquear acesso direto à tabela.

    begin
        perform 1
        from overthink_private.thoughts
        limit 1;

        raise exception 'TEST 14 FAILED: DIRECT ACCESS';

    exception
        when insufficient_privilege then
            null;
    end;


    -- 15. Trocar identidade para outra conta.

    perform set_config(
        'request.jwt.claim.sub',
        '10000000-0000-4000-8000-000000000002',
        true
    );

    v_result := public.setup_default_pin(
        '918462'
    );

    if (v_result ->> 'ok') is distinct from 'true' then
        raise exception 'TEST 15 FAILED: %', v_result;
    end if;


    -- 16. Impedir leitura entre contas.

    v_result := public.read_thought(
        v_thought_id,
        v_individual_pin
    );

    if (v_result ->> 'code')
        is distinct from 'THOUGHT_NOT_FOUND'
       or v_result ? 'item'
    then
        raise exception 'TEST 16 FAILED: %', v_result;
    end if;


    -- 17. Impedir acesso a projeto de outra conta.

    v_result := public.read_project(
        v_project_id,
        '918462'
    );

    if (v_result ->> 'code')
        is distinct from 'PROJECT_NOT_FOUND'
    then
        raise exception 'TEST 17 FAILED: %', v_result;
    end if;


    -- Retornar à conta original.

    perform set_config(
        'request.jwt.claim.sub',
        '10000000-0000-4000-8000-000000000001',
        true
    );


    -- 18. Impedir uso do PIN padrão
    -- em pensamento com PIN individual.

    v_result := public.read_thought(
        v_thought_id,
        v_default_pin
    );

    if (v_result ->> 'ok') is distinct from 'false'
       or v_result ? 'item'
    then
        raise exception 'TEST 18 FAILED: %', v_result;
    end if;


    -- 19. Impedir acesso imediatamente
    -- após uma tentativa incorreta.

    v_result := public.read_thought(
        v_thought_id,
        '000000'
    );

    if (v_result ->> 'ok') is distinct from 'false'
       or v_result ? 'item'
    then
        raise exception 'TEST 19 FAILED: %', v_result;
    end if;

    raise notice '19/19 SECURITY TESTS PASSED';

end;
$$;

reset role;

select
    '19/19 SECURITY TESTS PASSED' as result;

rollback;