begin;

insert into auth.users (id, email)
values (
    '10000000-0000-4000-8000-000000000004',
    'overthink-recovery-test@example.invalid'
);

set local role authenticated;

set local request.jwt.claim.sub =
    '10000000-0000-4000-8000-000000000004';

do $$
declare
    v_result jsonb;
    v_recovery_code text;
    v_new_code text;
    v_thought_id uuid;
begin

    -- 01. Configurar PIN e receber chave.

    v_result := public.setup_default_pin('739251');

    v_recovery_code :=
        v_result ->> 'recovery_code';

    if (v_result ->> 'ok') is distinct from 'true'
       or v_recovery_code is null
       or v_recovery_code !~ '^[0-9a-f]{32}$'
    then
        raise exception 'TEST 01 FAILED';
    end if;


    -- 02. Criar pensamento com PIN individual.

    v_result := public.create_thought(
        'Pensamento de teste',
        '825194'
    );

    if (v_result ->> 'ok') is distinct from 'true' then
        raise exception 'TEST 02 FAILED';
    end if;

    v_thought_id := (v_result ->> 'id')::uuid;


    -- 03. Recuperar PIN padrão.

    v_result := public.recover_default_pin(
        v_recovery_code,
        '918462'
    );

    if (v_result ->> 'ok') is distinct from 'true' then
        raise exception 'TEST 03 FAILED';
    end if;

    v_new_code := v_result ->> 'recovery_code';


    -- 04. Conferir geração de nova chave.

    if v_new_code is null
       or v_new_code = v_recovery_code
       or v_new_code !~ '^[0-9a-f]{32}$'
    then
        raise exception 'TEST 04 FAILED';
    end if;


    -- 05. Validar novo PIN padrão.

    v_result := public.verify_default_pin('918462');

    if (v_result ->> 'ok') is distinct from 'true' then
        raise exception 'TEST 05 FAILED';
    end if;


    -- 06. Preservar PIN individual.

    v_result := public.read_thought(
        v_thought_id,
        '825194'
    );

    if (v_result ->> 'ok') is distinct from 'true' then
        raise exception 'TEST 06 FAILED';
    end if;


    -- 07. Invalidar chave anteriormente utilizada.

    v_result := public.recover_default_pin(
        v_recovery_code,
        '111111'
    );

    if (v_result ->> 'code')
        is distinct from 'INVALID_RECOVERY_CODE'
    then
        raise exception 'TEST 07 FAILED';
    end if;


    -- 08. Bloquear nova tentativa imediata.

    v_result := public.recover_default_pin(
        v_new_code,
        '111111'
    );

    if (v_result ->> 'code')
        is distinct from 'PIN_BLOCKED'
    then
        raise exception 'TEST 08 FAILED';
    end if;

    perform pg_sleep(3);


    -- 09. Rejeitar PIN padrão anterior.

    v_result := public.verify_default_pin('739251');

    if (v_result ->> 'code')
        is distinct from 'INVALID_PIN'
    then
        raise exception 'TEST 09 FAILED';
    end if;

end;
$$;

reset role;

select '9/9 PIN RECOVERY TESTS PASSED' as result;

rollback;