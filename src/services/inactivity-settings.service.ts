import * as SecureStore from 'expo-secure-store';

export const INACTIVITY_OPTIONS = [1, 3, 5, 10, 15, 0] as const;
export type InactivityMinutes = (typeof INACTIVITY_OPTIONS)[number];

export const DEFAULT_INACTIVITY_MINUTES: InactivityMinutes = 5;

const STORAGE_KEY = 'overthink.inactivity.minutes';

export async function readInactivityMinutes(): Promise<InactivityMinutes> {
  try {
    const raw = await SecureStore.getItemAsync(STORAGE_KEY);
    return (
      INACTIVITY_OPTIONS.find((minutes) => String(minutes) === raw) ?? DEFAULT_INACTIVITY_MINUTES
    );
  } catch {
    return DEFAULT_INACTIVITY_MINUTES;
  }
}

export async function saveInactivityMinutes(minutes: InactivityMinutes): Promise<void> {
  if (!INACTIVITY_OPTIONS.includes(minutes)) {
    throw new Error('Tempo de bloqueio inválido.');
  }

  await SecureStore.setItemAsync(STORAGE_KEY, String(minutes));
}
