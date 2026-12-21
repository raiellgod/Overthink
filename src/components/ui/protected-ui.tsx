import { useFocusEffect } from 'expo-router';

import { AlertCircle, Inbox, LockKeyhole } from 'lucide-react-native';

import { useCallback, useRef, useState } from 'react';

import {
  ActivityIndicator,
  AppState,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { AuthButton, AuthInput, AuthMessage, AuthScreen } from '@/components/auth/auth-ui';

import { colors } from '@/constants/colors';
import { theme } from '@/constants/theme';
import { PrivacyError } from '@/services/privacy.service';

type LockedCardProps = {
  time: string;
  hasIndividualPin: boolean;
  onPress: () => void;
};

export function LockedCard({ time, hasIndividualPin, onPress }: LockedCardProps) {
  const protection = hasIndividualPin ? 'PIN individual' : 'PIN padrão';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Pensamento das ${time}, ${protection}`}
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.cardIcon}>
        <LockKeyhole size={22} color={colors.accent} />
      </View>

      <View style={styles.cardContent}>
        <Text style={styles.cardTitle}>{time}</Text>

        <Text style={styles.cardDescription}>{protection}</Text>
      </View>

      <LockKeyhole size={16} color={colors.muted} />
    </Pressable>
  );
}

type PinPromptProps<T> = {
  title: string;
  description?: string;
  onVerify: (pin: string) => Promise<T>;
  onSuccess: (result: T) => void;
  onCancel: () => void;
  alternative?: { label: string; onPress: () => void };
};

export function PinPrompt<T>({
  title,
  description = 'Informe o PIN correspondente para continuar.',
  onVerify,
  onSuccess,
  onCancel,
  alternative,
}: PinPromptProps<T>) {
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submitting = useRef(false);
  const focused = useRef(false);
  const generation = useRef(0);

  const clear = useCallback(() => {
    generation.current += 1;
    submitting.current = false;

    setPin('');
    setError('');
    setBusy(false);

    Keyboard.dismiss();
  }, []);

  useFocusEffect(
    useCallback(() => {
      focused.current = true;

      const stateSubscription = AppState.addEventListener('change', (state) => {
        if (state !== 'active') {
          clear();
        }
      });

      return () => {
        focused.current = false;

        stateSubscription.remove();

        clear();
      };
    }, [clear]),
  );

  async function submit() {
    if (submitting.current || !focused.current || AppState.currentState !== 'active') {
      return;
    }

    if (!/^\d{6}$/.test(pin)) {
      setError('Informe um PIN de seis dígitos.');
      return;
    }

    const currentGeneration = generation.current;

    const isCurrent = () =>
      focused.current &&
      generation.current === currentGeneration &&
      AppState.currentState === 'active';

    submitting.current = true;

    setBusy(true);
    setError('');

    try {
      const request = onVerify(pin);

      setPin('');
      Keyboard.dismiss();

      const result = await request;

      if (!isCurrent()) return;

      onSuccess(result);
    } catch (err) {
      if (!isCurrent()) return;

      setError(err instanceof PrivacyError ? err.message : 'Não foi possível concluir a operação.');
    } finally {
      if (isCurrent()) {
        submitting.current = false;
        setBusy(false);
      }
    }
  }

  function cancel() {
    clear();
    onCancel();
  }

  return (
    <AuthScreen>
      <View style={styles.promptIcon}>
        <LockKeyhole color={colors.accent} size={36} strokeWidth={1.5} />
      </View>

      <Text accessibilityRole="header" style={styles.promptTitle}>
        {title}
      </Text>

      <Text style={styles.promptDescription}>{description}</Text>

      <AuthInput
        label="PIN de privacidade"
        value={pin}
        onChangeText={(value) => {
          setPin(value.replace(/\D/g, '').slice(0, 6));
        }}
        keyboardType="number-pad"
        secureTextEntry
        autoComplete="off"
        importantForAutofill="no"
        autoCorrect={false}
        contextMenuHidden
        maxLength={6}
        editable={!busy}
      />

      <AuthMessage message={error} error />

      <AuthButton
        label="Confirmar"
        loading={busy}
        disabled={pin.length !== 6}
        onPress={() => void submit()}
      />

      {alternative && (
        <AuthButton
          label={alternative.label}
          secondary
          disabled={busy}
          onPress={() => {
            if (submitting.current) return;
            clear();
            alternative.onPress();
          }}
        />
      )}
      <AuthButton label="Cancelar" secondary disabled={busy} onPress={cancel} />
    </AuthScreen>
  );
}

type StatePanelProps = {
  type: 'loading' | 'empty' | 'error';
  title: string;
  description?: string;
  onRetry?: () => void;
};

export function StatePanel({ type, title, description, onRetry }: StatePanelProps) {
  const Icon = type === 'error' ? AlertCircle : Inbox;

  return (
    <View style={styles.state}>
      {type === 'loading' ? (
        <ActivityIndicator size="large" color={colors.accent} />
      ) : (
        <Icon
          size={40}
          strokeWidth={1.5}
          color={type === 'error' ? colors.danger : colors.accent}
        />
      )}

      <Text accessibilityLiveRegion="polite" style={styles.stateTitle}>
        {title}
      </Text>

      {description && <Text style={styles.stateDescription}>{description}</Text>}

      {type === 'error' && onRetry && <AuthButton label="Tentar novamente" onPress={onRetry} />}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 76,
    borderRadius: theme.radius.lg,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    padding: theme.spacing.md,
    gap: theme.spacing.md,
  },
  pressed: {
    opacity: 0.75,
  },
  cardIcon: {
    width: theme.touchTarget,
    height: theme.touchTarget,
    borderRadius: theme.radius.md,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardContent: {
    flex: 1,
    gap: theme.spacing.xs,
  },
  cardTitle: {
    fontFamily: theme.fonts.semibold,
    color: colors.text,
    fontSize: 16,
  },
  cardDescription: {
    fontFamily: theme.fonts.regular,
    color: colors.muted,
    fontSize: 12,
  },
  promptIcon: {
    alignSelf: 'center',
    width: 88,
    height: 88,
    borderRadius: theme.radius.xl,
    backgroundColor: colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  promptTitle: {
    fontFamily: theme.fonts.bold,
    color: colors.text,
    fontSize: 24,
    textAlign: 'center',
  },
  promptDescription: {
    fontFamily: theme.fonts.regular,
    color: colors.muted,
    fontSize: 14,
    lineHeight: 24,
    textAlign: 'center',
  },
  state: {
    flex: 1,
    padding: theme.spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.md,
  },
  stateTitle: {
    color: colors.text,
    fontFamily: theme.fonts.semibold,
    fontSize: 20,
    textAlign: 'center',
  },
  stateDescription: {
    color: colors.muted,
    fontFamily: theme.fonts.regular,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 24,
  },
});
