export default ({ config }) => {
  const isDevelopment = process.env.APP_VARIANT === 'development';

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
