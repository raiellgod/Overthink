import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const options: SecureStore.SecureStoreOptions = {
  requireAuthentication: false,
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

const memoryStorage = new Map<string, string>();

export const authStorage = {
  async getItem(key: string): Promise<string | null> {
    if (Platform.OS === 'web') {
      return memoryStorage.get(key) ?? null;
    }

    return SecureStore.getItemAsync(key, options);
  },

  async setItem(key: string, value: string): Promise<void> {
    if (Platform.OS === 'web') {
      memoryStorage.set(key, value);
      return;
    }

    await SecureStore.setItemAsync(key, value, options);
  },

  async removeItem(key: string): Promise<void> {
    if (Platform.OS === 'web') {
      memoryStorage.delete(key);
      return;
    }

    await SecureStore.deleteItemAsync(key, options);
  },
};
