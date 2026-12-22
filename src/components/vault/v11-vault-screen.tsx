import { router, useFocusEffect } from 'expo-router';
import {
  ArrowLeft,
  FileText,
  Folder,
  FolderPlus,
  LockKeyhole,
  Plus,
  Star,
  ArrowDownUp,
  Search,
  X,
} from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  BackHandler,
  FlatList,
  Keyboard,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';

import { AuthButton, AuthInput, AuthMessage, AuthScreen } from '@/components/auth/auth-ui';
import { RecordDraftGate } from '@/components/drafts/record-draft-gate';
import { ActivityTextInput } from '@/components/ui/activity-text-input';
import { PinPrompt } from '@/components/ui/protected-ui';
import {
  visibleVaultEntries,
  normalizeVaultQuery,
  vaultSortOptions,
  type VaultSort,
} from '@/components/vault/v11-entry-order';
import { V11PinManagement } from '@/components/vault/v11-pin-management';
import { colors } from '@/constants/colors';
import { theme } from '@/constants/theme';
import { VaultActivityContext, useVaultActivity } from '@/contexts/vault-activity';
import { recordDraftStorage, type RecordDraftValues } from '@/services/draft-storage.service';
import {
  unlockVault,
  VaultError,
  type VaultArea,
  type VaultEntry,
  type VaultFolder,
  type VaultListing,
  type OpenEntry,
  type EntryPinChange,
  type VaultSession,
  type VaultTransfer,
} from '@/services/v11-vault.service';

type PinTarget = Pick<VaultEntry, 'id' | 'updated_at' | 'individual'>;

type Screen =
  | { kind: 'locked' }
  | { kind: 'list' }
  | { kind: 'pin'; item: VaultEntry }
  | { kind: 'read'; item: OpenEntry }
  | { kind: 'manage-pin'; item: PinTarget }
  | { kind: 'entry-form'; item?: OpenEntry; folder: string | null }
  | { kind: 'folder-form'; item?: VaultFolder }
  | { kind: 'folder-delete'; item: VaultFolder }
  | { kind: 'entry-delete'; item: OpenEntry }
  | { kind: 'move'; item: OpenEntry }
  | { kind: 'transfer'; item: Pick<OpenEntry, 'id' | 'updated_at'>; action?: VaultTransfer };

const empty: VaultListing = { folders: [], entries: [] };
const emptyValues: RecordDraftValues = {
  name: '',
  description: '',
  content: '',
};

function errorMessage(error: unknown) {
  return error instanceof VaultError ? error.message : 'Não foi possível concluir a operação.';
}
function mustLock(error: unknown) {
  return (
    error instanceof VaultError &&
    ['VAULT_LOCKED', 'AUTH_REQUIRED', 'NETWORK', 'RESPONSE'].includes(error.code)
  );
}

type EditorProps = {
  kind: 'folder' | 'entry';
  edit: boolean;
  noun: string;
  initial: RecordDraftValues;
  status: string;
  error: string;
  busy: boolean;
  onChange: (values: RecordDraftValues) => void;
  onDiscard: () => void;
  onSave: (values: RecordDraftValues, pin: string | null) => void;
  onCancel: () => void;
};

function VaultEditor({
  kind,
  edit,
  noun,
  initial,
  status,
  error,
  busy,
  onChange,
  onDiscard,
  onSave,
  onCancel,
}: EditorProps) {
  const [values, setValues] = useState(initial);
  const [pin, setPin] = useState('');
  const [confirm, setConfirm] = useState('');
  const [discarding, setDiscarding] = useState(false);
  const individual = values.name === 'individual';
  const hidden = values.description === 'hidden';

  function change(next: RecordDraftValues) {
    setValues(next);
    onChange(next);
  }

  const valid =
    kind === 'folder'
      ? values.name.trim().length > 0 && values.name.length <= 255
      : values.content.trim().length > 0 &&
        (edit || !individual || (/^\d{6}$/.test(pin) && pin === confirm));

  return (
    <AuthScreen>
      <Text accessibilityRole="header" style={styles.heading}>
        {kind === 'folder'
          ? edit
            ? 'Renomear pasta'
            : 'Nova pasta'
          : edit
            ? 'Editar ' + noun
            : 'Novo ' + noun}
      </Text>
      {kind === 'folder' ? (
        <AuthInput
          label="Nome da pasta"
          value={values.name}
          maxLength={255}
          editable={!busy}
          onChangeText={(name) => change({ ...values, name })}
        />
      ) : (
        <>
          <ActivityTextInput
            accessibilityLabel="Conteúdo"
            multiline
            style={styles.input}
            placeholder="Escreva aqui..."
            placeholderTextColor={colors.muted}
            value={values.content}
            editable={!busy}
            autoCorrect={false}
            autoComplete="off"
            onChangeText={(content) => change({ ...values, content })}
          />
          {!edit && (
            <>
              <View style={styles.toggle}>
                <Text style={styles.label}>PIN individual</Text>
                <Switch
                  accessibilityLabel="Usar PIN individual"
                  value={individual}
                  disabled={busy}
                  onValueChange={(enabled) => {
                    setPin('');
                    setConfirm('');
                    change({
                      ...values,
                      name: enabled ? 'individual' : '',
                      description: enabled ? 'hidden' : values.description,
                    });
                  }}
                />
              </View>
              {individual && (
                <>
                  <AuthInput
                    label="Novo PIN individual"
                    value={pin}
                    secureTextEntry
                    keyboardType="number-pad"
                    maxLength={6}
                    autoComplete="off"
                    contextMenuHidden
                    importantForAutofill="no"
                    editable={!busy}
                    onChangeText={(v) => setPin(v.replace(/\D/g, '').slice(0, 6))}
                  />
                  <AuthInput
                    label="Confirmar PIN individual"
                    value={confirm}
                    secureTextEntry
                    keyboardType="number-pad"
                    maxLength={6}
                    autoComplete="off"
                    contextMenuHidden
                    importantForAutofill="no"
                    editable={!busy}
                    onChangeText={(v) => setConfirm(v.replace(/\D/g, '').slice(0, 6))}
                  />
                  {confirm.length === 6 && pin !== confirm && (
                    <AuthMessage error message="Os PINs não coincidem." />
                  )}
                </>
              )}
            </>
          )}
          <View style={styles.toggle}>
            <Text style={styles.label}>Ocultar prévia</Text>
            <Switch
              accessibilityLabel="Ocultar prévia deste texto"
              value={hidden}
              disabled={busy}
              onValueChange={(enabled) =>
                change({ ...values, description: enabled ? 'hidden' : '' })
              }
            />
          </View>
          {!hidden && (
            <Text style={styles.muted}>
              O início do texto ficará visível após desbloquear a aba.
            </Text>
          )}
        </>
      )}
      <AuthMessage message={status} />
      <AuthMessage error message={error} />
      <AuthButton
        label="Salvar"
        loading={busy}
        disabled={!valid}
        onPress={() => onSave(values, kind === 'entry' && !edit && individual ? pin : null)}
      />
      <AuthButton label="Voltar" secondary disabled={busy} onPress={onCancel} />
      {discarding ? (
        <AuthButton
          label="Confirmar descarte do rascunho"
          secondary
          disabled={busy}
          onPress={onDiscard}
        />
      ) : (
        <AuthButton
          label="Descartar rascunho"
          secondary
          disabled={busy}
          onPress={() => setDiscarding(true)}
        />
      )}
    </AuthScreen>
  );
}

export function V11VaultScreen({ accountId, area }: { accountId: string; area: VaultArea }) {
  const parentActivity = useVaultActivity();
  const noun = area === 'thoughts' ? 'pensamento' : 'texto de projeto';
  const title = area === 'thoughts' ? 'Pensamentos' : 'Projetos';
  const [screen, setScreen] = useState<Screen>({ kind: 'locked' });
  const [listing, setListing] = useState<VaultListing>(empty);
  const [selected, setSelected] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [sort, setSort] = useState<VaultSort>('updated_desc');
  const [showSort, setShowSort] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const alive = useRef(false);
  const sessionRef = useRef<VaultSession | null>(null);
  const working = useRef(false);
  const generation = useRef(0);

  const lock = useCallback((message = '') => {
    generation.current += 1;
    const old = sessionRef.current;
    sessionRef.current = null;
    old?.close();
    Keyboard.dismiss();
    setSearchQuery('');
    working.current = false;
    if (alive.current) {
      setScreen({ kind: 'locked' });
      setListing(empty);
      setSelected(null);
      setFavoritesOnly(false);
      setSort('updated_desc');
      setShowSort(false);
      setError(message);
      setNotice('');
      setBusy(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      alive.current = true;
      // Also clear any prior render state if this screen is retained by navigation.
      lock();
      const sub = AppState.addEventListener('change', (state) => {
        if (state !== 'active') lock();
      });
      const interval = setInterval(() => {
        const session = sessionRef.current;
        if (session && !session.valid()) lock('A sessão expirou. Desbloqueie novamente.');
      }, 1000);
      return () => {
        // Blur invalidates the session even before an unmount is committed.
        alive.current = false;
        lock();
        sub.remove();
        clearInterval(interval);
      };
    }, [lock]),
  );

  function current(session: VaultSession) {
    return alive.current && sessionRef.current === session && AppState.currentState === 'active';
  }

  const activity = useCallback(() => {
    parentActivity();
    const session = sessionRef.current;
    if (!session || !alive.current || AppState.currentState !== 'active') return;
    void session.activity().catch(() => {
      if (sessionRef.current === session && alive.current)
        lock('Sessão encerrada. Desbloqueie novamente.');
    });
  }, [parentActivity, lock]);

  async function unlock(pin: string) {
    const revision = generation.current;
    const stillCurrent = () =>
      alive.current && generation.current === revision && AppState.currentState === 'active';
    const session = await unlockVault(area, pin, stillCurrent);
    if (!stillCurrent()) {
      session.close();
      throw new VaultError('VAULT_LOCKED');
    }
    sessionRef.current = session;
    try {
      const data = await session.list();
      if (!current(session)) throw new VaultError('VAULT_LOCKED');
      return data;
    } catch (e) {
      session.close();
      if (sessionRef.current === session) sessionRef.current = null;
      throw e;
    }
  }

  async function run<T>(
    operation: (session: VaultSession) => Promise<T>,
    success: (result: T) => void,
  ) {
    const session = sessionRef.current;
    if (!session || !session.valid()) {
      lock('Sessão encerrada. Desbloqueie novamente.');
      return;
    }
    if (!alive.current || working.current || AppState.currentState !== 'active') return;
    working.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await operation(session);
      if (current(session) && session.valid()) success(result);
    } catch (e) {
      if (!current(session)) return;
      if (mustLock(e)) lock('Sessão encerrada. Seus rascunhos locais não foram descartados.');
      else setError(errorMessage(e));
    } finally {
      if (current(session)) {
        working.current = false;
        setBusy(false);
      }
    }
  }

  function refresh(message = '') {
    void run(
      (s) => s.list(),
      (data) => {
        setListing(data);
        setScreen({ kind: 'list' });
        setError(message);
      },
    );
  }

  function back() {
    if (busy) return;
    if (screen.kind === 'list') {
      if (selected !== null) {
        Keyboard.dismiss();
        setSearchQuery('');
        setSelected(null);
      } else lock();
    } else if (screen.kind === 'locked') {
      router.replace('/home');
    } else {
      refresh();
    }
  }

  useEffect(() => {
    // Android hardware back follows the same safe path as the visible controls.
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (busy) return true;
      if (screen.kind === 'locked') return false;
      if (screen.kind === 'list' && selected === null) {
        lock();
        return true;
      }
      if (screen.kind === 'list') {
        Keyboard.dismiss();
        setSearchQuery('');
        setSelected(null);
        return true;
      }
      // Do not keep a full record visible after leaving the editor.
      lock();
      return true;
    });
    return () => sub.remove();
  }, [busy, screen.kind, selected, lock]);

  function save(slot: string, operation: (session: VaultSession) => Promise<unknown>) {
    void run(
      async (session) => {
        const cleaned = await recordDraftStorage.saveConfirmed(accountId, slot, () =>
          operation(session),
        );
        try {
          const listing = await session.list();
          return { listing, cleaned };
        } catch {
          // The write was confirmed even if refresh fails. Don't encourage a duplicate submission.
          return { listing: null, cleaned };
        }
      },
      (result) => {
        if (!result.listing) {
          lock('Registro salvo. Desbloqueie para atualizar a lista.');
          return;
        }
        setListing(result.listing);
        setScreen({ kind: 'list' });
        if (!result.cleaned)
          setError('Registro salvo, mas o rascunho local não pôde ser removido.');
      },
    );
  }

  function startPinManagement(item: PinTarget) {
    if (working.current || busy || AppState.currentState !== 'active') return;
    // Never carry the opened content into the protection screen.
    setScreen({
      kind: 'manage-pin',
      item: {
        id: item.id,
        updated_at: item.updated_at,
        individual: item.individual,
      },
    });
    void run(
      async (s) => {
        try {
          await s.request('close_item');
        } catch (e) {
          if (current(s)) lock('Não foi possível encerrar a autorização anterior.');
          throw e;
        }
      },
      () => undefined,
    );
  }

  function managePin(item: PinTarget, pin: string, change: EntryPinChange) {
    const slot = 'v11.' + area + '.entry.edit.' + item.id;
    return run(
      async (s) => {
        let cleaned = true;
        try {
          if (change.action === 'delete') {
            // Deletion of the local draft was explicitly confirmed by the user.
            cleaned = await recordDraftStorage.saveConfirmed(accountId, slot, () =>
              s.manageEntryPin(item, pin, change),
            );
          } else {
            await s.manageEntryPin(item, pin, change);
          }
        } catch (e) {
          if (
            e instanceof VaultError &&
            ['VERSION_CONFLICT', 'NOT_FOUND', 'NO_INDIVIDUAL_PIN'].includes(e.code)
          ) {
            // Never retry a mutation with a stale version; return to fresh metadata.
            return {
              data: await s.list(),
              message: 'O registro mudou. Confira a lista antes de tentar novamente.',
              conflict: true,
            };
          }
          if (mustLock(e)) {
            if (current(s))
              lock('Sessão encerrada. Confira o estado do texto antes de repetir a operação.');
            return null;
          }
          throw e;
        }
        const message =
          change.action === 'delete'
            ? cleaned
              ? 'Texto excluído.'
              : 'Texto excluído. Não foi possível limpar o rascunho local.'
            : change.action === 'remove_pin'
              ? 'O texto agora usa o PIN universal.'
              : 'PIN individual definido. Use o novo PIN para abrir o texto.';
        try {
          return { data: await s.list(), message, conflict: false };
        } catch {
          // A confirmed mutation must not be submitted again just because refresh failed.
          if (current(s)) lock(message + ' Desbloqueie para atualizar a lista.');
          return null;
        }
      },
      (result) => {
        if (!result) return;
        setListing(result.data);
        setScreen({ kind: 'list' });
        if (result.conflict) setError(result.message);
        else setNotice(result.message);
      },
    );
  }

  let body;
  if (screen.kind === 'locked') {
    body = (
      <View style={styles.flex}>
        {!!error && (
          <View style={styles.pad}>
            <AuthMessage error message={error} />
          </View>
        )}
        <PinPrompt
          title={'Desbloquear ' + title}
          description="Informe seu PIN universal. A outra aba será bloqueada."
          onVerify={unlock}
          onSuccess={(data) => {
            const session = sessionRef.current;
            if (session && current(session) && session.valid()) {
              setListing(data);
              setScreen({ kind: 'list' });
              setError('');
            }
          }}
          onCancel={() => router.replace('/home')}
        />
      </View>
    );
  } else if (screen.kind === 'pin') {
    const id = screen.item.id;
    body = (
      <PinPrompt
        title="Desbloquear texto"
        description="Informe o PIN individual deste registro."
        onVerify={async (pin) => {
          const session = sessionRef.current;
          if (!session) throw new VaultError('VAULT_LOCKED');
          try {
            return await session.open(id, pin);
          } catch (e) {
            if (mustLock(e)) lock('Sessão encerrada.');
            throw e;
          }
        }}
        onSuccess={(item) => {
          const session = sessionRef.current;
          if (session && current(session) && session.valid()) setScreen({ kind: 'read', item });
        }}
        onCancel={() => refresh()}
        alternative={{
          label: 'Esqueci meu PIN individual',
          onPress: () => startPinManagement(screen.item),
        }}
      />
    );
  } else if (screen.kind === 'manage-pin') {
    const item = screen.item;
    body = (
      <V11PinManagement
        key={item.id}
        individual={item.individual}
        busy={busy}
        error={error}
        onClearError={() => setError('')}
        onCancel={() => refresh()}
        onConfirm={(pin, change) => managePin(item, pin, change)}
      />
    );
  } else if (screen.kind === 'entry-form' || screen.kind === 'folder-form') {
    const isFolder = screen.kind === 'folder-form';
    const item = screen.item;
    const destination = screen.kind === 'entry-form' ? screen.folder : null;
    const slot =
      'v11.' +
      area +
      '.' +
      (isFolder ? 'folder.' : 'entry.') +
      (item ? 'edit.' + item.id : isFolder ? 'new' : 'new.' + (destination ?? 'root'));
    const serverValues = item
      ? 'content' in item
        ? {
            name: item.individual ? 'individual' : '',
            description: item.preview_hidden ? 'hidden' : '',
            content: item.content,
          }
        : { ...emptyValues, name: item.name }
      : emptyValues;
    body = (
      <RecordDraftGate
        key={slot}
        accountId={accountId}
        slot={slot}
        baseVersion={item?.updated_at ?? null}
        serverValues={serverValues}
        onCancel={() => refresh()}
      >
        {(draft) => (
          <VaultEditor
            kind={isFolder ? 'folder' : 'entry'}
            edit={!!item}
            noun={noun}
            initial={draft.initialValues}
            status={draft.status}
            error={error || draft.error}
            busy={busy || draft.busy}
            onChange={draft.onChange}
            onDiscard={draft.onDiscard}
            onCancel={() => refresh()}
            onSave={(values, pin) =>
              save(slot, (s) => {
                if (isFolder)
                  return item
                    ? s.request('rename_folder', {
                        p_id: item.id,
                        p_text: values.name,
                        p_expected: item.updated_at,
                      })
                    : s.request('create_folder', { p_text: values.name });
                return item
                  ? s.request('update_entry', {
                      p_id: item.id,
                      p_text: values.content,
                      p_expected: item.updated_at,
                      p_hidden: values.description === 'hidden',
                    })
                  : s.request('create_entry', {
                      p_text: values.content,
                      p_folder: destination,
                      p_pin: pin ?? undefined,
                      p_hidden: values.description === 'hidden',
                    });
              })
            }
          />
        )}
      </RecordDraftGate>
    );
  } else if (screen.kind === 'read') {
    const item = screen.item;
    body = (
      <AuthScreen>
        <Text style={styles.heading}>{area === 'thoughts' ? 'Pensamento' : 'Ideia'}</Text>
        <Text selectable={false} style={styles.content}>
          {item.content}
        </Text>
        <AuthMessage error message={error} />
        <AuthButton
          label="Editar"
          disabled={busy}
          onPress={() => setScreen({ kind: 'entry-form', item, folder: item.folder_id })}
        />
        <AuthButton
          label="Mover para pasta"
          secondary
          disabled={busy}
          onPress={() => setScreen({ kind: 'move', item })}
        />
        <AuthButton
          label={area === 'thoughts' ? 'Transferir para Projetos' : 'Transferir para Pensamentos'}
          secondary
          disabled={busy}
          onPress={() =>
            setScreen({ kind: 'transfer', item: { id: item.id, updated_at: item.updated_at } })
          }
        />
        <AuthButton
          label="Gerenciar proteção"
          secondary
          disabled={busy}
          onPress={() => startPinManagement(item)}
        />
        <AuthButton
          label="Excluir texto"
          secondary
          disabled={busy}
          onPress={() => setScreen({ kind: 'entry-delete', item })}
        />
        <AuthButton label="Voltar" secondary disabled={busy} onPress={() => refresh()} />
      </AuthScreen>
    );
  } else if (screen.kind === 'transfer') {
    const { item, action } = screen;
    const destination = area === 'thoughts' ? 'Projetos' : 'Pensamentos';
    function transfer(mode: VaultTransfer) {
      void run(
        async (session) => {
          const slot = 'v11.' + area + '.entry.edit.' + item.id;
          let draft;
          try {
            draft = await recordDraftStorage.read(accountId, slot);
          } catch {
            throw new VaultError('DRAFT_UNAVAILABLE');
          }
          if (draft) throw new VaultError('DRAFT_PENDING');
          if (!current(session) || !session.valid()) throw new VaultError('VAULT_LOCKED');
          try {
            await session.transferEntry(item, mode);
          } catch (e) {
            if (mustLock(e)) {
              // A transport failure may hide a committed mutation: never retry automatically.
              if (current(session))
                lock('Resultado não confirmado. Confira as duas abas antes de repetir.');
              return null;
            }
            if (
              e instanceof VaultError &&
              [
                'VERSION_CONFLICT',
                'NOT_FOUND',
                'ENTRY_NOT_OPEN',
                'INDIVIDUAL_PIN_REQUIRED',
              ].includes(e.code)
            ) {
              return {
                listing: await session.list(),
                message: 'O texto mudou ou foi bloqueado. Abra novamente antes de transferir.',
                conflict: true,
              };
            }
            throw e;
          }
          const message =
            mode === 'copy'
              ? 'Texto copiado para ' + destination + '.'
              : 'Texto movido para ' + destination + '.';
          try {
            return { listing: await session.list(), message, conflict: false };
          } catch {
            if (current(session)) lock(message + ' Desbloqueie para atualizar a lista.');
            return null;
          }
        },
        (result) => {
          if (!result) return;
          setListing(result.listing);
          setScreen({ kind: 'list' });
          setSearchQuery('');
          if (result.conflict) setError(result.message);
          else setNotice(result.message + ' Abra a outra aba com seu PIN universal.');
        },
      );
    }
    body = (
      <AuthScreen>
        <Text style={styles.heading}>Transferir para {destination}</Text>
        <Text style={styles.muted}>
          O texto ficará avulso na outra aba, com os mesmos favoritos, PIN individual e configuração
          de prévia. Abra a outra aba com o PIN universal para acessá-lo.
        </Text>
        <AuthMessage error message={error} />
        {action ? (
          <>
            <Text style={styles.label}>
              {action === 'copy'
                ? 'A origem será mantida e uma nova cópia será criada.'
                : 'O texto sairá da área atual e será movido para a outra aba.'}
            </Text>
            <AuthButton
              label={action === 'copy' ? 'Confirmar cópia' : 'Confirmar movimentação'}
              loading={busy}
              onPress={() => transfer(action)}
            />
          </>
        ) : (
          <>
            <AuthButton
              label="Copiar texto"
              disabled={busy}
              onPress={() => setScreen({ kind: 'transfer', item, action: 'copy' })}
            />
            <AuthButton
              label="Mover texto"
              secondary
              disabled={busy}
              onPress={() => setScreen({ kind: 'transfer', item, action: 'move' })}
            />
          </>
        )}
        <AuthButton label="Cancelar" secondary disabled={busy} onPress={() => refresh()} />
      </AuthScreen>
    );
  } else if (
    screen.kind === 'entry-delete' ||
    screen.kind === 'folder-delete' ||
    screen.kind === 'move'
  ) {
    const item = screen.item;
    const move = screen.kind === 'move';
    const folderDelete = screen.kind === 'folder-delete';
    function mutate(destination: string | null = null) {
      void run(
        async (s) => {
          await s.request(move ? 'move_entry' : folderDelete ? 'delete_folder' : 'delete_entry', {
            p_id: item.id,
            p_expected: item.updated_at,
            ...(move ? { p_folder: destination } : {}),
          });
          try {
            return await s.list();
          } catch {
            return null;
          }
        },
        (data) => {
          if (!data) {
            lock('Operação confirmada. Desbloqueie para atualizar a lista.');
            return;
          }
          setListing(data);
          setScreen({ kind: 'list' });
          if (folderDelete) {
            setSearchQuery('');
            setSelected(null);
          }
        },
      );
    }
    body = (
      <AuthScreen>
        <Text style={styles.heading}>
          {move ? 'Mover texto' : folderDelete ? 'Excluir pasta?' : 'Excluir texto?'}
        </Text>
        {!move && (
          <Text style={styles.muted}>
            {folderDelete
              ? 'Os textos serão mantidos como avulsos. Apenas a pasta será excluída.'
              : 'Esta ação excluirá o texto do servidor.'}
          </Text>
        )}
        {move ? (
          <>
            <AuthButton label="Sem pasta" secondary disabled={busy} onPress={() => mutate(null)} />
            {listing.folders.map((f) => (
              <AuthButton
                key={f.id}
                label={f.name}
                secondary
                disabled={busy}
                onPress={() => mutate(f.id)}
              />
            ))}
          </>
        ) : (
          <AuthButton label="Confirmar exclusão" loading={busy} onPress={() => mutate()} />
        )}
        <AuthMessage error message={error} />
        <AuthButton label="Cancelar" secondary disabled={busy} onPress={() => refresh()} />
      </AuthScreen>
    );
  } else {
    const selectedFolder = listing.folders.find((f) => f.id === selected);
    const searching = normalizeVaultQuery(searchQuery).length > 0;
    const rows = visibleVaultEntries(listing.entries, selected, favoritesOnly, sort, searchQuery);
    function changeSearch(value: string) {
      const session = sessionRef.current;
      if (!session || !current(session) || !session.valid()) {
        lock('Sessão encerrada. Desbloqueie novamente.');
        return;
      }
      setSearchQuery(value);
    }
    function toggleFavorite(item: VaultEntry) {
      void run(
        async (session) => {
          let message = '';
          try {
            await session.setFavorite(item, !item.favorite);
          } catch (e) {
            if (!(e instanceof VaultError) || !['FAVORITE_CONFLICT', 'NOT_FOUND'].includes(e.code))
              throw e;
            message = e.message;
          }
          return { data: await session.list(), message };
        },
        ({ data, message }) => {
          setListing(data);
          setError(message);
        },
      );
    }
    function open(item: VaultEntry) {
      if (item.individual) setScreen({ kind: 'pin', item });
      else
        void run(
          (s) => s.open(item.id),
          (value) => setScreen({ kind: 'read', item: value }),
        );
    }
    body = (
      <FlatList
        style={styles.flex}
        contentContainerStyle={styles.list}
        data={rows}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        onScrollBeginDrag={activity}
        refreshing={busy}
        onRefresh={() => refresh()}
        ListHeaderComponent={
          <View style={styles.section}>
            <View style={styles.row}>
              {selected !== null && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Voltar às pastas"
                  style={styles.iconButton}
                  disabled={busy}
                  onPress={back}
                >
                  <ArrowLeft color={colors.accent} />
                </Pressable>
              )}
              <Text accessibilityRole="header" style={[styles.heading, styles.flex]}>
                {selectedFolder?.name ?? title}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Bloquear aba"
                style={styles.iconButton}
                onPress={() => lock()}
              >
                <LockKeyhole color={colors.accent} />
              </Pressable>
            </View>
            <AuthMessage error message={error} />
            <AuthMessage message={notice} />
            {selected === null ? (
              <>
                <View style={styles.row}>
                  <Text style={[styles.label, styles.flex]}>Pastas</Text>
                  <Pressable
                    style={styles.iconButton}
                    accessibilityRole="button"
                    accessibilityLabel="Criar pasta"
                    disabled={busy}
                    onPress={() => setScreen({ kind: 'folder-form' })}
                  >
                    <FolderPlus color={colors.accent} />
                  </Pressable>
                </View>
                {listing.folders.length === 0 && (
                  <Text style={styles.muted}>Nenhuma pasta ainda.</Text>
                )}
                <View style={styles.grid}>
                  {listing.folders.map((f) => (
                    <Pressable
                      key={f.id}
                      style={styles.folder}
                      accessibilityRole="button"
                      accessibilityLabel={'Abrir pasta ' + f.name}
                      disabled={busy}
                      onPress={() => {
                        Keyboard.dismiss();
                        setSearchQuery('');
                        setSelected(f.id);
                      }}
                    >
                      <Folder color={colors.accent} size={26} />
                      <Text style={styles.label}>{f.name}</Text>
                    </Pressable>
                  ))}
                </View>
              </>
            ) : (
              selectedFolder && (
                <>
                  <AuthButton
                    label="Ver nome / renomear"
                    secondary
                    disabled={busy}
                    onPress={() =>
                      void run(
                        (s) => s.showFolder(selectedFolder.id),
                        (item) => setScreen({ kind: 'folder-form', item }),
                      )
                    }
                  />
                  <AuthButton
                    label="Excluir pasta"
                    secondary
                    disabled={busy}
                    onPress={() => setScreen({ kind: 'folder-delete', item: selectedFolder })}
                  />
                </>
              )
            )}
            <View style={styles.row}>
              <Text style={[styles.label, styles.flex]}>
                {selected === null ? 'Textos avulsos' : 'Textos da pasta'}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={'Criar ' + noun}
                style={styles.addButton}
                disabled={busy}
                onPress={() => setScreen({ kind: 'entry-form', folder: selected })}
              >
                <Plus color={colors.background} />
              </Pressable>
            </View>
            <View style={styles.searchField}>
              <Search color={colors.muted} size={20} />
              <ActivityTextInput
                accessibilityLabel="Buscar nas prévias dos textos"
                placeholder="Buscar nas prévias..."
                placeholderTextColor={colors.muted}
                style={styles.searchInput}
                value={searchQuery}
                onChangeText={changeSearch}
                maxLength={100}
                editable={!busy}
                autoCorrect={false}
                autoCapitalize="none"
                autoComplete="off"
                importantForAutofill="no"
                spellCheck={false}
                contextMenuHidden
                returnKeyType="search"
                onSubmitEditing={() => Keyboard.dismiss()}
              />
              {searchQuery.length > 0 && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Limpar busca"
                  disabled={busy}
                  style={styles.iconButton}
                  onPress={() => changeSearch('')}
                >
                  <X color={colors.muted} size={20} />
                </Pressable>
              )}
            </View>
            <View style={styles.row}>
              <Pressable
                style={[styles.filterButton, favoritesOnly && styles.filterSelected]}
                accessibilityRole="button"
                accessibilityState={{ selected: favoritesOnly }}
                disabled={busy}
                onPress={() => setFavoritesOnly((value) => !value)}
              >
                <Star
                  size={16}
                  color={colors.accent}
                  fill={favoritesOnly ? colors.accent : 'none'}
                />
                <Text style={styles.label}>Favoritos</Text>
              </Pressable>
              <Pressable
                style={[styles.filterButton, styles.flex]}
                accessibilityRole="button"
                accessibilityLabel={
                  'Ordenar textos: ' +
                  vaultSortOptions.find((option) => option.value === sort)?.label
                }
                accessibilityState={{ expanded: showSort }}
                disabled={busy}
                onPress={() => setShowSort((value) => !value)}
              >
                <ArrowDownUp size={16} color={colors.accent} />
                <Text style={[styles.muted, styles.flex]}>
                  {vaultSortOptions.find((option) => option.value === sort)?.label}
                </Text>
              </Pressable>
            </View>
            {showSort && (
              <View style={styles.grid}>
                {vaultSortOptions.map((option) => (
                  <Pressable
                    key={option.value}
                    accessibilityRole="button"
                    accessibilityState={{ selected: sort === option.value }}
                    style={[styles.filterButton, sort === option.value && styles.filterSelected]}
                    disabled={busy}
                    onPress={() => {
                      setSort(option.value);
                      setShowSort(false);
                    }}
                  >
                    <Text style={styles.label}>{option.label}</Text>
                  </Pressable>
                ))}
              </View>
            )}
            {rows.length === 0 && (
              <Text style={styles.muted}>
                {searching
                  ? 'Nenhuma prévia corresponde à busca.'
                  : favoritesOnly
                    ? 'Nenhum favorito nesta listagem.'
                    : 'Nenhum texto aqui. Use o botão + para começar.'}
              </Text>
            )}
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.entry}>
            <Pressable
              style={styles.entryBody}
              accessibilityRole="button"
              disabled={busy}
              onPress={() => open(item)}
            >
              <FileText color={colors.accent} size={22} />
              <View style={styles.flex}>
                <Text numberOfLines={2} style={styles.label}>
                  {item.preview ?? 'Prévia oculta'}
                </Text>
                <Text style={styles.muted}>
                  {new Date(
                    sort.startsWith('created') ? item.created_at : item.updated_at,
                  ).toLocaleDateString('pt-BR')}{' '}
                  · {listing.folders.find((f) => f.id === item.folder_id)?.name ?? 'Avulso'}
                </Text>
              </View>
              {item.individual && <LockKeyhole color={colors.muted} size={18} />}
            </Pressable>
            <Pressable
              style={styles.iconButton}
              accessibilityRole="button"
              accessibilityLabel={
                item.favorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'
              }
              accessibilityState={{ selected: item.favorite }}
              disabled={busy}
              onPress={() => toggleFavorite(item)}
            >
              <Star
                color={item.favorite ? colors.accent : colors.muted}
                fill={item.favorite ? colors.accent : 'none'}
                size={22}
              />
            </Pressable>
          </View>
        )}
      />
    );
  }

  return (
    <VaultActivityContext.Provider value={activity}>
      <View style={styles.container} onTouchStart={activity} onTouchMove={activity}>
        {body}
      </View>
    </VaultActivityContext.Provider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  pad: { paddingHorizontal: theme.spacing.lg },
  list: {
    padding: theme.spacing.lg,
    paddingBottom: theme.spacing.xxl,
    gap: theme.spacing.sm,
  },
  section: { gap: theme.spacing.md, marginBottom: theme.spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
  folder: {
    flexBasis: '47%',
    flexGrow: 1,
    gap: theme.spacing.sm,
    padding: theme.spacing.md,
    minHeight: 88,
    backgroundColor: colors.surface,
    borderRadius: theme.radius.lg,
  },
  heading: {
    color: colors.text,
    fontFamily: theme.fonts.bold,
    fontSize: theme.typography.title,
  },
  label: {
    color: colors.text,
    fontFamily: theme.fonts.semibold,
    fontSize: theme.typography.label,
  },
  muted: {
    color: colors.muted,
    fontFamily: theme.fonts.regular,
    fontSize: 13,
    lineHeight: 20,
  },
  entry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    padding: theme.spacing.md,
    borderRadius: theme.radius.lg,
    backgroundColor: colors.surface,
    minHeight: 76,
  },
  entryBody: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    minHeight: theme.touchTarget,
  },
  searchField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.spacing.sm,
    minHeight: theme.touchTarget,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    minHeight: theme.touchTarget,
    color: colors.text,
    fontFamily: theme.fonts.regular,
    fontSize: 16,
    paddingVertical: theme.spacing.sm,
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    minHeight: theme.touchTarget,
    paddingHorizontal: theme.spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: colors.surface,
  },
  filterSelected: { borderColor: colors.accent },
  iconButton: {
    width: theme.touchTarget,
    height: theme.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderRadius: theme.radius.md,
  },
  addButton: {
    width: theme.touchTarget,
    height: theme.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
    borderRadius: theme.radius.md,
  },
  input: {
    minHeight: 180,
    textAlignVertical: 'top',
    backgroundColor: colors.surface,
    color: colors.text,
    fontFamily: theme.fonts.regular,
    fontSize: 16,
    padding: theme.spacing.md,
    borderRadius: theme.radius.lg,
  },
  content: {
    backgroundColor: colors.surface,
    color: colors.text,
    padding: theme.spacing.lg,
    borderRadius: theme.radius.lg,
    fontFamily: theme.fonts.regular,
    fontSize: 16,
    lineHeight: 26,
  },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
  },
});
