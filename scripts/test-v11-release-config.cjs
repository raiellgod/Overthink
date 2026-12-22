const assert = require('node:assert/strict');
const { test } = require('node:test');
const { readFileSync } = require('node:fs');
const config = JSON.parse(readFileSync('app.json', 'utf8')).expo;
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const eas = JSON.parse(readFileSync('eas.json', 'utf8'));
const getConfig = new Function(
  'process',
  readFileSync('app.config.js', 'utf8').replace('export default', 'return'),
);
const dev = 'https://fdpeyeqyueecpzdyauxm.supabase.co';
const prod = 'https://exampleproduction.supabase.co';
const env = {
  APP_VARIANT: 'production',
  EXPO_PUBLIC_SUPABASE_URL: prod,
  OVERTHINK_PRODUCTION_SUPABASE_URL: prod,
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_fixture',
  EXPO_PUBLIC_V11_VAULT_ENABLED: 'true',
};
const resolve = (values) => getConfig({ env: values })({ config });
test('release version and package identity', () => {
  assert.equal(pkg.version, '1.1.0');
  assert.equal(config.version, '1.1.0');
  assert.equal(config.android.versionCode, 2);
  assert.equal(resolve(env).android.package, 'com.raielgodinho.overthink');
});
test('DEV package isolated; production database disallowed in DEV', () => {
  assert.equal(
    resolve({ APP_VARIANT: 'development', EXPO_PUBLIC_SUPABASE_URL: dev }).android.package,
    'com.raielgodinho.overthink.dev',
  );
  assert.throws(() => resolve({ APP_VARIANT: 'development', EXPO_PUBLIC_SUPABASE_URL: prod }));
});
test('production build refuses missing, mismatched or DEV target and disabled flag', () => {
  for (const change of [
    { OVERTHINK_PRODUCTION_SUPABASE_URL: '' },
    { EXPO_PUBLIC_SUPABASE_URL: dev },
    { OVERTHINK_PRODUCTION_SUPABASE_URL: dev, EXPO_PUBLIC_SUPABASE_URL: dev },
    { EXPO_PUBLIC_V11_VAULT_ENABLED: 'false' },
    { EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: '' },
    { EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_fixture' },
  ])
    assert.throws(() => resolve({ ...env, ...change }));
});
test('production EAS build explicitly selects protected model and production environment', () => {
  assert.equal(eas.build.production.environment, 'production');
  assert.equal(eas.build.production.env.APP_VARIANT, 'production');
  assert.equal(eas.build.production.env.EXPO_PUBLIC_V11_VAULT_ENABLED, 'true');
  assert.equal(eas.build.production.android.buildType, 'apk');
});
