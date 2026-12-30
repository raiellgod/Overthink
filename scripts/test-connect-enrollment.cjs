const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { test } = require('node:test');
const ts = require('typescript');

function load(path, imports = {}, env = {}) {
  const js = ts.transpileModule(readFileSync(path, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const mod = { exports: {} };
  new Function('module', 'exports', 'require', 'process', js)(
    mod,
    mod.exports,
    (name) => {
      assert.ok(Object.hasOwn(imports, name), 'unexpected import');
      return imports[name];
    },
    { env },
  );
  return mod.exports;
}
const base = 'src/features/connect/';
const client = load(base + 'connect-enrollment-client.ts');
const policy = load(base + 'connect-preview-policy.ts');
const form = {
  category: 'psychologist',
  name: '  Profissional Teste  ',
  registration: '000abc',
  uf: 'sp',
  crp: '06',
  rqe: '999',
  adult: true,
  pin: '123456',
  confirmation: '123456',
};
const status = {
  ok: true,
  code: 'ENROLLMENT_STATUS',
  eligibility: 'declared_adult',
  professional_status: 'pending',
  pin_configured: true,
};
const args = client.prepareEnrollment(form).args;

test('enrollment requires preview gate and exact second opt-in', () => {
  assert.equal(policy.isEnrollmentAllowed(true, 'true'), true);
  for (const flag of [undefined, 'false', 'TRUE', '1', ''])
    assert.equal(policy.isEnrollmentAllowed(true, flag), false);
  assert.equal(policy.isEnrollmentAllowed(false, 'true'), false);
});
test('psychologist payload uses exact RPC arguments, preserves leading zeros and excludes RQE', () => {
  assert.deepEqual(args, {
    p_category: 'psychologist',
    p_professional_name: 'Profissional Teste',
    p_registration_number: '000ABC',
    p_registration_uf: 'SP',
    p_crp_region: '06',
    p_rqe: null,
    p_adult_attested: true,
    p_pin: '123456',
    p_pin_confirmation: '123456',
  });
});
test('psychiatrist drops CRP and accepts absent RQE for pending submission', () => {
  const value = client.prepareEnrollment({ ...form, category: 'psychiatrist', rqe: '' }).args;
  assert.equal(value.p_crp_region, null);
  assert.equal(value.p_rqe, null);
});
test('psychiatrist preserves RQE leading zeros', () => {
  assert.equal(
    client.prepareEnrollment({ ...form, category: 'psychiatrist', rqe: '00123' }).args.p_rqe,
    '00123',
  );
});
for (const [label, overrides, code] of [
  ['adult declaration', { adult: false }, 'ADULT_DECLARATION_REQUIRED'],
  ['profession invalid', { category: 'other' }, 'INVALID_PROFILE'],
  ['empty name', { name: ' ' }, 'INVALID_PROFILE'],
  ['name control character', { name: 'A\nB' }, 'INVALID_PROFILE'],
  ['unknown UF', { uf: 'ZZ' }, 'INVALID_PROFILE'],
  ['registration separator', { registration: '06/123' }, 'INVALID_PROFILE'],
  ['invalid CRP', { crp: '6' }, 'INVALID_PROFILE'],
  ['invalid RQE', { category: 'psychiatrist', rqe: 'ABC' }, 'INVALID_PROFILE'],
  ['PIN too short', { pin: '123' }, 'INVALID_PIN_FORMAT'],
  ['PIN trailing newline', { pin: '123456\n' }, 'INVALID_PIN_FORMAT'],
  ['PIN mismatch', { confirmation: '654321' }, 'PIN_CONFIRMATION_MISMATCH'],
])
  test('validation refuses ' + label, () =>
    assert.deepEqual(client.prepareEnrollment({ ...form, ...overrides }), { code }),
  );

test('pending status returns only minimum typed fields', () => {
  assert.deepEqual(client.parseEnrollmentStatus(status), {
    kind: 'status',
    status: { eligibility: 'declared_adult', professionalStatus: 'pending', pinConfigured: true },
  });
});
test('all known professional statuses are accepted without granting privilege', () => {
  for (const professional_status of [
    'pending',
    'verified',
    'rejected',
    'suspended',
    'withdrawn',
    'not_submitted',
  ]) {
    assert.equal(
      client.parseEnrollmentStatus({
        ...status,
        professional_status,
        pin_configured: professional_status !== 'not_submitted',
      }).kind,
      'status',
    );
  }
});
test('unknown status, extra data, contradictory absent profile or invalid typing fail closed', () => {
  for (const value of [
    null,
    [],
    { ...status, pin_hash: 'fixture' },
    { ...status, eligibility: 'other' },
    { ...status, professional_status: 'active' },
    { ...status, pin_configured: 'true' },
    { ...status, professional_status: 'not_submitted' },
    { ...status, ok: 1 },
  ]) {
    assert.deepEqual(client.parseEnrollmentStatus(value), { kind: 'uncertain' });
  }
});
test('known status denials are restricted to auth and gate', () => {
  for (const code of ['AUTH_REQUIRED', 'ENROLLMENT_UNAVAILABLE'])
    assert.deepEqual(client.parseEnrollmentStatus({ ok: false, code }), { kind: 'denied', code });
  assert.deepEqual(client.parseEnrollmentStatus({ ok: false, code: 'INVALID_PIN_FORMAT' }), {
    kind: 'uncertain',
  });
});
test('submission only recognizes exact pending confirmation', () => {
  assert.deepEqual(client.parseEnrollmentSubmission({ ok: true, code: 'PENDING_REVIEW' }), {
    kind: 'submitted',
  });
  for (const data of [
    { ok: true, code: 'VERIFIED' },
    { ok: true, code: 'PENDING_REVIEW', token: 'fixture' },
    { ok: false, code: 'UNKNOWN' },
  ])
    assert.deepEqual(client.parseEnrollmentSubmission(data), { kind: 'uncertain' });
});
test('status reads only exact RPC without parameters', async () => {
  const calls = [];
  const result = await client.readEnrollment(async (...params) => {
    calls.push(params);
    return { data: status, error: null };
  });
  assert.equal(result.kind, 'status');
  assert.deepEqual(calls, [['connect_enrollment_status', undefined]]);
});
test('submission never resends on transport failure or ambiguous response', async () => {
  for (const transportResult of [
    () => {
      throw Error('fixture');
    },
    () => ({ data: null, error: { message: 'fixture' } }),
    () => ({ data: { ok: true }, error: null }),
  ]) {
    let count = 0;
    const result = await client.submitEnrollment(async (name, actualArgs) => {
      count++;
      assert.equal(name, 'connect_submit_professional');
      assert.deepEqual(actualArgs, args);
      return transportResult();
    }, args);
    assert.equal(count, 1);
    assert.deepEqual(result, { kind: 'uncertain' });
  }
});
test('explicit authorization header and no PostgREST automatic retry', async () => {
  const calls = [];
  const mod = load(
    base + 'connect-enrollment-access.ts',
    {
      './connect-preview-access': { connectPreviewEnabled: true },
      './connect-preview-policy': policy,
      '@/lib/supabase': {
        supabase: {
          rpc(name, params) {
            calls.push([name, params]);
            return {
              setHeader(name, value) {
                calls.push([name, value]);
                return this;
              },
              retry(value) {
                calls.push(['retry', value]);
                return Promise.resolve({ data: null, error: null });
              },
            };
          },
        },
      },
    },
    { EXPO_PUBLIC_CONNECT_ENROLLMENT_DEV: 'true' },
  );
  await mod.enrollmentTransport('fake-session')('connect_submit_professional', args);
  assert.deepEqual(calls, [
    ['connect_submit_professional', args],
    ['Authorization', 'Bearer fake-session'],
    ['retry', false],
  ]);
});
test('disabled access or missing token never calls Supabase', async () => {
  for (const [preview, flag, token] of [
    [false, 'true', 'fake'],
    [true, 'false', 'fake'],
    [true, 'true', ''],
  ]) {
    const mod = load(
      base + 'connect-enrollment-access.ts',
      {
        './connect-preview-access': { connectPreviewEnabled: preview },
        './connect-preview-policy': policy,
        '@/lib/supabase': {
          supabase: {
            rpc() {
              assert.fail('must not dispatch');
            },
          },
        },
      },
      { EXPO_PUBLIC_CONNECT_ENROLLMENT_DEV: flag },
    );
    assert.deepEqual(await mod.enrollmentTransport(token)('connect_enrollment_status', undefined), {
      data: null,
      error: true,
    });
  }
});
