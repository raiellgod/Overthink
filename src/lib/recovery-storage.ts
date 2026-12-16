import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const RECOVERY_KEY = 'overthink.recovery.pending';

let webRecoveryPending = false;

export const recoveryStorage = {
  async isPending(): Promise<boolean> {
    if (Platform.OS === 'web') {
      return webRecoveryPending;
    }

    const value = await SecureStore.getItemAsync(RECOVERY_KEY);

    return value === 'true';
  },

  async markPending(): Promise<void> {
    if (Platform.OS === 'web') {
      webRecoveryPending = true;
      return;
    }

    await SecureStore.setItemAsync(RECOVERY_KEY, 'true');
  },

  async clear(): Promise<void> {
    if (Platform.OS === 'web') {
      webRecoveryPending = false;
      return;
    }

    await SecureStore.deleteItemAsync(RECOVERY_KEY);
  },
};
