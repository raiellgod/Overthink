const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { test } = require('node:test');
const ts = require('typescript');

const source = readFileSync('src/services/v11-vault.service.ts', 'utf8');
const js = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

function load(rpc) {
  const module = { exports: {} };
  const customRequire = (name) => {
    if (name === '@/lib/supabase') return { supabase: { rpc } };
    if (name === '@/services/privacy.service') return { PrivacyError: class extends Error {} };
    throw new Error('Unexpected import');
  };
  new Function('require', 'module', 'exports', js)(customRequire, module, module.exports);
  return module.exports;
}
const ok = (data = {}) => ({ data: { ok: true, ...data }, error: null });
const token = 'a'.repeat(64);
const unlock = (api) => api.unlockVault('thoughts', '123456', () => true);

test('unlock and list use area and token; hidden preview discarded', async () => {
  const calls = [];
  const api = load(async (name, args) => {
    calls.push([name, args]);
    return name === 'v11_unlock'
      ? ok({ token })
      : ok({
          folders: [],
          entries: [
            {
              id: '1',
              updated_at: 'date',
              folder_id: null,
              preview: 'sensitive',
              preview_hidden: true,
              individual: true,
            },
          ],
        });
  });
  const session = await unlock(api);
  assert.equal((await session.list()).entries[0].preview, null);
  assert.deepEqual(calls[1][1], { p_area: 'thoughts', p_token: token, p_action: 'list' });
});

test('closed session refuses further requests and sends close', async () => {
  const actions = [];
  const api = load(async (name, args) => {
    actions.push(args.p_action);
    return ok({ token });
  });
  const session = await unlock(api);
  session.close();
  await assert.rejects(session.list(), { code: 'VAULT_LOCKED' });
  assert.deepEqual(actions, [undefined, 'close']);
});

test('late unlock is closed without returning a session', async () => {
  let current = true;
  const actions = [];
  const api = load(async (name, args) => {
    actions.push(args.p_action);
    if (name === 'v11_unlock') current = false;
    return ok({ token });
  });
  await assert.rejects(
    api.unlockVault('projects', '123456', () => current),
    { code: 'VAULT_LOCKED' },
  );
  await new Promise(setImmediate);
  assert.deepEqual(actions, [undefined, 'close']);
});

test('invalid token rejected', async () => {
  const api = load(async () => ok({ token: 'invalid' }));
  await assert.rejects(unlock(api), { code: 'RESPONSE' });
});

test('version conflict propagated without treating mutation as success', async () => {
  const api = load(async (name) =>
    name === 'v11_unlock'
      ? ok({ token })
      : { data: { ok: false, code: 'VERSION_CONFLICT' }, error: null },
  );
  const session = await unlock(api);
  await assert.rejects(session.request('update_entry', { p_expected: 'date' }), {
    code: 'VERSION_CONFLICT',
  });
});

test('server expiry is rejected', async () => {
  const api = load(async (name) =>
    name === 'v11_unlock'
      ? ok({ token })
      : { data: { ok: false, code: 'VAULT_LOCKED' }, error: null },
  );
  const session = await unlock(api);
  await assert.rejects(session.list(), { code: 'VAULT_LOCKED' });
});

const item = { id: 'entry-id', updated_at: 'version-1' };

test('manage pin sends current universal PIN, new PIN, area, version and token only to dedicated RPC', async () => {
  const calls = [];
  const api = load(async (name, args) => {
    calls.push([name, args]);
    return name === 'v11_unlock'
      ? ok({ token })
      : ok({ code: 'PIN_SET', updated_at: 'version-2', content: 'unexpected' });
  });
  const session = await unlock(api);
  assert.equal(
    await session.manageEntryPin(item, '123456', { action: 'set_pin', newPin: '654321' }),
    undefined,
  );
  assert.deepEqual(calls[1], [
    'v11_manage_entry_pin',
    {
      p_area: 'thoughts',
      p_token: token,
      p_id: 'entry-id',
      p_expected: 'version-1',
      p_action: 'set_pin',
      p_universal_pin: '123456',
      p_new_pin: '654321',
    },
  ]);
  assert.equal(calls.length, 2);
});

test('remove individual PIN sends no new PIN and does not open the text', async () => {
  const calls = [];
  const api = load(async (name, args) => {
    calls.push([name, args]);
    return name === 'v11_unlock'
      ? ok({ token })
      : ok({ code: 'PIN_REMOVED', updated_at: 'version-2' });
  });
  const session = await api.unlockVault('projects', '123456', () => true);
  await session.manageEntryPin(item, '123456', { action: 'remove_pin' });
  assert.equal(calls[1][1].p_area, 'projects');
  assert.equal(calls[1][1].p_new_pin, null);
  assert.equal(calls[1][1].p_action, 'remove_pin');
  assert.equal(calls.length, 2);
});

test('delete is a separate explicit action', async () => {
  const calls = [];
  const api = load(async (name, args) => {
    calls.push([name, args]);
    return name === 'v11_unlock' ? ok({ token }) : ok({ code: 'ENTRY_DELETED' });
  });
  const session = await unlock(api);
  await session.manageEntryPin(item, '123456', { action: 'delete' });
  assert.equal(calls[1][1].p_action, 'delete');
  assert.equal(calls[1][1].p_new_pin, null);
});

test('recovery errors are propagated without retry or fallback', async () => {
  for (const code of [
    'INVALID_PIN',
    'PIN_BLOCKED',
    'VERSION_CONFLICT',
    'NOT_FOUND',
    'VAULT_LOCKED',
  ]) {
    let requests = 0;
    const api = load(async (name) =>
      name === 'v11_unlock'
        ? ok({ token })
        : (requests++, { data: { ok: false, code }, error: null }),
    );
    const session = await unlock(api);
    await assert.rejects(session.manageEntryPin(item, '123456', { action: 'remove_pin' }), {
      code,
    });
    assert.equal(requests, 1);
  }
});

test('unexpected success response is rejected', async () => {
  for (const data of [{ code: 'ENTRY_DELETED' }, { code: 'PIN_SET' }]) {
    const api = load(async (name) => (name === 'v11_unlock' ? ok({ token }) : ok(data)));
    const session = await unlock(api);
    await assert.rejects(
      session.manageEntryPin(item, '123456', { action: 'set_pin', newPin: '654321' }),
      { code: 'RESPONSE' },
    );
  }
});

test('closed session never transmits the recovery PIN', async () => {
  const names = [];
  const api = load(async (name) => {
    names.push(name);
    return ok({ token });
  });
  const session = await unlock(api);
  session.close();
  await assert.rejects(session.manageEntryPin(item, '123456', { action: 'delete' }), {
    code: 'VAULT_LOCKED',
  });
  assert.equal(names.includes('v11_manage_entry_pin'), false);
});

test('late recovery response is not accepted after lock', async () => {
  let finish;
  const api = load(async (name) =>
    name === 'v11_unlock'
      ? ok({ token })
      : name === 'v11_manage_entry_pin'
        ? new Promise((resolve) => {
            finish = resolve;
          })
        : ok(),
  );
  const session = await unlock(api);
  const result = session.manageEntryPin(item, '123456', { action: 'set_pin', newPin: '654321' });
  await new Promise(setImmediate);
  session.close();
  finish(ok({ code: 'PIN_SET', updated_at: 'version-2' }));
  await assert.rejects(result, { code: 'VAULT_LOCKED' });
});
