import { useFocusEffect, useIsFocused } from 'expo-router';
import { useCallback } from 'react';
import { Platform } from 'react-native';

import { useAuth } from '@/providers/auth-provider';
import { invalidateVaultSessions } from '@/services/v11-vault.service';

import { isConnectPreviewAllowed } from './connect-preview-policy';

export const connectPreviewEnabled = isConnectPreviewAllowed({
  development: __DEV__,
  platform: Platform.OS,
  flag: process.env.EXPO_PUBLIC_CONNECT_PREVIEW,
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
  vaultFlag: process.env.EXPO_PUBLIC_V11_VAULT_ENABLED,
});

export function useConnectPreviewAccess(): boolean {
  const focused = useIsFocused();
  const { user } = useAuth();
  const permitted = connectPreviewEnabled && Boolean(user);

  useFocusEffect(
    useCallback(() => {
      // Entering a preview must not leave an old vault unlock available.
      if (permitted) invalidateVaultSessions();
    }, [permitted]),
  );

  return permitted && focused;
}
