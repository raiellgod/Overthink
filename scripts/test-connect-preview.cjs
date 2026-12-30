const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { test } = require('node:test');
const ts = require('typescript');

const source = readFileSync('src/features/connect/connect-preview-policy.ts', 'utf8');
const js = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const moduleUnderTest = { exports: {} };
new Function('module', 'exports', js)(moduleUnderTest, moduleUnderTest.exports);
const { isConnectPreviewAllowed } = moduleUnderTest.exports;

const valid = {
  development: true,
  platform: 'android',
  flag: 'true',
  supabaseUrl: 'https://fdpeyeqyueecpzdyauxm.supabase.co',
  vaultFlag: 'true',
};

test('preview allowed only with complete DEV Android configuration', () => {
  assert.equal(isConnectPreviewAllowed(valid), true);
});
for (const [name, overrides] of [
  ['release bundle', { development: false }],
  ['web', { platform: 'web' }],
  ['iOS', { platform: 'ios' }],
  ['missing opt-in', { flag: undefined }],
  ['false opt-in', { flag: 'false' }],
  ['missing DEV URL', { supabaseUrl: undefined }],
  ['different Supabase', { supabaseUrl: 'https://another-project.supabase.co' }],
  ['missing vault flag', { vaultFlag: undefined }],
  ['disabled vault', { vaultFlag: 'false' }],
]) {
  test('preview denied: ' + name, () => {
    assert.equal(isConnectPreviewAllowed({ ...valid, ...overrides }), false);
  });
}
