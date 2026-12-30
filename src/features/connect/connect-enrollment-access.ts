import { connectPreviewEnabled } from './connect-preview-access';
import { supabase } from '@/lib/supabase';
import type { EnrollmentTransport } from './connect-enrollment-client';
import { isEnrollmentAllowed } from './connect-preview-policy';

export const connectEnrollmentEnabled = isEnrollmentAllowed(
  connectPreviewEnabled,
  process.env.EXPO_PUBLIC_CONNECT_ENROLLMENT_DEV,
);

// Bind the request to the session that initiated the action, not a later account.
// No retries, no payload logging, no direct table access.
export function enrollmentTransport(accessToken: string): EnrollmentTransport {
  return (name, args) => {
    if (!connectEnrollmentEnabled || !accessToken) {
      return Promise.resolve({ data: null, error: true });
    }
    return supabase
      .rpc(name, args)
      .setHeader('Authorization', 'Bearer ' + accessToken)
      .retry(false);
  };
}
