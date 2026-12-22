import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AuthButton, AuthInput, AuthMessage, AuthScreen } from '@/components/auth/auth-ui';

import { ActivityTextInput } from '@/components/ui/activity-text-input';

import { colors } from '@/constants/colors';
import { theme } from '@/constants/theme';

type PinFieldsProps = {
  pin: string;
  confirmation: string;
  onPinChange: (value: string) => void;
  onConfirmationChange: (value: string) => void;
  disabled?: boolean;
};

export function PinFields({
  pin,
  confirmation,
  onPinChange,
  onConfirmationChange,
  disabled = false,
}: PinFieldsProps) {
  const normalize = (value: string) => value.replace(/\D/g, '').slice(0, 6);

  return (
    <View style={styles.fields}>
      <AuthInput
        label="Novo PIN individual"
        value={pin}
        onChangeText={(value) => onPinChange(normalize(value))}
        keyboardType="number-pad"
        secureTextEntry
        maxLength={6}
        autoComplete="off"
        importantForAutofill="no"
        autoCorrect={false}
        contextMenuHidden
        editable={!disabled}
      />

      <AuthInput
        label="Confirme o PIN"
        value={confirmation}
        onChangeText={(value) => onConfirmationChange(normalize(value))}
        keyboardType="number-pad"
        secureTextEntry
        maxLength={6}
        autoComplete="off"
        importantForAutofill="no"
        autoCorrect={false}
        contextMenuHidden
        editable={!disabled}
      />
    </View>
  );
}

type ThoughtFormProps = {
  mode: 'create' | 'edit';
  initialContent?: string;
  initialIndividual?: boolean;
  draftStatus?: string;
  onDraftChange?: (content: string, individual: boolean) => void;
  onDiscard?: () => void;
  busy?: boolean;
  error?: string;
  onSave: (content: string, pin: string | null) => void;
  onCancel: () => void;
};

export function ThoughtForm({
  mode,
  initialContent = '',
  initialIndividual = false,
  draftStatus,
  onDraftChange,
  onDiscard,
  busy = false,
  error = '',
  onSave,
  onCancel,
}: ThoughtFormProps) {
  const [content, setContent] = useState(initialContent);
  const [individual, setIndividual] = useState(initialIndividual);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [pin, setPin] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [validation, setValidation] = useState('');

  function submit() {
    if (busy) return;

    if (!content.trim()) {
      setValidation('Escreva algo antes de salvar.');
      return;
    }

    if (individual && (!/^\d{6}$/.test(pin) || pin !== confirmation)) {
      setValidation('Informe seis dígitos e confirme o PIN corretamente.');
      return;
    }

    setValidation('');
    onSave(content, individual ? pin : null);
    setPin('');
    setConfirmation('');
  }

  return (
    <AuthScreen>
      <Text style={styles.title}>
        {mode === 'create' ? 'Novo pensamento' : 'Editar pensamento'}
      </Text>

      <ActivityTextInput
        accessibilityLabel="Conteúdo do pensamento"
        placeholder="Escreva seus pensamentos..."
        placeholderTextColor={colors.muted}
        value={content}
        onChangeText={(value) => {
          setContent(value);
          onDraftChange?.(value, individual);
        }}
        multiline
        textAlignVertical="top"
        autoCorrect={false}
        spellCheck={false}
        autoComplete="off"
        importantForAutofill="no"
        contextMenuHidden
        editable={!busy}
        style={styles.editor}
      />

      {mode === 'create' && (
        <>
          <Text style={styles.description}>
            Proteção: {individual ? 'PIN individual' : 'PIN padrão'}
          </Text>

          <AuthButton
            label={individual ? 'Utilizar PIN padrão' : 'Configurar PIN individual'}
            secondary
            disabled={busy}
            onPress={() => {
              setIndividual(!individual);
              onDraftChange?.(content, !individual);
              setPin('');
              setConfirmation('');
              setValidation('');
            }}
          />

          {individual && (
            <>
              <Text style={styles.warning}>
                O PIN individual não pode ser recuperado se for esquecido.
              </Text>

              <PinFields
                pin={pin}
                confirmation={confirmation}
                onPinChange={setPin}
                onConfirmationChange={setConfirmation}
                disabled={busy}
              />
            </>
          )}
        </>
      )}

      <AuthMessage message={validation || error} error />

      <AuthButton label="Salvar pensamento" loading={busy} onPress={submit} />

      {draftStatus && (
        <Text accessibilityLiveRegion="polite" style={styles.description}>
          {draftStatus}
        </Text>
      )}

      <AuthButton
        label={onDraftChange ? 'Voltar mantendo rascunho' : 'Cancelar'}
        secondary
        disabled={busy}
        onPress={onCancel}
      />

      {onDiscard &&
        (confirmDiscard ? (
          <>
            <Text style={styles.warning}>Descartar este rascunho permanentemente?</Text>
            <AuthButton label="Confirmar descarte" disabled={busy} onPress={onDiscard} />
            <AuthButton
              label="Continuar escrevendo"
              secondary
              disabled={busy}
              onPress={() => setConfirmDiscard(false)}
            />
          </>
        ) : (
          <AuthButton
            label="Descartar rascunho"
            secondary
            disabled={busy}
            onPress={() => setConfirmDiscard(true)}
          />
        ))}
    </AuthScreen>
  );
}

type ChangePinFormProps = {
  hasIndividualPin: boolean;
  onContinue: (pin: string | null) => void;
  onCancel: () => void;
};

export function ChangeThoughtPinForm({
  hasIndividualPin,
  onContinue,
  onCancel,
}: ChangePinFormProps) {
  const [pin, setPin] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');

  function submit() {
    if (!/^\d{6}$/.test(pin) || pin !== confirmation) {
      setError('Informe seis dígitos e confirme o PIN corretamente.');
      return;
    }

    onContinue(pin);
    setPin('');
    setConfirmation('');
  }

  return (
    <AuthScreen>
      <Text style={styles.title}>
        {hasIndividualPin ? 'Alterar proteção' : 'Definir PIN individual'}
      </Text>

      <Text style={styles.warning}>
        O PIN individual não pode ser recuperado. O PIN padrão não substitui um PIN individual.
      </Text>

      <PinFields
        pin={pin}
        confirmation={confirmation}
        onPinChange={setPin}
        onConfirmationChange={setConfirmation}
      />

      <AuthMessage message={error} error />

      <AuthButton label="Confirmar novo PIN individual" onPress={submit} />

      {hasIndividualPin && (
        <AuthButton
          label="Voltar a utilizar PIN padrão"
          secondary
          onPress={() => onContinue(null)}
        />
      )}

      <AuthButton label="Cancelar" secondary onPress={onCancel} />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  fields: {
    gap: theme.spacing.md,
  },
  title: {
    color: colors.text,
    fontFamily: theme.fonts.bold,
    fontSize: theme.typography.title,
  },
  description: {
    color: colors.muted,
    fontFamily: theme.fonts.regular,
    fontSize: 14,
    lineHeight: 22,
  },
  warning: {
    color: colors.accent,
    fontFamily: theme.fonts.regular,
    fontSize: 14,
    lineHeight: 22,
  },
  editor: {
    minHeight: 220,
    color: colors.text,
    backgroundColor: colors.surface,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.md,
    fontFamily: theme.fonts.regular,
    fontSize: 16,
    lineHeight: 25,
  },
});
