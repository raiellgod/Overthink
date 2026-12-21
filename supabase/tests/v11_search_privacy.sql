-- Executar integralmente apenas no DEV ativo após 0011.
-- A busca é local; validar a fronteira server-side de metadados da listagem.
-- Fixtures fictícias, revertidas por rollback.
begin;
do $$
begin
    if not overthink_private.v11_active() then raise exception 'TEST_REQUIRES_ACTIVE_DEV'; end if;
end;
$$;

insert into auth.users(id,email) values
 ('10000000-0000-4000-8000-000000000131','v11-search-a@example.invalid'),
 ('10000000-0000-4000-8000-000000000132','v11-search-b@example.invalid');
insert into auth.sessions(id,user_id,created_at,updated_at) values
 ('20000000-0000-4000-8000-000000000131','10000000-0000-4000-8000-000000000131',now(),now()),
 ('20000000-0000-4000-8000-000000000132','10000000-0000-4000-8000-000000000132',now(),now());
insert into overthink_private.privacy_settings(user_id,default_pin_hash) values
 ('10000000-0000-4000-8000-000000000131',overthink_private.hash_pin('739251')),
 ('10000000-0000-4000-8000-000000000132',overthink_private.hash_pin('739251'));

set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000131';
set local request.jwt.claims='{"sub":"10000000-0000-4000-8000-000000000131","session_id":"20000000-0000-4000-8000-000000000131","role":"authenticated"}';
do $$
declare
    t text; f uuid; plain uuid; hidden uuid; individual uuid; ordinary_hidden uuid;
    r jsonb; x jsonb;
begin
    r:=public.v11_vault('thoughts','invalid','list');
    if r->>'code' is distinct from 'VAULT_LOCKED' or r ? 'entries' or r ? 'folders'
        then raise exception 'FAIL 01: listagem sem autorização'; end if;
    t:=public.v11_unlock('thoughts','739251')->>'token';
    f:=(public.v11_vault('thoughts',t,'create_folder',p_text=>'Pasta CONFIDENCIAL')->>'id')::uuid;
    plain:=(public.v11_vault('thoughts',t,'create_entry',p_text=>'12345678901234567890SUFIXOAVULSO')->>'id')::uuid;
    hidden:=(public.v11_vault('thoughts',t,'create_entry',p_folder=>f,p_text=>'SEGREDOOCULTO',p_pin=>'825194',p_hidden=>true)->>'id')::uuid;
    individual:=(public.v11_vault('thoughts',t,'create_entry',p_folder=>f,p_text=>'ABCDEFGHIJKLMNOPQRSTSUFIXOINDIVIDUAL',p_pin=>'825194',p_hidden=>false)->>'id')::uuid;
    ordinary_hidden:=(public.v11_vault('thoughts',t,'create_entry',p_text=>'SEGREDOAVULSO',p_hidden=>true)->>'id')::uuid;
    r:=public.v11_vault('thoughts',t,'list');
    if t is null or f is null or plain is null or hidden is null or individual is null or ordinary_hidden is null
        or r->'ok' is distinct from 'true'::jsonb or jsonb_array_length(r->'entries') is distinct from 4
        then raise exception 'FAIL 02: fixtures e listagem autorizada'; end if;

    select j into x from jsonb_array_elements(r->'folders') j where j->>'id'=f::text;
    if x->>'name' is distinct from 'P••••••••' then raise exception 'FAIL 03: máscara'; end if;
    select j into x from jsonb_array_elements(r->'entries') j where j->>'id'=plain::text;
    if x->>'preview' is distinct from '12345678901234567890…' or x->'folder_id' is distinct from 'null'::jsonb
        then raise exception 'FAIL 04: prévia avulsa limitada'; end if;
    select j into x from jsonb_array_elements(r->'entries') j where j->>'id'=individual::text;
    if x->>'preview' is distinct from 'ABCDEFGHIJKLMNOPQRST…' or x->'individual' is distinct from 'true'::jsonb
        or x->>'folder_id' is distinct from f::text
        then raise exception 'FAIL 05: prévia individual permitida e pasta'; end if;
    select j into x from jsonb_array_elements(r->'entries') j where j->>'id'=hidden::text;
    if x->'preview' is distinct from 'null'::jsonb or x->'preview_hidden' is distinct from 'true'::jsonb
        then raise exception 'FAIL 06: prévia individual oculta'; end if;
    select j into x from jsonb_array_elements(r->'entries') j where j->>'id'=ordinary_hidden::text;
    if x->'preview' is distinct from 'null'::jsonb or x->'preview_hidden' is distinct from 'true'::jsonb
        then raise exception 'FAIL 07: prévia comum oculta'; end if;
    if exists (select 1 from jsonb_array_elements(r->'entries') j where j ? 'content' or j ? 'individual_pin_hash')
        or r::text like '%SUFIXOAVULSO%' or r::text like '%SUFIXOINDIVIDUAL%'
        or r::text like '%SEGREDOOCULTO%' or r::text like '%SEGREDOAVULSO%' or r::text like '%CONFIDENCIAL%'
        then raise exception 'FAIL 08: conteúdo não autorizado na resposta'; end if;
    if public.v11_vault('thoughts',t,'open_entry',individual)->>'code' is distinct from 'INDIVIDUAL_PIN_REQUIRED'
        then raise exception 'FAIL 09: prévia não autoriza leitura integral'; end if;
    r:=public.v11_vault('projects',t,'list');
    if r->>'code' is distinct from 'VAULT_LOCKED' or r ? 'entries' or r ? 'folders'
        then raise exception 'FAIL 10: isolamento de áreas'; end if;

    perform public.v11_vault('thoughts',t,'close');
    r:=public.v11_vault('thoughts',t,'list');
    if r->>'code' is distinct from 'VAULT_LOCKED' or r ? 'entries' or r ? 'folders'
        then raise exception 'FAIL 11: encerramento'; end if;
end;
$$;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000132';
set local request.jwt.claims='{"sub":"10000000-0000-4000-8000-000000000132","session_id":"20000000-0000-4000-8000-000000000132","role":"authenticated"}';
do $$
declare t text; r jsonb;
begin
    t:=public.v11_unlock('thoughts','739251')->>'token';
    r:=public.v11_vault('thoughts',t,'list');
    if r->'ok' is distinct from 'true'::jsonb or r->'entries' is distinct from '[]'::jsonb
        or r->'folders' is distinct from '[]'::jsonb
        then raise exception 'FAIL 12: isolamento de contas'; end if;
end;
$$;
reset role;
select '12/12 V11 SEARCH PRIVACY TESTS PASSED' as result;
rollback;
