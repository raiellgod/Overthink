import { V11VaultScreen } from '@/components/vault/v11-vault-screen';
import { v11VaultEnabled } from '@/services/v11-vault.service';
import { useFocusEffect, useIsFocused } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';

import {
  AppState,
  BackHandler,
  Keyboard,
  Pressable,
  SectionList,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useVaultActivity } from '@/contexts/vault-activity';

import { AuthButton, AuthScreen } from '@/components/auth/auth-ui';

import { RecordDraftGate } from '@/components/drafts/record-draft-gate';

import { ChangeThoughtPinForm, ThoughtForm } from '@/components/thoughts/thought-form';

import { LockedCard, PinPrompt, StatePanel } from '@/components/ui/protected-ui';

import { ThoughtTransferForm } from '@/components/transfers/transfer-form';

import { colors } from '@/constants/colors';
import { theme } from '@/constants/theme';

import { useAuth } from '@/providers/auth-provider';
import {
  recordDraftStorage,
  thoughtDraftStorage,
  type ThoughtDraft,
} from '@/services/draft-storage.service';

import { PrivacyError, privacyService } from '@/services/privacy.service';

import { thoughtService, type Thought, type ThoughtSummary } from '@/services/thought.service';

type Operation =
  | { type: 'read' | 'edit' | 'delete'; id: string }
  | { type: 'update'; id: string; content: string; baseVersion: string }
  | { type: 'change-pin'; id: string; newPin: string | null };

type Screen =
  | { kind: 'transfer'; id: string }
  | { kind: 'list' }
  | { kind: 'create-pin' }
  | { kind: 'create'; draft: ThoughtDraft | null }
  | { kind: 'read'; item: Thought }
  | { kind: 'edit'; item: Thought }
  | { kind: 'pin'; operation: Operation }
  | { kind: 'change-pin'; item: ThoughtSummary }
  | { kind: 'delete'; id: string };

type ThoughtSection = {
  title: string;
  data: ThoughtSummary[];
};

type ListStatus = 'loading' | 'ready' | 'error';

const operationTitles: Record<Operation['type'], string> = {
  read: 'Desbloquear pensamento',
  edit: 'Autorizar edição',
  update: 'Confirmar edição',
  delete: 'Autorizar exclusão',
  'change-pin': 'Confirmar PIN atual',
};

function groupThoughts(items: ThoughtSummary[]): ThoughtSection[] {
  const groups = new Map<string, ThoughtSection>();

  const sorted = [...items].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));

  for (const item of sorted) {
    const date = new Date(item.created_at);

    const key = [date.getFullYear(), date.getMonth() + 1, date.getDate()].join('-');

    const title = date.toLocaleDateString('pt-BR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

    if (!groups.has(key)) {
      groups.set(key, {
        title,
        data: [],
      });
    }

    groups.get(key)?.data.push(item);
  }

  return Array.from(groups.values());
}

function formatTime(value: string) {
  return new Date(value).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

async function executeOperation(
  operation: Exclude<Operation, { type: 'update' }>,
  pin: string,
): Promise<Thought | null> {
  switch (operation.type) {
    case 'read':
    case 'edit':
      return thoughtService.read(operation.id, pin);

    case 'delete':
      await thoughtService.remove(operation.id, pin);
      return null;

    case 'change-pin':
      await thoughtService.changePin(operation.id, pin, operation.newPin);
      return null;
  }
}

function ThoughtsContent({ accountId }: { accountId: string }) {
  const registerActivity = useVaultActivity();
  const [screen, setScreen] = useState<Screen>({
    kind: 'list',
  });

  const [status, setStatus] = useState<ListStatus>('loading');
  const [items, setItems] = useState<ThoughtSummary[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [draftStatus, setDraftStatus] = useState('');
  const draftRevision = useRef(0);

  const active = useRef(false);
  const generation = useRef(0);
  const creating = useRef(false);

  const clear = useCallback(() => {
    generation.current += 1;
    creating.current = false;

    setScreen({ kind: 'list' });
    setItems([]);
    setStatus('loading');
    setBusy(false);
    setError('');

    Keyboard.dismiss();
  }, []);

  const refresh = useCallback(async () => {
    if (!active.current || AppState.currentState !== 'active') {
      return;
    }

    const current = ++generation.current;

    setScreen({ kind: 'list' });
    setStatus('loading');
    setItems([]);
    setError('');
    setBusy(false);

    creating.current = false;

    Keyboard.dismiss();

    const isCurrent = () =>
      active.current && generation.current === current && AppState.currentState === 'active';

    try {
      const result = await thoughtService.list();

      if (!isCurrent()) return;

      setItems(result);
      setStatus('ready');
    } catch {
      if (!isCurrent()) return;

      setStatus('error');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      active.current = true;

      void refresh();

      const subscription = AppState.addEventListener('change', (state) => {
        if (state !== 'active') {
          active.current = false;
          clear();
        }
      });

      return () => {
        active.current = false;

        subscription.remove();

        clear();
      };
    }, [clear, refresh]),
  );

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!active.current || screen.kind === 'list') {
        return false;
      }

      if (busy) return true;

      void refresh();

      return true;
    });

    return () => subscription.remove();
  }, [screen.kind, busy, refresh]);

  async function createThought(content: string, pin: string | null) {
    if (!active.current || creating.current || AppState.currentState !== 'active') {
      return;
    }

    const current = generation.current;

    const isCurrent = () =>
      active.current && generation.current === current && AppState.currentState === 'active';

    creating.current = true;
    setBusy(true);
    setError('');

    try {
      const request = thoughtDraftStorage.saveConfirmed(accountId, () =>
        thoughtService.create(content, pin),
      );

      Keyboard.dismiss();

      const cleaned = await request;

      if (!isCurrent()) return;

      void refresh();
      if (!cleaned) {
        setError(
          'Pensamento salvo, mas o rascunho não foi removido. Não salve a mesma cópia novamente.',
        );
      }
    } catch (err) {
      if (!isCurrent()) return;

      setError(err instanceof PrivacyError ? err.message : 'Não foi possível salvar o pensamento.');
    } finally {
      if (isCurrent()) {
        creating.current = false;
        setBusy(false);
      }
    }
  }

  function requestPin(operation: Operation) {
    if (!active.current || AppState.currentState !== 'active') {
      return;
    }

    Keyboard.dismiss();

    setScreen({
      kind: 'pin',
      operation,
    });
  }

  function cancel() {
    void refresh();
  }

  function persistDraft(content: string, individual: boolean) {
    if (!active.current || creating.current || AppState.currentState !== 'active') return;

    const revision = ++draftRevision.current;
    const current = generation.current;
    const isCurrent = () =>
      active.current && current === generation.current && revision === draftRevision.current;

    setDraftStatus('Salvando rascunho…');
    void thoughtDraftStorage.write(accountId, { content, individual }).then(
      () => {
        if (isCurrent()) setDraftStatus('Rascunho salvo neste dispositivo.');
      },
      () => {
        if (isCurrent()) {
          setDraftStatus('Rascunho não salvo. Salve o pensamento antes de sair.');
        }
      },
    );
  }

  async function discardDraft() {
    if (!active.current || creating.current || AppState.currentState !== 'active') return;

    const current = generation.current;
    const isCurrent = () =>
      active.current && current === generation.current && AppState.currentState === 'active';

    creating.current = true;
    draftRevision.current += 1;
    setBusy(true);
    setError('');

    try {
      await thoughtDraftStorage.discard(accountId);
      if (isCurrent()) void refresh();
    } catch {
      if (isCurrent()) setError('Não foi possível descartar o rascunho.');
    } finally {
      if (isCurrent()) {
        creating.current = false;
        setBusy(false);
      }
    }
  }

  if (screen.kind === 'create-pin') {
    return (
      <PinPrompt
        title="Novo pensamento"
        description="Informe o PIN padrão para escrever ou retomar seu rascunho."
        onVerify={async (pin) => {
          await privacyService.verifyPin(pin);
          return thoughtDraftStorage.read(accountId);
        }}
        onSuccess={(draft) => {
          if (!active.current || AppState.currentState !== 'active') return;

          setDraftStatus(draft ? 'Rascunho recuperado. Confira antes de salvar.' : '');
          setScreen({ kind: 'create', draft });
        }}
        onCancel={cancel}
      />
    );
  }

  if (screen.kind === 'create') {
    return (
      <ThoughtForm
        mode="create"
        initialContent={screen.draft?.content}
        initialIndividual={screen.draft?.individual}
        draftStatus={draftStatus}
        onDraftChange={persistDraft}
        onDiscard={() => void discardDraft()}
        busy={busy}
        error={error}
        onSave={(content, pin) => {
          void createThought(content, pin);
        }}
        onCancel={cancel}
      />
    );
  }

  if (screen.kind === 'edit') {
    const item = screen.item;

    return (
      <RecordDraftGate
        key={item.id}
        accountId={accountId}
        slot={`thoughts.edit.${item.id}`}
        baseVersion={item.updated_at}
        serverValues={{ name: '', description: '', content: item.content }}
        onCancel={cancel}
      >
        {(draft) => (
          <ThoughtForm
            mode="edit"
            initialContent={draft.initialValues.content}
            draftStatus={draft.status}
            busy={draft.busy}
            error={draft.error}
            onDraftChange={(content) => draft.onChange({ name: '', description: '', content })}
            onDiscard={draft.onDiscard}
            onSave={(content) => {
              requestPin({
                type: 'update',
                id: item.id,
                content,
                baseVersion: item.updated_at,
              });
            }}
            onCancel={cancel}
          />
        )}
      </RecordDraftGate>
    );
  }

  if (screen.kind === 'pin') {
    const operation = screen.operation;

    if (operation.type === 'update') {
      return (
        <PinPrompt
          title={operationTitles.update}
          onVerify={(pin) => {
            const current = generation.current;
            return recordDraftStorage.saveConfirmed(
              accountId,
              `thoughts.edit.${operation.id}`,
              async () => {
                if (
                  !active.current ||
                  generation.current !== current ||
                  AppState.currentState !== 'active'
                ) {
                  throw new PrivacyError('Sessão encerrada.');
                }

                await thoughtService.update(
                  operation.id,
                  pin,
                  operation.content,
                  operation.baseVersion,
                );
              },
            );
          }}
          onSuccess={(cleaned) => {
            if (!active.current || AppState.currentState !== 'active') return;
            void refresh();
            if (!cleaned) {
              setError('Edição salva, mas não foi possível remover o rascunho local.');
            }
          }}
          onCancel={cancel}
        />
      );
    }

    return (
      <PinPrompt
        title={operationTitles[operation.type]}
        onVerify={(pin) => executeOperation(operation, pin)}
        onSuccess={(result) => {
          if (!active.current || AppState.currentState !== 'active') {
            return;
          }

          if (result && operation.type === 'read') {
            setScreen({
              kind: 'read',
              item: result,
            });
            return;
          }

          if (result && operation.type === 'edit') {
            setScreen({
              kind: 'edit',
              item: result,
            });
            return;
          }

          void refresh();
        }}
        onCancel={cancel}
      />
    );
  }

  if (screen.kind === 'change-pin') {
    const item = screen.item;

    return (
      <ChangeThoughtPinForm
        hasIndividualPin={item.has_individual_pin}
        onContinue={(newPin) => {
          requestPin({
            type: 'change-pin',
            id: item.id,
            newPin,
          });
        }}
        onCancel={cancel}
      />
    );
  }

  if (screen.kind === 'delete') {
    const id = screen.id;

    return (
      <AuthScreen>
        <Text style={styles.title}>Excluir pensamento?</Text>

        <Text style={styles.description}>
          Esta ação é permanente e exige o PIN de proteção correspondente.
        </Text>

        <AuthButton
          label="Confirmar exclusão"
          onPress={() =>
            requestPin({
              type: 'delete',
              id,
            })
          }
        />

        <AuthButton label="Cancelar" secondary onPress={cancel} />
      </AuthScreen>
    );
  }

  if (screen.kind === 'transfer') {
    return <ThoughtTransferForm thoughtId={screen.id} onSuccess={cancel} onCancel={cancel} />;
  }

  if (screen.kind === 'read') {
    const item = screen.item;

    return (
      <AuthScreen>
        <Text style={styles.date}>
          {new Date(item.created_at).toLocaleDateString('pt-BR')}
          {' às '}
          {formatTime(item.created_at)}
        </Text>

        <View style={styles.contentCard}>
          <Text style={styles.content}>{item.content}</Text>
        </View>

        <AuthButton
          label="Editar pensamento"
          onPress={() =>
            requestPin({
              type: 'edit',
              id: item.id,
            })
          }
        />

        <AuthButton
          label="Transferir para projeto"
          secondary
          onPress={() =>
            setScreen({
              kind: 'transfer',
              id: item.id,
            })
          }
        />

        <AuthButton
          label="Alterar proteção"
          secondary
          onPress={() =>
            setScreen({
              kind: 'change-pin',
              item: {
                id: item.id,
                created_at: item.created_at,
                has_individual_pin: item.has_individual_pin,
              },
            })
          }
        />

        <Pressable
          accessibilityRole="button"
          style={styles.deleteButton}
          onPress={() =>
            setScreen({
              kind: 'delete',
              id: item.id,
            })
          }
        >
          <Text style={styles.deleteText}>Excluir pensamento</Text>
        </Pressable>

        <AuthButton label="Bloquear pensamento" secondary onPress={cancel} />
      </AuthScreen>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.heading}>
        <Text accessibilityRole="header" style={styles.title}>
          Pensamentos
        </Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Novo pensamento"
          disabled={status !== 'ready'}
          onPress={() => setScreen({ kind: 'create-pin' })}
          style={[styles.addButton, status !== 'ready' && styles.disabled]}
        >
          <Plus size={24} color={colors.background} />
        </Pressable>
      </View>

      {!!error && <Text style={styles.description}>{error}</Text>}

      {status === 'loading' ? (
        <StatePanel type="loading" title="Carregando pensamentos" />
      ) : status === 'error' ? (
        <StatePanel type="error" title="Pensamentos indisponíveis" onRetry={() => void refresh()} />
      ) : items.length === 0 ? (
        <StatePanel
          type="empty"
          title="Nenhum pensamento"
          description="Adicione seu primeiro pensamento."
        />
      ) : (
        <SectionList
          onScrollBeginDrag={registerActivity}
          sections={groupThoughts(items)}
          keyExtractor={(item) => item.id}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={styles.list}
          refreshing={false}
          onRefresh={() => void refresh()}
          renderSectionHeader={({ section }) => <Text style={styles.date}>{section.title}</Text>}
          renderItem={({ item }) => (
            <View style={styles.listItem}>
              <LockedCard
                time={formatTime(item.created_at)}
                hasIndividualPin={item.has_individual_pin}
                onPress={() =>
                  requestPin({
                    type: 'read',
                    id: item.id,
                  })
                }
              />
            </View>
          )}
        />
      )}
    </View>
  );
}

export default function ThoughtsPage() {
  const focused = useIsFocused();
  const { user } = useAuth();

  if (!focused || !user) return null;
  return v11VaultEnabled ? (
    <V11VaultScreen key={user.id} accountId={user.id} area="thoughts" />
  ) : (
    <ThoughtsContent key={user.id} accountId={user.id} />
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  heading: {
    padding: theme.spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    color: colors.text,
    fontFamily: theme.fonts.bold,
    fontSize: theme.typography.title,
  },
  addButton: {
    width: theme.touchTarget,
    height: theme.touchTarget,
    borderRadius: theme.radius.md,
    backgroundColor: colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },
  disabled: {
    opacity: 0.5,
  },
  list: {
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing.xl,
  },
  listItem: {
    marginBottom: theme.spacing.sm,
  },
  date: {
    color: colors.muted,
    fontFamily: theme.fonts.medium,
    fontSize: 14,
    marginTop: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  description: {
    color: colors.muted,
    fontFamily: theme.fonts.regular,
    fontSize: 15,
    lineHeight: 24,
  },
  contentCard: {
    backgroundColor: colors.surface,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.lg,
  },
  content: {
    color: colors.text,
    fontFamily: theme.fonts.regular,
    fontSize: 16,
    lineHeight: 26,
  },
  deleteButton: {
    minHeight: theme.touchTarget,
    justifyContent: 'center',
    alignItems: 'center',
  },
  deleteText: {
    color: colors.danger,
    fontFamily: theme.fonts.semibold,
    fontSize: 14,
  },
});
