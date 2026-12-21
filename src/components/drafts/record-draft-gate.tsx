import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';

import { AuthButton, AuthMessage, AuthScreen } from '@/components/auth/auth-ui';
import { StatePanel } from '@/components/ui/protected-ui';
import { colors } from '@/constants/colors';
import { theme } from '@/constants/theme';
import {
  recordDraftStorage,
  type RecordDraft,
  type RecordDraftValues,
} from '@/services/draft-storage.service';

type EditorProps = {
  initialValues: RecordDraftValues;
  status: string;
  busy: boolean;
  error: string;
  onChange: (values: RecordDraftValues) => void;
  onDiscard: () => void;
};

type Props = {
  accountId: string;
  slot: string;
  baseVersion: string | null;
  serverValues: RecordDraftValues;
  onCancel: () => void;
  children: (props: EditorProps) => ReactNode;
};

type LoadState =
  { kind: 'loading' } | { kind: 'error' } | { kind: 'loaded'; draft: RecordDraft | null };

function DraftValues({ values }: { values: RecordDraftValues }) {
  return (
    <View style={styles.card}>
      {[values.name, values.description, values.content]
        .filter((value) => value.length > 0)
        .map((value, index) => (
          <Text key={index} selectable={false} style={styles.text}>
            {value}
          </Text>
        ))}
    </View>
  );
}

// Mount only after the parent has authorised the corresponding record or area.
export function RecordDraftGate({
  accountId,
  slot,
  baseVersion,
  serverValues,
  onCancel,
  children,
}: Props) {
  const [load, setLoad] = useState<LoadState>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [accepted, setAccepted] = useState(false);
  const [confirmConflictDiscard, setConfirmConflictDiscard] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const mounted = useRef(false);
  const working = useRef(false);
  const revision = useRef(0);

  useEffect(() => {
    let current = true;
    mounted.current = true;

    void recordDraftStorage.read(accountId, slot).then(
      (draft) => {
        if (!current || AppState.currentState !== 'active') return;
        setLoad({ kind: 'loaded', draft });
        setStatus(draft ? 'Rascunho recuperado. Confira antes de salvar.' : '');
      },
      () => {
        if (current && AppState.currentState === 'active') setLoad({ kind: 'error' });
      },
    );

    return () => {
      current = false;
      mounted.current = false;
      revision.current += 1;
    };
  }, [accountId, slot, attempt]);

  function onChange(values: RecordDraftValues) {
    if (!mounted.current || working.current || AppState.currentState !== 'active') return;

    const id = ++revision.current;
    setStatus('Salvando rascunho…');

    void recordDraftStorage.write(accountId, slot, { baseVersion, values }).then(
      () => {
        if (mounted.current && revision.current === id) {
          setStatus('Rascunho salvo neste dispositivo.');
        }
      },
      () => {
        if (mounted.current && revision.current === id) {
          setStatus('Rascunho não salvo. Salve o registro antes de sair.');
        }
      },
    );
  }

  async function discard() {
    if (!mounted.current || working.current || AppState.currentState !== 'active') return;

    working.current = true;
    revision.current += 1;
    setBusy(true);
    setError('');

    try {
      await recordDraftStorage.discard(accountId, slot);
      if (mounted.current && AppState.currentState === 'active') onCancel();
    } catch {
      if (mounted.current) setError('Não foi possível descartar o rascunho.');
    } finally {
      working.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  if (load.kind === 'loading') {
    return (
      <AuthScreen>
        <StatePanel type="loading" title="Verificando rascunho" />
        <AuthButton label="Voltar" secondary onPress={onCancel} />
      </AuthScreen>
    );
  }

  if (load.kind === 'error') {
    return (
      <AuthScreen>
        <AuthMessage error message="Não foi possível abrir o rascunho protegido." />
        <AuthButton
          label="Tentar novamente"
          onPress={() => {
            setLoad({ kind: 'loading' });
            setAttempt((value) => value + 1);
          }}
        />
        <AuthButton label="Voltar" secondary onPress={onCancel} />
      </AuthScreen>
    );
  }

  const draft = load.draft;
  const conflict = draft !== null && draft.baseVersion !== baseVersion;

  if (conflict && !accepted) {
    return (
      <AuthScreen>
        <Text style={styles.title}>O registro mudou</Text>
        <Text style={styles.text}>
          A versão no servidor mudou desde que você começou a editar. Compare os conteúdos antes de
          continuar. Nenhuma versão será salva automaticamente.
        </Text>
        <Text style={styles.title}>Versão atual</Text>
        <DraftValues values={serverValues} />
        <Text style={styles.title}>Seu rascunho</Text>
        <DraftValues values={draft.values} />
        <AuthButton
          label="Editar meu rascunho sobre a versão atual"
          disabled={busy}
          onPress={() => {
            setAccepted(true);
            setStatus('Confira o rascunho antes de confirmar a substituição da versão atual.');
          }}
        />
        <AuthButton label="Voltar sem alterar" secondary disabled={busy} onPress={onCancel} />
        {confirmConflictDiscard ? (
          <>
            <Text style={styles.text}>
              O rascunho será excluído. A versão do servidor permanecerá.
            </Text>
            <AuthButton label="Confirmar descarte" disabled={busy} onPress={() => void discard()} />
            <AuthButton
              label="Cancelar descarte"
              secondary
              disabled={busy}
              onPress={() => setConfirmConflictDiscard(false)}
            />
          </>
        ) : (
          <AuthButton
            label="Descartar rascunho"
            secondary
            disabled={busy}
            onPress={() => setConfirmConflictDiscard(true)}
          />
        )}
        <AuthMessage error message={error} />
      </AuthScreen>
    );
  }

  return (
    <DraftEditor
      render={children}
      editorProps={{
        initialValues: draft?.values ?? serverValues,
        status,
        busy,
        error,
        onChange,
        onDiscard: () => void discard(),
      }}
    />
  );
}

function DraftEditor({
  render,
  editorProps,
}: {
  render: (props: EditorProps) => ReactNode;
  editorProps: EditorProps;
}) {
  return render(editorProps);
}

const styles = StyleSheet.create({
  title: {
    color: colors.text,
    fontFamily: theme.fonts.semibold,
    fontSize: theme.typography.title,
  },
  text: {
    color: colors.text,
    fontFamily: theme.fonts.regular,
    fontSize: 15,
    lineHeight: 23,
  },
  card: {
    padding: theme.spacing.md,
    gap: theme.spacing.sm,
    borderRadius: theme.radius.md,
    backgroundColor: colors.surface,
  },
});
