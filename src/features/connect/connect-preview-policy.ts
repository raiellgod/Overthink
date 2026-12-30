// A visual development preview is not an authorization mechanism.
// Keep it disabled for every production bundle, even if the flag is misconfigured.
export type ConnectPreviewEnvironment = {
  development: boolean;
  platform: string;
  flag: string | undefined;
  supabaseUrl: string | undefined;
  vaultFlag: string | undefined;
};

const DEV_SUPABASE_URL = 'https://fdpeyeqyueecpzdyauxm.supabase.co';

export function isConnectPreviewAllowed(environment: ConnectPreviewEnvironment): boolean {
  return (
    environment.development === true &&
    environment.platform === 'android' &&
    environment.flag === 'true' &&
    environment.supabaseUrl === DEV_SUPABASE_URL &&
    environment.vaultFlag === 'true'
  );
}

export function isEnrollmentAllowed(
  previewAllowed: boolean,
  enrollmentFlag: string | undefined,
): boolean {
  return previewAllowed === true && enrollmentFlag === 'true';
}
