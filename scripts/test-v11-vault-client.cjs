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
