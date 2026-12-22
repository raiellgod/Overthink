export default ({ config }) => {
  const isDevelopment = process.env.APP_VARIANT === 'development';
  const devUrl = 'https://fdpeyeqyueecpzdyauxm.supabase.co';
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  if (isDevelopment && url && url !== devUrl) {
    throw new Error('Overthink DEV precisa apontar para o Supabase DEV.');
  }
  if (process.env.APP_VARIANT === 'production') {
    const expected = process.env.OVERTHINK_PRODUCTION_SUPABASE_URL;
    if (
      !expected ||
      !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(expected) ||
      expected === devUrl ||
      url !== expected ||
      !process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.startsWith('sb_publishable_') ||
      process.env.EXPO_PUBLIC_V11_VAULT_ENABLED !== 'true'
    ) {
      throw new Error(
        'Build 1.1 de produção bloqueado: confira URL independente de produção, chave pública e ativação 1.1.',
      );
    }
  }

  if (!isDevelopment) {
    return config;
  }

  return {
    ...config,
    name: 'Overthink DEV',
    scheme: 'overthink-dev',

    android: {
      ...config.android,
      package: 'com.raielgodinho.overthink.dev',
    },
  };
};
