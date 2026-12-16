begin;

insert into auth.users (id, email)
values (
    '10000000-0000-4000-8000-000000000003',
    'overthink-rate-test@example.invalid'
);

set local role authenticated;

set local request.jwt.claim.sub =
    '10000000-0000-4000-8000-000000000003';

do $$
declare
    v_result jsonb;
    v_first_id uuid;
    v_second_id uuid;

    v_default_pin text := '739251';
    v_individual_pin text := '825194';
begin

    -- Preparar ambiente de teste.

    v_result := public.setup_default_pin(
        v_default_pin
    );

    if (v_result ->> 'ok') is distinct from 'true' then
        raise exception 'SETUP FAILED: %', v_result;
    end if;

    v_result := public.create_thought(
        'Primeiro pensamento de teste',
        v_individual_pin
    );

    if (v_result ->> 'ok') is distinct from 'true' then
        raise exception 'SETUP FAILED: %', v_result;
    end if;

    v_first_id := (v_result ->> 'id')::uuid;

    v_result := public.create_thought(
        'Segundo pensamento de teste',
        v_individual_pin
    );

    if (v_result ->> 'ok') is distinct from 'true' then
        raise exception 'SETUP FAILED: %', v_result;
    end if;

    v_second_id := (v_result ->> 'id')::uuid;


    -- 01. Rejeitar PIN incorreto.

    v_result := public.read_thought(
        v_first_id,
        '123456'
    );

    if (v_result ->> 'ok') is distinct from 'false'
       or v_result ? 'item'
    then
        raise exception 'TEST 01 FAILED: %', v_result;
    end if;


    -- 02. Bloquear imediatamente uma nova tentativa,
    -- mesmo utilizando o PIN correto.

    v_result := public.read_thought(
        v_first_id,
        v_individual_pin
    );

    if (v_result ->> 'ok') is distinct from 'false'
       or v_result ? 'item'
    then
        raise exception 'TEST 02 FAILED: %', v_result;
    end if;


    -- 03. Impedir que outro pensamento
    -- contorne o bloqueio global.

    v_result := public.read_thought(
        v_second_id,
        v_individual_pin
    );

    if (v_result ->> 'ok') is distinct from 'false'
       or v_result ? 'item'
    then
        raise exception 'TEST 03 FAILED: %', v_result;
    end if;


    -- 04. Impedir que outra RPC protegida
    -- contorne o bloqueio global.

    v_result := public.list_folders(
        v_default_pin
    );

    if (v_result ->> 'ok') is distinct from 'false'
       or v_result ? 'items'
    then
        raise exception 'TEST 04 FAILED: %', v_result;
    end if;


    -- Aguardar o bloqueio inicial expirar.

    perform pg_sleep(3);


    -- 05. Permitir novamente o PIN correto.

    v_result := public.read_thought(
        v_first_id,
        v_individual_pin
    );

    if (v_result ->> 'ok') is distinct from 'true' then
        raise exception 'TEST 05 FAILED: %', v_result;
    end if;


    raise notice '5/5 RATE LIMIT TESTS PASSED';

end;
$$;

reset role;

select
    '5/5 RATE LIMIT TESTS PASSED' as result;

rollback;