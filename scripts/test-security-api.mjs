import assert from 'node:assert/strict';
import process from 'node:process';
import { setTimeout } from 'node:timers/promises';
import { createClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

assert(url, 'URL do Supabase não configurada.');
assert(key?.startsWith('sb_publishable_'), 'Utilize a chave publicável do Supabase.');

const options = {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
};

const anonymous = createClient(url, key, options);
const clientA = createClient(url, key, options);
const clientB = createClient(url, key, options);

const defaultPin = '739251';
const individualPin = '864193';
const wrongPin = '123456';
const content = 'Conteúdo fictício para teste de segurança.';

let passed = 0;

function approve(message) {
  passed += 1;
  console.log(`PASS ${passed}: ${message}`);
}

async function rpc(client, name, args = {}) {
  const { data, error } = await client.rpc(name, args);

  assert(!error, `Falha na RPC ${name}: ${error?.code}`);

  return data;
}

async function login(client, email, password) {
  assert(email && password, 'Credenciais de teste ausentes.');

  const { data, error } = await client.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error) {
    throw new Error(`Falha na autenticação: ${error.code} - ${error.message}`);
  }

  assert(data.user, 'Usuário não retornado pelo Supabase.');

  return data.user.id;
}

async function main() {
  const userA = await login(clientA, process.env.TEST_EMAIL_A, process.env.TEST_PASSWORD_A);

  const userB = await login(clientB, process.env.TEST_EMAIL_B, process.env.TEST_PASSWORD_B);

  assert.notEqual(userA, userB);

  approve('Autenticação com duas contas independentes');

  const statusA = await rpc(clientA, 'get_privacy_status');
  const statusB = await rpc(clientB, 'get_privacy_status');

  assert.equal(statusA.configured, false);
  assert.equal(statusB.configured, false);

  const setupA = await rpc(clientA, 'setup_default_pin', {
    p_pin: defaultPin,
  });

  const setupB = await rpc(clientB, 'setup_default_pin', {
    p_pin: defaultPin,
  });

  assert.equal(setupA.ok, true);
  assert.equal(setupB.ok, true);

  approve('Configuração isolada de PIN por usuário');

  const thoughtA = await rpc(clientA, 'create_thought', {
    p_content: content,
    p_individual_pin: individualPin,
  });

  const thoughtB = await rpc(clientA, 'create_thought', {
    p_content: content,
  });

  assert.equal(thoughtA.ok, true);
  assert.equal(thoughtB.ok, true);

  const listed = await rpc(clientA, 'list_thoughts');

  assert.equal(listed.ok, true);
  assert.equal(listed.items.length, 2);

  for (const item of listed.items) {
    assert(
      Object.keys(item).every((field) =>
        ['id', 'created_at', 'has_individual_pin'].includes(field),
      ),
    );
  }

  approve('Listagem sem conteúdo ou hashes');

  const privateTables = [
    'privacy_settings',
    'thoughts',
    'folders',
    'projects',
    'ideas',
    'pin_rate_limits',
  ];

  for (const table of privateTables) {
    const { error } = await clientA.schema('overthink_private').from(table).select('*').limit(1);

    assert(error, `Acesso direto indevido: ${table}`);
  }

  approve('Acesso direto às tabelas privadas negado');

  const anonymousAccess = await anonymous.rpc('list_thoughts');

  assert(anonymousAccess.error);

  approve('Acesso anônimo negado');

  const foreignRead = await rpc(clientB, 'read_thought', {
    p_thought_id: thoughtA.id,
    p_pin: individualPin,
  });

  assert.equal(foreignRead.ok, false);
  assert.equal(foreignRead.code, 'THOUGHT_NOT_FOUND');

  const foreignList = await rpc(clientB, 'list_thoughts');

  assert.equal(foreignList.items.length, 0);

  approve('Isolamento de conteúdo entre usuários');

  const validRead = await rpc(clientA, 'read_thought', {
    p_thought_id: thoughtA.id,
    p_pin: individualPin,
  });

  assert.equal(validRead.ok, true);
  assert.equal(validRead.item.content, content);

  approve('Leitura autorizada mediante PIN individual');

  let failedAttempts = 0;
  let blockedAttempts = 0;

  for (let round = 0; round < 10; round += 1) {
    const results = await Promise.all(
      Array.from({ length: 8 }, () =>
        rpc(clientA, 'read_thought', {
          p_thought_id: thoughtA.id,
          p_pin: wrongPin,
        }),
      ),
    );

    for (const result of results) {
      assert.equal(result.ok, false);
      assert(!result.item);

      assert(
        ['INVALID_PIN', 'PIN_BLOCKED'].includes(result.code),
        `Resposta inesperada: ${result.code}`,
      );

      if (result.code === 'INVALID_PIN') {
        failedAttempts += 1;
      }

      if (result.code === 'PIN_BLOCKED') {
        blockedAttempts += 1;
      }

      assert(result.blocked_until, 'Servidor não informou o prazo de bloqueio.');
    }

    console.log(
      `Rodada ${round + 1}: ` + `${failedAttempts} falhas, ` + `${blockedAttempts} bloqueios.`,
    );

    if (failedAttempts >= 5) {
      break;
    }

    const delay = 2 ** Math.max(0, failedAttempts - 1);

    await setTimeout(delay * 1000 + 1000);
  }

  assert(failedAttempts >= 5, 'O servidor não registrou cinco tentativas incorretas.');

  assert(blockedAttempts > 0, 'Nenhuma tentativa simultânea foi bloqueada.');

  approve('Tentativas simultâneas limitadas pelo servidor');
  const blockedRead = await rpc(clientA, 'read_thought', {
    p_thought_id: thoughtB.id,
    p_pin: defaultPin,
  });

  assert.equal(blockedRead.ok, false);
  assert.equal(blockedRead.code, 'PIN_BLOCKED');

  const blockedDefault = await rpc(clientA, 'verify_default_pin', { p_pin: defaultPin });

  assert.equal(blockedDefault.ok, false);
  assert.equal(blockedDefault.code, 'PIN_BLOCKED');

  const unaffectedUser = await rpc(clientB, 'verify_default_pin', { p_pin: defaultPin });

  assert.equal(unaffectedUser.ok, true);

  approve('Bloqueio global sem afetar outros usuários');

  console.log('\n9/9 SECURITY API TESTS PASSED');
}

try {
  await main();
} catch (error) {
  console.error(`\nTEST FAILED: ${error.message}`);
  process.exitCode = 1;
} finally {
  await Promise.allSettled([
    clientA.auth.signOut({ scope: 'local' }),
    clientB.auth.signOut({ scope: 'local' }),
  ]);
}
