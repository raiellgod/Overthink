import { useRef, useState } from 'react';
import { AppState, Keyboard, StyleSheet, Text } from 'react-native';

import { AuthButton, AuthInput, AuthMessage, AuthScreen } from '@/components/auth/auth-ui';
import { colors } from '@/constants/colors';
import { theme } from '@/constants/theme';
import type { EntryPinChange } from '@/services/v11-vault.service';

type Props = {
  individual: boolean;
  busy: boolean;
  error: string;
  onClearError: () => void;
  onCancel: () => void;
  onConfirm: (pin: string, change: EntryPinChange) => Promise<void>;
};

type Action = EntryPinChange['action'];

const descriptions: Record<Action, string> = {
  set_pin: 'O novo PIN será necessário para abrir o texto. A prévia ficará oculta.',
  remove_pin:
    'O texto passará a usar a proteção universal da aba. A preferência de prévia será mantida.',
  delete:
    'O texto do servidor e seu eventual rascunho local serão excluídos. Esta ação não pode ser desfeita pelo aplicativo.',
};

const labels: Record<Action, string> = {
  set_pin: 'Definir novo PIN',
  remove_pin: 'Voltar ao PIN universal',
  delete: 'Excluir definitivamente',
};

const digits = (value: string) => value.replace(/\D/g, '').slice(0, 6);

function SecretInput({
  label,
  value,
  busy,
  onChange,
}: {
  label: string;
  value: string;
  busy: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <AuthInput
      label={label}
      value={value}
      secureTextEntry
      keyboardType="number-pad"
      maxLength={6}
      autoComplete="off"
      contextMenuHidden
      importantForAutofill="no"
      autoCorrect={false}
      editable={!busy}
      onChangeText={(v) => onChange(digits(v))}
    />
  );
}

export function V11PinManagement({
  individual,
  busy,
  error,
  onClearError,
  onCancel,
  onConfirm,
}: Props) {
  const [action, setAction] = useState<Action | null>(null);
  const [universal, setUniversal] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirm, setConfirm] = useState('');
  const [deleteConfirmed, setDeleteConfirmed] = useState(false);
  const submitting = useRef(false);

  function clearSecrets() {
    setUniversal('');
    setNewPin('');
    setConfirm('');
    Keyboard.dismiss();
  }
  function choose(next: Action | null) {
    if (submitting.current || busy) return;
    clearSecrets();
    onClearError();
    setDeleteConfirmed(false);
    setAction(next);
  }

  const valid =
    universal.length === 6 &&
    (action !== 'set_pin' || (newPin.length === 6 && confirm === newPin)) &&
    (action !== 'delete' || deleteConfirmed);

  async function submit() {
    if (!action || !valid || busy || submitting.current || AppState.currentState !== 'active')
      return;
    submitting.current = true;
    const change: EntryPinChange = action === 'set_pin' ? { action, newPin } : { action };
    const pin = universal;
    clearSecrets();
    // Even after an incorrect PIN, require a new explicit confirmation of deletion.
    setDeleteConfirmed(false);
    try {
      await onConfirm(pin, change);
    } finally {
      submitting.current = false;
    }
  }

  return (
    <AuthScreen>
      <Text accessibilityRole="header" style={styles.heading}>
        {action ? labels[action] : 'Proteção do texto'}
      </Text>
      {!action ? (
        <>
          <Text style={styles.muted}>O PIN universal atual será exigido em cada alteração.</Text>
          <AuthButton
            label={individual ? 'Redefinir PIN individual' : 'Adicionar PIN individual'}
            disabled={busy}
            onPress={() => choose('set_pin')}
          />
          {individual && (
            <>
              <AuthButton
                label={labels.remove_pin}
                secondary
                disabled={busy}
                onPress={() => choose('remove_pin')}
              />
              <AuthButton
                label="Excluir texto protegido"
                secondary
                disabled={busy}
                onPress={() => choose('delete')}
              />
            </>
          )}
        </>
      ) : (
        <>
          <Text style={styles.muted}>{descriptions[action]}</Text>
          {action === 'delete' && !deleteConfirmed ? (
            <AuthButton
              label="Entendi, quero excluir o texto"
              secondary
              disabled={busy}
              onPress={() => setDeleteConfirmed(true)}
            />
          ) : (
            <>
              <SecretInput
                label="PIN universal atual"
                value={universal}
                busy={busy}
                onChange={setUniversal}
              />
              {action === 'set_pin' && (
                <>
                  <SecretInput
                    label="Novo PIN individual"
                    value={newPin}
                    busy={busy}
                    onChange={setNewPin}
                  />
                  <SecretInput
                    label="Confirmar novo PIN individual"
                    value={confirm}
                    busy={busy}
                    onChange={setConfirm}
                  />
                  {confirm.length === 6 && confirm !== newPin && (
                    <AuthMessage message="Os PINs não coincidem." error />
                  )}
                </>
              )}
              <AuthButton
                label={action === 'delete' ? 'Confirmar exclusão' : 'Confirmar alteração'}
                loading={busy}
                disabled={!valid}
                onPress={() => void submit()}
              />
            </>
          )}
        </>
      )}
      <AuthMessage error message={error} />
      <AuthButton
        label={action ? 'Voltar às opções' : 'Cancelar'}
        secondary
        disabled={busy}
        onPress={() => (action ? choose(null) : onCancel())}
      />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  heading: { color: colors.text, fontFamily: theme.fonts.bold, fontSize: theme.typography.title },
  muted: { color: colors.muted, fontFamily: theme.fonts.regular, fontSize: 15, lineHeight: 23 },
});
