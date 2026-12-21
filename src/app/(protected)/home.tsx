import { v11VaultEnabled } from '@/services/v11-vault.service';
import { router, useFocusEffect } from 'expo-router';
import * as ScreenCapture from 'expo-screen-capture';
import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  AuthButton,
  AuthHeading,
  AuthInput,
  AuthMessage,
  AuthScreen,
} from '@/components/auth/auth-ui';
import { colors } from '@/constants/colors';
import { useAuth } from '@/providers/auth-provider';
import {
  DEFAULT_INACTIVITY_MINUTES,
  INACTIVITY_OPTIONS,
  readInactivityMinutes,
  saveInactivityMinutes,
  type InactivityMinutes,
} from '@/services/inactivity-settings.service';
import { PrivacyError, privacyService } from '@/services/privacy.service';

type Mode =
  'loading' | 'locked' | 'setup' | 'menu' | 'change' | 'recover' | 'rotate' | 'recovery-key';

const INACTIVITY_TIMEOUT = 60_000;

export default function HomePage() {
  const { signOut } = useAuth();

  const [mode, setMode] = useState<Mode>('loading');
  const [pin, setPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [generatedCode, setGeneratedCode] = useState('');

  const [minutes, setMinutes] = useState<InactivityMinutes>(DEFAULT_INACTIVITY_MINUTES);

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);

  const generation = useRef(0);
  const focused = useRef(false);
  const submitting = useRef(false);

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearFields = useCallback(() => {
    setPin('');
    setNewPin('');
    setConfirmation('');
    setRecoveryCode('');
    setGeneratedCode('');
  }, []);

  const lock = useCallback(() => {
    generation.current += 1;

    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }

    Keyboard.dismiss();
    clearFields();
    setMessage('');
    setFailed(false);
    setMode('locked');
  }, [clearFields]);

  const touch = useCallback(() => {
    if (!focused.current || AppState.currentState !== 'active') {
      return;
    }

    if (timer.current) {
      clearTimeout(timer.current);
    }

    timer.current = setTimeout(lock, INACTIVITY_TIMEOUT);
  }, [lock]);

  const run = useCallback(
    async (job: (isCurrent: () => boolean) => Promise<void>, lockOnError = false) => {
      if (submitting.current || !focused.current || AppState.currentState !== 'active') {
        return;
      }

      const currentGeneration = generation.current;

      const isCurrent = () =>
        focused.current &&
        generation.current === currentGeneration &&
        AppState.currentState === 'active';

      submitting.current = true;
      setBusy(true);
      setMessage('');
      setFailed(false);
      touch();

      try {
        await job(isCurrent);
      } catch (error) {
        if (!isCurrent()) return;

        clearFields();

        if (lockOnError) {
          setMode('locked');
        }

        setFailed(true);

        setMessage(
          error instanceof PrivacyError ? error.message : 'Não foi possível concluir a operação.',
        );
      } finally {
        submitting.current = false;

        if (focused.current) {
          setBusy(false);
        }
      }
    },
    [clearFields, touch],
  );

  const loadStatus = useCallback(async () => {
    await run(async (isCurrent) => {
      clearFields();
      setMode('loading');

      if (Platform.OS !== 'android') {
        throw new PrivacyError('Esta área protegida está disponível apenas no Android.');
      }

      await ScreenCapture.preventScreenCaptureAsync('overthink-privacy');

      const [configured, savedMinutes] = await Promise.all([
        privacyService.getStatus(),
        readInactivityMinutes(),
      ]);

      if (!isCurrent()) return;

      setMinutes(savedMinutes);
      setMode(configured ? 'menu' : 'setup');
    }, true);
  }, [clearFields, run]);

  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      setBusy(submitting.current);

      const appStateSubscription = AppState.addEventListener('change', (state) => {
        if (state !== 'active') {
          lock();
        }
      });

      if (AppState.currentState === 'active' && !submitting.current) {
        void loadStatus();
      } else {
        setMode('locked');
      }

      return () => {
        focused.current = false;

        appStateSubscription.remove();

        lock();
      };
    }, [loadStatus, lock]),
  );

  function changeMode(nextMode: Mode) {
    if (submitting.current) return;

    clearFields();
    setMessage('');
    setFailed(false);
    setMode(nextMode);
    touch();
  }

  function showError(text: string) {
    setMessage(text);
    setFailed(true);
  }

  function updatePin(value: string, setter: (value: string) => void) {
    touch();
    setter(value.replace(/\D/g, '').slice(0, 6));
  }

  async function submit() {
    const requiresCurrentPin = mode === 'change' || mode === 'rotate';

    const requiresNewPin = mode === 'setup' || mode === 'change' || mode === 'recover';

    if (requiresCurrentPin && !/^\d{6}$/.test(pin)) {
      showError('Informe seu PIN atual.');
      return;
    }

    if (requiresNewPin) {
      if (!/^\d{6}$/.test(newPin)) {
        showError('O novo PIN deve conter seis dígitos.');
        return;
      }

      if (newPin !== confirmation) {
        showError('Os PINs não coincidem.');
        return;
      }
    }

    if (mode === 'recover' && !/^[0-9a-f]{32}$/i.test(recoveryCode.replace(/[\s-]/g, ''))) {
      showError('Informe a chave completa de recuperação.');
      return;
    }

    await run(async (isCurrent) => {
      let nextRecoveryCode: string | null = null;

      switch (mode) {
        case 'setup':
          nextRecoveryCode = await privacyService.setupPin(newPin);
          break;

        case 'change':
          await privacyService.changePin(pin, newPin);
          break;

        case 'recover':
          nextRecoveryCode = await privacyService.recoverPin(recoveryCode, newPin);
          break;

        case 'rotate':
          nextRecoveryCode = await privacyService.rotateRecoveryCode(pin);
          break;

        default:
          return;
      }

      if (!isCurrent()) return;

      clearFields();

      if (nextRecoveryCode) {
        setGeneratedCode(nextRecoveryCode);
        setMode('recovery-key');
      } else {
        setMode('menu');
        setMessage('PIN alterado com sucesso.');
      }
    });
  }

  async function changeInactivity(next: InactivityMinutes) {
    await run(async (isCurrent) => {
      await saveInactivityMinutes(next);
      if (!isCurrent()) return;
      setMinutes(next);
      setMessage('Tempo de bloqueio salvo neste aparelho.');
    });
  }

  async function handleSignOut() {
    await run(async () => {
      clearFields();
      await signOut();
    });
  }

  const titles: Record<Mode, string> = {
    loading: 'Verificando segurança',
    locked: 'Privacidade protegida',
    setup: 'Configure seu PIN',
    menu: 'Segurança e privacidade',
    change: 'Alterar PIN padrão',
    recover: 'Recuperar PIN padrão',
    rotate: 'Nova chave de recuperação',
    'recovery-key': 'Chave de recuperação',
  };

  const descriptions: Record<Mode, string> = {
    loading: 'Aguarde enquanto verificamos sua configuração.',
    locked: 'Nenhum conteúdo privado está disponível.',
    setup: 'Crie um PIN de seis dígitos para proteger seus pensamentos.',
    menu: 'Gerencie a proteção dos seus conteúdos.',
    change: 'Confirme seu PIN atual antes de alterá-lo.',
    recover: 'Utilize a chave de recuperação que você guardou.',
    rotate: 'Uma nova chave invalidará a anterior.',
    'recovery-key':
      'Guarde esta chave fora do aplicativo. Ela não poderá ser consultada novamente.',
  };

  return (
    <View style={styles.container} onTouchStart={touch}>
      <AuthScreen>
        <AuthHeading title={titles[mode]} description={descriptions[mode]} />

        {mode === 'loading' && <ActivityIndicator color={colors.accent} />}

        {mode === 'locked' && (
          <>
            <AuthButton label="Continuar" disabled={busy} onPress={() => void loadStatus()} />

            <AuthButton
              label="Sair da conta"
              secondary
              disabled={busy}
              onPress={() => void handleSignOut()}
            />
          </>
        )}

        {mode === 'menu' && (
          <>
            <Text style={styles.status}>PIN padrão configurado</Text>

            <Text style={styles.status}>Bloqueio por inatividade do cofre</Text>
            <View style={styles.options}>
              {INACTIVITY_OPTIONS.map((option) => {
                const selected = minutes === option;
                return (
                  <Pressable
                    key={option}
                    accessibilityRole="button"
                    accessibilityState={{ selected, disabled: busy }}
                    disabled={busy}
                    onPress={() => void changeInactivity(option)}
                    style={[styles.option, selected && styles.optionSelected]}
                  >
                    <Text style={[styles.optionText, selected && styles.optionTextSelected]}>
                      {option === 0
                        ? v11VaultEnabled
                          ? 'Sem temporizador local'
                          : 'Somente ao sair'
                        : option + ' min'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={styles.optionText}>
              Minimizar, apagar a tela e bloquear manualmente continuam protegendo o cofre.
            </Text>
            {v11VaultEnabled && (
              <Text style={styles.optionText}>
                O servidor encerra a autorização após 15 minutos sem atividade informada ou 8 horas
                no total. O aplicativo pode bloquear antes (14 min / 7h59) por segurança.
              </Text>
            )}

            <AuthButton
              label="Voltar ao cofre"
              disabled={busy}
              onPress={() => router.replace('/thoughts')}
            />

            <AuthButton label="Alterar PIN" onPress={() => changeMode('change')} />

            <AuthButton label="Recuperar PIN" secondary onPress={() => changeMode('recover')} />

            <AuthButton
              label="Gerar nova chave de recuperação"
              secondary
              onPress={() => changeMode('rotate')}
            />

            <AuthButton label="Bloquear agora" secondary onPress={lock} />

            <AuthButton
              label="Sair da conta"
              secondary
              disabled={busy}
              onPress={() => void handleSignOut()}
            />
          </>
        )}

        {(mode === 'change' || mode === 'rotate') && (
          <AuthInput
            label="PIN atual"
            value={pin}
            onChangeText={(value) => updatePin(value, setPin)}
            keyboardType="number-pad"
            secureTextEntry
            maxLength={6}
            autoComplete="off"
            editable={!busy}
          />
        )}

        {mode === 'recover' && (
          <AuthInput
            label="Chave de recuperação"
            value={recoveryCode}
            onChangeText={(value) => {
              touch();
              setRecoveryCode(value);
            }}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="off"
            autoCorrect={false}
            editable={!busy}
            maxLength={64}
          />
        )}

        {(mode === 'setup' || mode === 'change' || mode === 'recover') && (
          <>
            <AuthInput
              label="Novo PIN"
              value={newPin}
              onChangeText={(value) => updatePin(value, setNewPin)}
              keyboardType="number-pad"
              secureTextEntry
              maxLength={6}
              autoComplete="off"
              editable={!busy}
            />

            <AuthInput
              label="Confirmar PIN"
              value={confirmation}
              onChangeText={(value) => updatePin(value, setConfirmation)}
              keyboardType="number-pad"
              secureTextEntry
              maxLength={6}
              autoComplete="off"
              editable={!busy}
            />
          </>
        )}

        {(mode === 'setup' || mode === 'change' || mode === 'recover' || mode === 'rotate') && (
          <>
            <AuthButton
              label={mode === 'rotate' ? 'Gerar chave' : 'Confirmar'}
              loading={busy}
              onPress={() => void submit()}
            />

            <AuthButton
              label="Cancelar"
              secondary
              disabled={busy}
              onPress={() => void loadStatus()}
            />
          </>
        )}

        {mode === 'recovery-key' && (
          <>
            <View style={styles.recoveryBox}>
              <Text style={styles.recoveryText}>{generatedCode.match(/.{1,4}/g)?.join(' ')}</Text>
            </View>

            <Text style={styles.warning}>
              Não compartilhe esta chave. Se ela desaparecer antes de você guardá-la, gere outra
              utilizando seu PIN atual.
            </Text>

            <AuthButton label="Já guardei minha chave" onPress={() => changeMode('menu')} />
          </>
        )}

        <AuthMessage message={message} error={failed} />
      </AuthScreen>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  status: {
    color: colors.accent,
    fontSize: 16,
    fontWeight: '600',
  },
  options: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  option: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: colors.surface,
  },
  optionSelected: {
    backgroundColor: colors.accent,
  },
  optionText: {
    color: colors.text,
    fontSize: 14,
  },
  optionTextSelected: {
    color: colors.background,
  },
  recoveryBox: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 24,
  },
  recoveryText: {
    color: colors.accent,
    fontSize: 20,
    fontWeight: '600',
    letterSpacing: 2,
    textAlign: 'center',
    lineHeight: 32,
  },
  warning: {
    color: colors.danger,
    fontSize: 14,
    lineHeight: 21,
  },
});
