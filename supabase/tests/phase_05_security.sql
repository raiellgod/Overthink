begin read only;

do $$
declare
    v_role text;
    v_name text;
    v_signature text;
    v_relation oid;
    v_function oid;

    v_tables text[] := array[
        'privacy_settings',
        'thoughts',
        'folders',
        'projects',
        'ideas',
        'pin_attempts',
        'pin_rate_limits'
    ];

    v_rpcs text[] := array[
        'public.get_privacy_status()',
        'public.setup_default_pin(text)',
        'public.change_default_pin(text,text)',
        'public.verify_default_pin(text)',
        'public.rotate_pin_recovery_code(text)',
        'public.recover_default_pin(text,text)',

        'public.list_thoughts()',
        'public.create_thought(text,text)',
        'public.read_thought(uuid,text)',
        'public.update_thought(uuid,text,text)',
        'public.delete_thought(uuid,text)',
        'public.change_thought_pin(uuid,text,text)',

        'public.list_folders(text)',
        'public.create_folder(text,text)',
        'public.update_folder(uuid,text,text)',
        'public.delete_folder(uuid,text)',

        'public.list_projects(uuid,text)',
        'public.create_project(uuid,text,text,text)',
        'public.read_project(uuid,text)',
        'public.update_project(uuid,text,text,text)',
        'public.delete_project(uuid,text)',

        'public.list_ideas(uuid,text)',
        'public.create_idea(uuid,text,text)',
        'public.read_idea(uuid,text)',
        'public.update_idea(uuid,text,text)',
        'public.delete_idea(uuid,text)',

        'public.transfer_thought_to_project(uuid,uuid,text,text,boolean)',
        'public.transfer_idea_to_thought(uuid,text,text,boolean)'
    ];

begin

    -- 01. Restringir acesso ao schema privado.

    foreach v_role in array array[
        'anon',
        'authenticated'
    ]
    loop

        if has_schema_privilege(
            v_role::name,
            'overthink_private',
            'USAGE, CREATE'
        ) then

            raise exception
                'TEST 01 FAILED: schema access - %',
                v_role;

        end if;

    end loop;

    raise notice 'PASS 01: Schema privado protegido';


    -- 02. Verificar existencia das tabelas e RLS.

    foreach v_name in array v_tables
    loop

        v_relation := to_regclass(
            format(
                'overthink_private.%I',
                v_name
            )
        );

        if v_relation is null then

            raise exception
                'TEST 02 FAILED: missing table - %',
                v_name;

        end if;

        if not exists (
            select 1
            from pg_catalog.pg_class
            where oid = v_relation
              and relrowsecurity = true
        ) then

            raise exception
                'TEST 02 FAILED: RLS disabled - %',
                v_name;

        end if;

    end loop;

    raise notice 'PASS 02: RLS habilitada nas tabelas privadas';


    -- 03. Impedir permissoes diretas nas tabelas.

    foreach v_role in array array[
        'anon',
        'authenticated'
    ]
    loop

        foreach v_name in array v_tables
        loop

            v_relation := to_regclass(
                format(
                    'overthink_private.%I',
                    v_name
                )
            );

            if has_table_privilege(
                v_role::name,
                v_relation,
                'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER'
            )
            or has_any_column_privilege(
                v_role::name,
                v_relation,
                'SELECT, INSERT, UPDATE, REFERENCES'
            )
            then

                raise exception
                    'TEST 03 FAILED: direct access - % / %',
                    v_role,
                    v_name;

            end if;

        end loop;

    end loop;

    raise notice 'PASS 03: Acesso direto negado';


    -- 04. Impedir execucao das funcoes internas.

    foreach v_role in array array[
        'anon',
        'authenticated'
    ]
    loop

        for v_function in

            select p.oid
            from pg_catalog.pg_proc p
            join pg_catalog.pg_namespace n
                on n.oid = p.pronamespace
            where n.nspname = 'overthink_private'

        loop

            if has_function_privilege(
                v_role::name,
                v_function,
                'EXECUTE'
            ) then

                raise exception
                    'TEST 04 FAILED: private function - % / %',
                    v_role,
                    v_function::regprocedure;

            end if;

        end loop;

    end loop;

    raise notice 'PASS 04: Funcoes internas protegidas';


    -- 05. Verificar permissoes e seguranca das RPCs.

    foreach v_signature in array v_rpcs
    loop

        v_function := to_regprocedure(v_signature);

        if v_function is null then

            raise exception
                'TEST 05 FAILED: missing RPC - %',
                v_signature;

        end if;

        if has_function_privilege(
            'anon',
            v_function,
            'EXECUTE'
        ) then

            raise exception
                'TEST 05 FAILED: anonymous RPC access - %',
                v_signature;

        end if;

        if not has_function_privilege(
            'authenticated',
            v_function,
            'EXECUTE'
        ) then

            raise exception
                'TEST 05 FAILED: authenticated RPC access - %',
                v_signature;

        end if;

        if not exists (
            select 1
            from pg_catalog.pg_proc p
            where p.oid = v_function
              and p.prosecdef = true
              and coalesce(
                  p.proconfig,
                  array[]::text[]
              ) && array[
                  'search_path=""',
                  'search_path='
              ]
        ) then

            raise exception
                'TEST 05 FAILED: unsafe RPC configuration - %',
                v_signature;

        end if;

    end loop;

    raise notice 'PASS 05: RPCs protegidas';

    raise notice '5/5 PHASE 05 SECURITY TESTS PASSED';

end;
$$;

select
    '5/5 PHASE 05 SECURITY TESTS PASSED' as result;

rollback;
