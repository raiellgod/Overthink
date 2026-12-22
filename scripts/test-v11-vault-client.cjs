const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { test } = require('node:test');
const ts = require('typescript');

const source = readFileSync('src/services/v11-vault.service.ts', 'utf8');
const js = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;

function load(rpc, clock = performance) {
  const module = { exports: {} };
  const customRequire = (name) => {
    if (name === '@/lib/supabase') return { supabase: { rpc } };
    if (name === '@/services/privacy.service') return { PrivacyError: class extends Error {} };
    throw new Error('Unexpected import');
  };
  new Function('require', 'module', 'exports', 'performance', js)(
    customRequire,
    module,
    module.exports,
    clock,
  );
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
              updated_at: '2026-12-21T10:00:00Z',
              created_at: '2026-12-20T10:00:00Z',
              favorite: true,
              folder_id: null,
              preview: 'sensitive',
              preview_hidden: true,
              individual: true,
            },
          ],
        });
  });
  const session = await unlock(api);
  const item = (await session.list()).entries[0];
  assert.equal(item.preview, null);
  assert.equal(item.favorite, true);
  assert.equal(item.created_at, '2026-12-20T10:00:00Z');
  assert.deepEqual(calls[1][1], {
    p_area: 'thoughts',
    p_token: token,
    p_action: 'list',
  });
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
    await session.manageEntryPin(item, '123456', {
      action: 'set_pin',
      newPin: '654321',
    }),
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
      session.manageEntryPin(item, '123456', {
        action: 'set_pin',
        newPin: '654321',
      }),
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
  const result = session.manageEntryPin(item, '123456', {
    action: 'set_pin',
    newPin: '654321',
  });
  await new Promise(setImmediate);
  session.close();
  finish(ok({ code: 'PIN_SET', updated_at: 'version-2' }));
  await assert.rejects(result, { code: 'VAULT_LOCKED' });
});

const fakeClock = () => {
  let time = 0;
  return {
    now: () => time,
    advance: (ms) => {
      time += ms;
    },
  };
};

test('parent lock invalidates pending unlock synchronously and closes late token', async () => {
  let finish;
  const actions = [];
  const api = load(async (name, args) => {
    actions.push(args.p_action);
    return name === 'v11_unlock'
      ? new Promise((resolve) => {
          finish = resolve;
        })
      : ok();
  });
  const result = unlock(api);
  await new Promise(setImmediate);
  api.invalidateVaultSessions();
  finish(ok({ token }));
  await assert.rejects(result, { code: 'VAULT_LOCKED' });
  await new Promise(setImmediate);
  assert.deepEqual(actions, [undefined, 'close']);
});

test('parent lock refuses queued reads and mutations even before unmount', async () => {
  const actions = [];
  const api = load(async (name, args) => {
    actions.push(args.p_action);
    return ok({ token });
  });
  const session = await unlock(api);
  const read = session.list();
  const write = session.request('delete_entry', { p_id: 'entry-id' });
  api.invalidateVaultSessions();
  await Promise.all([
    assert.rejects(read, { code: 'VAULT_LOCKED' }),
    assert.rejects(write, { code: 'VAULT_LOCKED' }),
  ]);
  assert.deepEqual(actions, [undefined, 'close']);
});

test('unlock of another area invalidates old session even if PIN fails', async () => {
  const api = load(async (name, args) =>
    name === 'v11_unlock' && args.p_area === 'projects'
      ? { data: { ok: false, code: 'INVALID_PIN' }, error: null }
      : ok({ token }),
  );
  const first = await unlock(api);
  await assert.rejects(
    api.unlockVault('projects', '654321', () => true),
    { code: 'INVALID_PIN' },
  );
  assert.equal(first.valid(), false);
});

test('monotonic idle deadline expires at 14 minutes without traffic', async () => {
  const clock = fakeClock();
  const api = load(async () => ok({ token }), clock);
  const session = await unlock(api);
  clock.advance(14 * 60_000 - 1);
  assert.equal(session.valid(), true);
  clock.advance(1);
  assert.equal(session.valid(), false);
  await assert.rejects(session.activity(), { code: 'VAULT_LOCKED' });
});

test('actual activity renews idle deadline and is throttled', async () => {
  const clock = fakeClock();
  let requests = 0;
  const api = load(async (name, args) => {
    if (name === 'v11_unlock') return ok({ token });
    if (args.p_action === 'activity') requests++;
    return ok({ code: 'ACTIVITY_RECORDED' });
  }, clock);
  const session = await unlock(api);
  clock.advance(10 * 60_000);
  await Promise.all([session.activity(), session.activity()]);
  clock.advance(29_000);
  await session.activity();
  assert.equal(requests, 1);
  clock.advance(4 * 60_000);
  assert.equal(session.valid(), true);
  clock.advance(10 * 60_000);
  assert.equal(session.valid(), false);
});

test('absolute deadline remains fixed despite regular activity', async () => {
  const clock = fakeClock();
  const api = load(
    async (name) => (name === 'v11_unlock' ? ok({ token }) : ok({ code: 'ACTIVITY_RECORDED' })),
    clock,
  );
  const session = await unlock(api);
  for (let i = 0; i < 47; i++) {
    clock.advance(10 * 60_000);
    await session.activity();
  }
  clock.advance(9 * 60_000 - 1);
  assert.equal(session.valid(), true);
  clock.advance(1);
  assert.equal(session.valid(), false);
});

test('activity delayed in queue does not turn into stale heartbeat', async () => {
  const clock = fakeClock();
  let finish;
  let requests = 0;
  const api = load(async (name, args) => {
    if (name === 'v11_unlock') return ok({ token });
    if (args.p_action === 'list')
      return new Promise((resolve) => {
        finish = resolve;
      });
    requests++;
    return ok({ code: 'ACTIVITY_RECORDED' });
  }, clock);
  const session = await unlock(api);
  const list = session.list();
  await new Promise(setImmediate);
  clock.advance(60_000);
  const activity = session.activity();
  clock.advance(31_000);
  finish(ok({ entries: [], folders: [] }));
  await list;
  await activity;
  assert.equal(requests, 0);
});

test('activity response arriving after deadline cannot resurrect session', async () => {
  const clock = fakeClock();
  let finish;
  const api = load(
    async (name, args) =>
      name === 'v11_unlock'
        ? ok({ token })
        : args.p_action === 'activity'
          ? new Promise((resolve) => {
              finish = resolve;
            })
          : ok(),
    clock,
  );
  const session = await unlock(api);
  clock.advance(13 * 60_000);
  const pending = session.activity();
  await new Promise(setImmediate);
  clock.advance(60_000);
  finish(ok({ code: 'ACTIVITY_RECORDED' }));
  await assert.rejects(pending, { code: 'VAULT_LOCKED' });
  assert.equal(session.valid(), false);
});

test('offline failure or unexpected activity response is not considered renewal', async () => {
  for (const response of [{ data: null, error: { message: 'offline' } }, ok({ code: 'OTHER' })]) {
    const clock = fakeClock();
    const api = load(async (name) => (name === 'v11_unlock' ? ok({ token }) : response), clock);
    const session = await unlock(api);
    clock.advance(13 * 60_000);
    await assert.rejects(session.activity(), {
      code: response.error ? 'NETWORK' : 'RESPONSE',
    });
    clock.advance(60_000);
    assert.equal(session.valid(), false);
  }
});

test('expired unlock response never exposes a session', async () => {
  const clock = fakeClock();
  const api = load(async (name) => {
    if (name === 'v11_unlock') clock.advance(14 * 60_000);
    return ok({ token });
  }, clock);
  await assert.rejects(unlock(api), { code: 'VAULT_LOCKED' });
});

test('favorite sends explicit desired and expected flags without opening content', async () => {
  const calls = [];
  const api = load(async (name, args) => {
    calls.push([name, args]);
    return name === 'v11_unlock' ? ok({ token }) : ok({ code: 'FAVORITE_SET', favorite: true });
  });
  const session = await unlock(api);
  await session.setFavorite({ id: 'id', favorite: false }, true);
  assert.deepEqual(calls[1], [
    'v11_set_favorite',
    {
      p_area: 'thoughts',
      p_token: token,
      p_id: 'id',
      p_expected_favorite: false,
      p_favorite: true,
    },
  ]);
  assert.equal(calls.length, 2);
});

test('favorite conflict is propagated without retry', async () => {
  let count = 0;
  const api = load(async (name) => {
    if (name === 'v11_unlock') return ok({ token });
    count++;
    return { data: { ok: false, code: 'FAVORITE_CONFLICT' }, error: null };
  });
  const session = await unlock(api);
  await assert.rejects(session.setFavorite({ id: 'id', favorite: true }, false), {
    code: 'FAVORITE_CONFLICT',
  });
  assert.equal(count, 1);
});

test('favorite rejects inconsistent acknowledgement', async () => {
  const api = load(async (name) =>
    name === 'v11_unlock' ? ok({ token }) : ok({ code: 'FAVORITE_SET', favorite: false }),
  );
  const session = await unlock(api);
  await assert.rejects(session.setFavorite({ id: 'id', favorite: false }, true), {
    code: 'RESPONSE',
  });
});

test('closed session refuses favorite change', async () => {
  const calls = [];
  const api = load(async (name) => {
    calls.push(name);
    return ok({ token });
  });
  const session = await unlock(api);
  session.close();
  await assert.rejects(session.setFavorite({ id: 'id', favorite: false }, true), {
    code: 'VAULT_LOCKED',
  });
  assert.equal(calls.includes('v11_set_favorite'), false);
});

test('late favorite response cannot restore a locked session', async () => {
  let finish;
  const api = load(async (name) =>
    name === 'v11_unlock' || name === 'v11_vault'
      ? ok({ token })
      : new Promise((resolve) => {
          finish = resolve;
        }),
  );
  const session = await unlock(api);
  const pending = session.setFavorite({ id: 'id', favorite: false }, true);
  await new Promise(setImmediate);
  session.close();
  finish(ok({ code: 'FAVORITE_SET', favorite: true }));
  await assert.rejects(pending, { code: 'VAULT_LOCKED' });
});

const orderModule = { exports: {} };
new Function(
  'module',
  'exports',
  ts.transpileModule(readFileSync('src/components/vault/v11-entry-order.ts', 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText,
)(orderModule, orderModule.exports);
const { visibleVaultEntries } = orderModule.exports;
const date = (day) => '2026-12-' + day + 'T10:00:00.000000+00:00';
const entries = [
  {
    id: 'a',
    folder_id: null,
    favorite: false,
    created_at: date('01'),
    updated_at: date('05'),
  },
  {
    id: 'b',
    folder_id: null,
    favorite: true,
    created_at: date('02'),
    updated_at: date('03'),
  },
  {
    id: 'c',
    folder_id: 'folder',
    favorite: true,
    created_at: date('03'),
    updated_at: date('06'),
  },
  {
    id: 'd',
    folder_id: 'other',
    favorite: true,
    created_at: date('04'),
    updated_at: date('07'),
  },
];
const ids = (rows) => rows.map((row) => row.id);
test('all four orderings and original array preservation', () => {
  assert.deepEqual(ids(visibleVaultEntries(entries, null, false, 'updated_desc')), ['a', 'b']);
  assert.deepEqual(ids(visibleVaultEntries(entries, null, false, 'updated_asc')), ['b', 'a']);
  assert.deepEqual(ids(visibleVaultEntries(entries, null, false, 'created_desc')), ['b', 'a']);
  assert.deepEqual(ids(visibleVaultEntries(entries, null, false, 'created_asc')), ['a', 'b']);
  assert.deepEqual(ids(entries), ['a', 'b', 'c', 'd']);
});
test('favorites never cross folder boundaries', () => {
  assert.deepEqual(ids(visibleVaultEntries(entries, null, true, 'updated_desc')), ['b']);
  assert.deepEqual(ids(visibleVaultEntries(entries, 'folder', true, 'updated_desc')), ['c']);
  assert.deepEqual(ids(visibleVaultEntries(entries, 'missing', true, 'updated_desc')), []);
});
test('sort retains submillisecond ordering for PostgreSQL versions', () => {
  const input = [
    { ...entries[0], updated_at: '2026-12-21T10:00:00.123002+00:00' },
    { ...entries[1], updated_at: '2026-12-21T10:00:00.123001Z' },
  ];
  assert.deepEqual(ids(visibleVaultEntries(input, null, false, 'updated_asc')), ['b', 'a']);
});

const searchable = [
  { ...entries[0], preview: 'Reunião de equipe…', preview_hidden: false, individual: false },
  { ...entries[1], preview: 'Reunião de vendas', preview_hidden: false, individual: true },
  { ...entries[2], preview: 'Reunião interna', preview_hidden: false, individual: false },
  { ...entries[3], preview: 'Reunião externa', preview_hidden: false, individual: false },
  { ...entries[0], id: 'hidden', preview: null, preview_hidden: true, favorite: true },
  { ...entries[0], id: 'invalid-hidden', preview: 'Reunião confidencial', preview_hidden: true },
  {
    ...entries[0],
    id: 'suffix',
    preview: 'Apenas o começo…',
    preview_hidden: false,
    content: 'Reunião confidencial',
  },
];

test('search ignores case and accents and respects the current folder', () => {
  assert.deepEqual(
    ids(visibleVaultEntries(searchable, null, false, 'updated_desc', '  REUNIAO  ')),
    ['a', 'b'],
  );
  assert.deepEqual(
    ids(visibleVaultEntries(searchable, 'folder', false, 'updated_desc', 'reunião')),
    ['c'],
  );
  assert.deepEqual(
    ids(visibleVaultEntries(searchable, 'other', false, 'updated_desc', 'reunião')),
    ['d'],
  );
});
test('search never matches hidden or full content, even if present in a malformed input', () => {
  assert.deepEqual(
    ids(visibleVaultEntries(searchable, null, false, 'updated_desc', 'confidencial')),
    [],
  );
  assert.deepEqual(
    ids(visibleVaultEntries(searchable, null, false, 'updated_desc', 'Prévia oculta')),
    [],
  );
});
test('search composes with favorite filtering and ordering', () => {
  assert.deepEqual(ids(visibleVaultEntries(searchable, null, true, 'created_desc', 'reuniao')), [
    'b',
  ]);
  assert.deepEqual(ids(visibleVaultEntries(searchable, null, false, 'created_desc', 'reuniao')), [
    'b',
    'a',
  ]);
});
test('empty search restores the current list without exposing other folders', () => {
  const before = visibleVaultEntries(searchable, null, false, 'updated_desc');
  assert.deepEqual(visibleVaultEntries(searchable, null, false, 'updated_desc', '  '), before);
  assert.equal(before.includes(searchable[4]), true);
  assert.equal(before.includes(searchable[2]), false);
});
test('query treated as literal text not regular expression or SQL pattern', () => {
  for (const query of ['.*', '[', '%', '_']) {
    assert.deepEqual(visibleVaultEntries(searchable, null, false, 'updated_desc', query), []);
  }
});
test('search and ordering never mutate the source metadata', () => {
  const before = JSON.stringify(searchable);
  visibleVaultEntries(searchable, null, true, 'created_asc', 'reunião');
  assert.equal(JSON.stringify(searchable), before);
});
test('search uses already authorized list without transmitting query or opening records', async () => {
  const calls = [];
  const api = load(async (name, args) => {
    calls.push([name, args]);
    return name === 'v11_unlock'
      ? ok({ token })
      : ok({ folders: [], entries: [{ ...searchable[0], content: 'SEGREDO NÃO AUTORIZADO' }] });
  });
  const session = await unlock(api);
  const listing = await session.list();
  assert.equal(Object.hasOwn(listing.entries[0], 'content'), false);
  assert.deepEqual(
    ids(visibleVaultEntries(listing.entries, null, false, 'updated_desc', 'reunião')),
    ['a'],
  );
  assert.deepEqual(
    visibleVaultEntries(listing.entries, null, false, 'updated_desc', 'SEGREDO'),
    [],
  );
  assert.equal(calls.length, 2);
  assert.equal(calls[1][1].p_action, 'list');
});
test('list rejects an overlong visible preview instead of searching extra characters', async () => {
  for (const preview of ['123456789012345678901', '123456789012345678901…']) {
    const api = load(async (name) =>
      name === 'v11_unlock'
        ? ok({ token })
        : ok({ folders: [], entries: [{ ...searchable[0], preview }] }),
    );
    const session = await unlock(api);
    await assert.rejects(session.list(), { code: 'RESPONSE' });
  }
});
test('list accepts the authorized 20 characters plus truncation marker', async () => {
  const preview = '12345678901234567890…';
  const api = load(async (name) =>
    name === 'v11_unlock'
      ? ok({ token })
      : ok({ folders: [], entries: [{ ...searchable[0], preview }] }),
  );
  const session = await unlock(api);
  assert.equal((await session.list()).entries[0].preview, preview);
});

test('transfer sends only source identity/version/token/action, never content or PIN', async () => {
  const calls = [];
  const api = load(async (name, args) => {
    calls.push([name, args]);
    return name === 'v11_unlock' ? ok({ token }) : ok({ code: 'ENTRY_COPIED' });
  });
  const session = await unlock(api);
  await session.transferEntry({ id: 'entry', updated_at: 'date', content: 'secret' }, 'copy');
  assert.deepEqual(calls[1], [
    'v11_transfer_entry',
    {
      p_area: 'thoughts',
      p_token: token,
      p_id: 'entry',
      p_expected: 'date',
      p_action: 'copy',
    },
  ]);
  assert.equal(calls.length, 2);
});
test('transfer rejects conflict without retry', async () => {
  let mutations = 0;
  const api = load(async (name) => {
    if (name === 'v11_unlock') return ok({ token });
    mutations++;
    return { data: { ok: false, code: 'VERSION_CONFLICT' }, error: null };
  });
  const session = await unlock(api);
  await assert.rejects(session.transferEntry({ id: 'entry', updated_at: 'date' }, 'move'), {
    code: 'VERSION_CONFLICT',
  });
  assert.equal(mutations, 1);
});
test('transfer rejects mismatched success code', async () => {
  const api = load(async (name) =>
    name === 'v11_unlock' ? ok({ token }) : ok({ code: 'ENTRY_COPIED' }),
  );
  const session = await unlock(api);
  await assert.rejects(session.transferEntry({ id: 'entry', updated_at: 'date' }, 'move'), {
    code: 'RESPONSE',
  });
});
test('locked session cannot transfer', async () => {
  const calls = [];
  const api = load(async (name) => {
    calls.push(name);
    return ok({ token });
  });
  const session = await unlock(api);
  session.close();
  await assert.rejects(session.transferEntry({ id: 'entry', updated_at: 'date' }, 'copy'), {
    code: 'VAULT_LOCKED',
  });
  assert.equal(calls.includes('v11_transfer_entry'), false);
});
test('a confirmed transfer after a lock is not retried or treated as a failed mutation', async () => {
  let finish;
  const api = load(async (name) =>
    name === 'v11_unlock' || name === 'v11_vault'
      ? ok({ token })
      : new Promise((resolve) => {
          finish = resolve;
        }),
  );
  const session = await unlock(api);
  const pending = session.transferEntry({ id: 'entry', updated_at: 'date' }, 'move');
  await new Promise(setImmediate);
  session.close();
  finish(ok({ code: 'ENTRY_MOVED' }));
  await pending;
  assert.equal(session.valid(), false);
});
test('transfer network uncertainty is not retried', async () => {
  let mutations = 0;
  const api = load(async (name) => {
    if (name === 'v11_unlock') return ok({ token });
    mutations++;
    return { data: null, error: { message: 'offline' } };
  });
  const session = await unlock(api);
  await assert.rejects(session.transferEntry({ id: 'entry', updated_at: 'date' }, 'copy'), {
    code: 'NETWORK',
  });
  assert.equal(mutations, 1);
});
