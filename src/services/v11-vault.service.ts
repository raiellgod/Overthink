import { supabase } from '@/lib/supabase';
import { PrivacyError } from '@/services/privacy.service';

export type VaultArea = 'thoughts' | 'projects';
export type VaultTransfer = 'copy' | 'move';

export type VaultFolder = {
  id: string;
  name: string;
  updated_at: string;
};

export type VaultEntry = {
  id: string;
  folder_id: string | null;
  preview: string | null;
  favorite: boolean;
  created_at: string;
  preview_hidden: boolean;
  individual: boolean;
  updated_at: string;
};

export type OpenEntry = Omit<VaultEntry, 'preview' | 'favorite' | 'created_at'> & {
  content: string;
};
export type VaultListing = { folders: VaultFolder[]; entries: VaultEntry[] };
export type EntryPinChange =
  { action: 'set_pin'; newPin: string } | { action: 'remove_pin' | 'delete' };

type Params = {
  p_id?: string;
  p_folder?: string | null;
  p_text?: string;
  p_expected?: string;
  p_pin?: string;
  p_hidden?: boolean;
};

type Action =
  | 'list'
  | 'close_item'
  | 'show_folder'
  | 'open_entry'
  | 'create_folder'
  | 'rename_folder'
  | 'delete_folder'
  | 'create_entry'
  | 'update_entry'
  | 'move_entry'
  | 'delete_entry';

const messages: Record<string, string> = {
  INVALID_PIN: 'PIN incorreto.',
  PIN_BLOCKED: 'Muitas tentativas. Aguarde antes de tentar novamente.',
  INVALID_PIN_FORMAT: 'Informe um PIN de seis dígitos.',
  INDIVIDUAL_PIN_REQUIRED: 'Desbloqueie o registro com o PIN individual.',
  VERSION_CONFLICT: 'O registro mudou. Volte e abra novamente para comparar seu rascunho.',
  V11_NOT_ACTIVE: 'O novo cofre ainda não foi ativado neste ambiente.',
  INVALID_NAME: 'Informe um nome de até 255 caracteres.',
  EMPTY_CONTENT: 'Informe um texto.',
  NOT_FOUND: 'Registro indisponível.',
  FAVORITE_CONFLICT: 'O favorito mudou em outra sessão. Confira a lista atualizada.',
  ENTRY_NOT_OPEN: 'Abra novamente o texto antes de transferir.',
  DRAFT_PENDING: 'Há um rascunho local. Salve ou descarte-o antes de transferir.',
  DRAFT_UNAVAILABLE: 'Não foi possível verificar o rascunho local. Transferência cancelada.',
  NO_INDIVIDUAL_PIN: 'Este texto não possui mais PIN individual.',
};

export class VaultError extends PrivacyError {
  constructor(public readonly code: string) {
    super(
      messages[code] ??
        'Não foi possível concluir a operação. Desbloqueie novamente se necessário.',
    );
  }
}

export const v11VaultEnabled = process.env.EXPO_PUBLIC_V11_VAULT_ENABLED === 'true';

// Serialize RPCs across tabs, including late unlock and close requests.
let tail: Promise<unknown> = Promise.resolve();
let activeSession: VaultSession | null = null;
let unlockGeneration = 0;

// Monotonic elapsed time: changing the phone's date cannot extend authorization.
const now = () => performance.now();
const IDLE_MS = 14 * 60_000;
const HARD_MS = (7 * 60 + 59) * 60_000;
const ACTIVITY_INTERVAL_MS = 30_000;

// Called synchronously at the parent security boundary, not just on React unmount.
export function invalidateVaultSessions() {
  unlockGeneration += 1;
  activeSession?.close();
  activeSession = null;
}
function enqueue<T>(operation: () => Promise<T>): Promise<T> {
  const result = tail.then(operation, operation);
  tail = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

async function call(name: string, args: Record<string, unknown>) {
  const { data, error } = await supabase.rpc(name, args);
  if (error || !data || typeof data !== 'object' || Array.isArray(data)) {
    throw new VaultError('NETWORK');
  }
  const result = data as Record<string, unknown>;
  if (result.ok !== true) throw new VaultError(String(result.code ?? 'UNKNOWN'));
  return result;
}

const isString = (value: unknown): value is string => typeof value === 'string';
function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new VaultError('RESPONSE');
  return value as Record<string, unknown>;
}
function folder(value: unknown): VaultFolder {
  const r = record(value);
  if (!isString(r.id) || !isString(r.name) || !isString(r.updated_at))
    throw new VaultError('RESPONSE');
  return { id: r.id, name: r.name, updated_at: r.updated_at };
}
function entryBase(r: Record<string, unknown>) {
  if (
    !isString(r.id) ||
    !isString(r.updated_at) ||
    !(r.folder_id === null || isString(r.folder_id)) ||
    typeof r.preview_hidden !== 'boolean' ||
    typeof r.individual !== 'boolean'
  )
    throw new VaultError('RESPONSE');
  return {
    id: r.id,
    folder_id: r.folder_id,
    updated_at: r.updated_at,
    preview_hidden: r.preview_hidden,
    individual: r.individual,
  };
}
function entry(value: unknown): VaultEntry {
  const r = record(value);
  const base = entryBase(r);
  if (
    !(r.preview === null || isString(r.preview)) ||
    !Number.isFinite(Date.parse(base.updated_at)) ||
    typeof r.favorite !== 'boolean' ||
    !isString(r.created_at) ||
    !Number.isFinite(Date.parse(r.created_at))
  )
    throw new VaultError('RESPONSE');
  if (!base.preview_hidden && typeof r.preview === 'string') {
    const length = Array.from(r.preview).length;
    if (length > 21 || (length === 21 && !r.preview.endsWith('…')))
      throw new VaultError('RESPONSE');
  }
  return {
    ...base,
    preview: base.preview_hidden ? null : r.preview,
    favorite: r.favorite,
    created_at: r.created_at,
  };
}
function openEntry(value: unknown): OpenEntry {
  const r = record(value);
  const base = entryBase(r);
  if (!isString(r.content)) throw new VaultError('RESPONSE');
  return { ...base, content: r.content };
}

export class VaultSession {
  private closed = false;
  private idleUntil: number;
  private readonly hardUntil: number;
  private lastActivity: number;
  private activityPending = false;

  constructor(
    private readonly area: VaultArea,
    private token: string,
    start: number,
  ) {
    this.idleUntil = start + IDLE_MS;
    this.hardUntil = start + HARD_MS;
    this.lastActivity = start;
  }

  valid() {
    return !this.closed && now() < this.idleUntil && now() < this.hardUntil;
  }

  private raw(action: Action | 'activity' | 'close', params: Params = {}) {
    return call('v11_vault', {
      p_area: this.area,
      p_token: this.token,
      p_action: action,
      ...params,
    });
  }

  request(action: Action, params: Params = {}) {
    return enqueue(async () => {
      if (!this.valid()) throw new VaultError('VAULT_LOCKED');
      const result = await this.raw(action, params);
      if (['list', 'show_folder', 'open_entry'].includes(action) && !this.valid()) {
        throw new VaultError('VAULT_LOCKED');
      }
      return result;
    });
  }

  async list(): Promise<VaultListing> {
    const r = await this.request('list');
    if (!Array.isArray(r.folders) || !Array.isArray(r.entries)) throw new VaultError('RESPONSE');
    return { folders: r.folders.map(folder), entries: r.entries.map(entry) };
  }

  async open(id: string, pin?: string) {
    return openEntry(await this.request('open_entry', { p_id: id, p_pin: pin }));
  }

  async showFolder(id: string) {
    return folder(await this.request('show_folder', { p_id: id }));
  }

  transferEntry(item: Pick<OpenEntry, 'id' | 'updated_at'>, action: VaultTransfer): Promise<void> {
    return enqueue(async () => {
      if (!this.valid()) throw new VaultError('VAULT_LOCKED');
      const result = await call('v11_transfer_entry', {
        p_area: this.area,
        p_token: this.token,
        p_id: item.id,
        p_expected: item.updated_at,
        p_action: action,
      });
      if (result.code !== (action === 'copy' ? 'ENTRY_COPIED' : 'ENTRY_MOVED'))
        throw new VaultError('RESPONSE');
      // A confirmed mutation remains confirmed if the local session locks in flight.
    });
  }

  setFavorite(item: Pick<VaultEntry, 'id' | 'favorite'>, favorite: boolean): Promise<void> {
    return enqueue(async () => {
      if (!this.valid()) throw new VaultError('VAULT_LOCKED');
      const result = await call('v11_set_favorite', {
        p_area: this.area,
        p_token: this.token,
        p_id: item.id,
        p_expected_favorite: item.favorite,
        p_favorite: favorite,
      });
      if (result.code !== 'FAVORITE_SET' || result.favorite !== favorite)
        throw new VaultError('RESPONSE');
      if (!this.valid()) throw new VaultError('VAULT_LOCKED');
    });
  }

  manageEntryPin(
    item: Pick<VaultEntry, 'id' | 'updated_at'>,
    universalPin: string,
    change: EntryPinChange,
  ): Promise<void> {
    return enqueue(async () => {
      if (!this.valid()) throw new VaultError('VAULT_LOCKED');
      const result = await call('v11_manage_entry_pin', {
        p_area: this.area,
        p_token: this.token,
        p_id: item.id,
        p_action: change.action,
        p_expected: item.updated_at,
        p_universal_pin: universalPin,
        p_new_pin: change.action === 'set_pin' ? change.newPin : null,
      });
      const expectedCode =
        change.action === 'set_pin'
          ? 'PIN_SET'
          : change.action === 'remove_pin'
            ? 'PIN_REMOVED'
            : 'ENTRY_DELETED';
      if (
        result.code !== expectedCode ||
        (change.action !== 'delete' && !isString(result.updated_at))
      ) {
        throw new VaultError('RESPONSE');
      }
      if (!this.valid()) throw new VaultError('VAULT_LOCKED');
    });
  }

  // Call only on actual foreground input, throttled. No background heartbeat.
  async activity() {
    if (!this.valid()) throw new VaultError('VAULT_LOCKED');
    const eventAt = now();
    if (this.activityPending || eventAt - this.lastActivity < ACTIVITY_INTERVAL_MS) return;
    this.activityPending = true;
    try {
      await enqueue(async () => {
        if (!this.valid()) throw new VaultError('VAULT_LOCKED');
        // Queued input is not a heartbeat. Never renew from an old event.
        if (now() - eventAt > ACTIVITY_INTERVAL_MS) return;
        const response = await this.raw('activity');
        if (response.code !== 'ACTIVITY_RECORDED') throw new VaultError('RESPONSE');
        if (!this.valid()) {
          this.close();
          throw new VaultError('VAULT_LOCKED');
        }
        this.lastActivity = eventAt;
        this.idleUntil = Math.min(this.hardUntil, eventAt + IDLE_MS);
      });
    } finally {
      this.activityPending = false;
    }
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    if (activeSession === this) activeSession = null;
    const token = this.token;
    this.token = '';
    // Closing is best effort; local access is already invalidated synchronously.
    void enqueue(() =>
      call('v11_vault', {
        p_area: this.area,
        p_token: token,
        p_action: 'close',
      }),
    ).catch(() => undefined);
  }
}

export function unlockVault(area: VaultArea, pin: string, current: () => boolean) {
  if (!current()) return Promise.reject(new VaultError('VAULT_LOCKED'));
  // One locally valid authorization across areas, including overlapping unlocks.
  invalidateVaultSessions();
  const generation = unlockGeneration;
  const isCurrent = () => generation === unlockGeneration && current();
  return enqueue(async () => {
    if (!isCurrent()) throw new VaultError('VAULT_LOCKED');
    const start = now();
    const r = await call('v11_unlock', { p_area: area, p_pin: pin });
    if (typeof r.token !== 'string' || !/^[a-f0-9]{64}$/.test(r.token))
      throw new VaultError('RESPONSE');
    const session = new VaultSession(area, r.token, start);
    if (!isCurrent() || !session.valid()) {
      session.close();
      throw new VaultError('VAULT_LOCKED');
    }
    activeSession = session;
    return session;
  });
}
