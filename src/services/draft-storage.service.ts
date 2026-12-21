import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export type ThoughtDraft = {
  content: string;
  individual: boolean;
};

const options: SecureStore.SecureStoreOptions = {
  keychainService: 'overthink-drafts-v1',
  requireAuthentication: false,
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

// Serialise native operations per account (including server confirmation).
const pending = new Map<string, Promise<void>>();

function keyFor(accountId: string) {
  if (Platform.OS !== 'android' || !/^[0-9a-f-]{36}$/i.test(accountId)) {
    throw new Error('Armazenamento protegido indisponível.');
  }

  return `overthink.drafts.v1.${accountId}.thoughts.new`;
}

function enqueue<T>(key: string, operation: () => Promise<T>): Promise<T> {
  const result = (pending.get(key) ?? Promise.resolve()).then(operation);
  const tail = result.then(
    () => undefined,
    () => undefined,
  );

  pending.set(key, tail);
  void tail.then(() => {
    if (pending.get(key) === tail) pending.delete(key);
  });

  return result;
}

export const thoughtDraftStorage = {
  async read(accountId: string): Promise<ThoughtDraft | null> {
    const key = keyFor(accountId);

    return enqueue(key, async () => {
      const raw = await SecureStore.getItemAsync(key, options);
      if (raw === null) return null;

      const value = JSON.parse(raw);

      if (
        !value ||
        value.version !== 1 ||
        value.key !== key ||
        typeof value.content !== 'string' ||
        typeof value.individual !== 'boolean'
      ) {
        throw new Error('Rascunho inválido.');
      }

      return { content: value.content, individual: value.individual };
    });
  },

  async write(accountId: string, draft: ThoughtDraft): Promise<void> {
    const key = keyFor(accountId);
    const raw = JSON.stringify({
      version: 1,
      key,
      content: draft.content,
      individual: draft.individual,
    });

    // Provisional Android budget. Never truncate or silently claim success.
    if (raw.length > 8192) throw new Error('Rascunho excede o limite local.');

    return enqueue(key, () => SecureStore.setItemAsync(key, raw, options));
  },

  async discard(accountId: string): Promise<void> {
    const key = keyFor(accountId);
    return enqueue(key, () => SecureStore.deleteItemAsync(key, options));
  },

  async saveConfirmed(accountId: string, save: () => Promise<unknown>): Promise<boolean> {
    const key = keyFor(accountId);

    // Start the authorised request immediately, not after a possible account switch.
    const request = save().then(
      () => ({ ok: true as const }),
      (error: unknown) => ({ ok: false as const, error }),
    );

    return enqueue(key, async () => {
      const result = await request;
      if (!result.ok) throw result.error;

      // A failed local cleanup must not retry an already confirmed server write.
      try {
        await SecureStore.deleteItemAsync(key, options);
        return true;
      } catch {
        return false;
      }
    });
  },
};

export type RecordDraftValues = {
  name: string;
  description: string;
  content: string;
};

export type RecordDraft = {
  baseVersion: string | null;
  values: RecordDraftValues;
};

function recordKey(accountId: string, slot: string) {
  const validSlot =
    /^(thoughts\.edit\.[0-9a-f-]{36}|projects\.folder\.(new|edit\.[0-9a-f-]{36})|projects\.(project|idea)\.(new|edit)\.[0-9a-f-]{36})$/i;
  const validV11Slot =
    /^(v11\.(thoughts|projects)\.(folder\.(new|edit\.[0-9a-f-]{36})|entry\.(new\.(root|[0-9a-f-]{36})|edit\.[0-9a-f-]{36})))$/i;
  if (!validSlot.test(slot) && !validV11Slot.test(slot)) {
    throw new Error('Identificador de rascunho inválido.');
  }

  // Keep the validated account and storage options from the creation flow.
  return keyFor(accountId).replace(/thoughts\.new$/, slot);
}

export const recordDraftStorage = {
  async read(accountId: string, slot: string): Promise<RecordDraft | null> {
    const key = recordKey(accountId, slot);

    return enqueue(key, async () => {
      const raw = await SecureStore.getItemAsync(key, options);
      if (raw === null) return null;

      const value = JSON.parse(raw);
      const fields = value?.values;

      if (
        value?.version !== 1 ||
        value.key !== key ||
        !(value.baseVersion === null || typeof value.baseVersion === 'string') ||
        typeof fields?.name !== 'string' ||
        typeof fields.description !== 'string' ||
        typeof fields.content !== 'string'
      ) {
        throw new Error('Rascunho inválido.');
      }

      return {
        baseVersion: value.baseVersion,
        values: {
          name: fields.name,
          description: fields.description,
          content: fields.content,
        },
      };
    });
  },

  async write(accountId: string, slot: string, draft: RecordDraft): Promise<void> {
    const key = recordKey(accountId, slot);
    const raw = JSON.stringify({
      version: 1,
      key,
      baseVersion: draft.baseVersion,
      values: {
        name: draft.values.name,
        description: draft.values.description,
        content: draft.values.content,
      },
    });

    if (raw.length > 8192) throw new Error('Rascunho excede o limite local.');

    return enqueue(key, () => SecureStore.setItemAsync(key, raw, options));
  },

  async discard(accountId: string, slot: string): Promise<void> {
    const key = recordKey(accountId, slot);
    return enqueue(key, () => SecureStore.deleteItemAsync(key, options));
  },

  async saveConfirmed(
    accountId: string,
    slot: string,
    save: () => Promise<unknown>,
  ): Promise<boolean> {
    const key = recordKey(accountId, slot);
    const request = save().then(
      () => ({ ok: true as const }),
      (error: unknown) => ({ ok: false as const, error }),
    );

    return enqueue(key, async () => {
      const result = await request;
      if (!result.ok) throw result.error;

      try {
        await SecureStore.deleteItemAsync(key, options);
        return true;
      } catch {
        return false;
      }
    });
  },
};
