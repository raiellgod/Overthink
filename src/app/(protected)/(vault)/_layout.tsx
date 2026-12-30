import { router, Tabs, useFocusEffect } from 'expo-router';
import * as ScreenCapture from 'expo-screen-capture';

import { Brain, CalendarDays, Folder, UserRound, UsersRound } from 'lucide-react-native';

import { useCallback, useRef, useState } from 'react';

import { ActivityIndicator, AppState, Keyboard, Platform, StyleSheet, View } from 'react-native';

import { AuthButton, AuthHeading, AuthMessage, AuthScreen } from '@/components/auth/auth-ui';

import { VaultHeader } from '@/components/ui/vault-ui';

import { VaultActivityContext } from '@/contexts/vault-activity';
import {
  DEFAULT_INACTIVITY_MINUTES,
  readInactivityMinutes,
} from '@/services/inactivity-settings.service';

import { connectPreviewEnabled } from '@/features/connect/connect-preview-access';
import { colors } from '@/constants/colors';
import { theme } from '@/constants/theme';
import { privacyService } from '@/services/privacy.service';
import { invalidateVaultSessions } from '@/services/v11-vault.service';

type VaultStatus = 'loading' | 'ready' | 'locked' | 'error';

export default function VaultLayout() {
  const [status, setStatus] = useState<VaultStatus>('loading');
  const [lockReason, setLockReason] = useState('');

  const focused = useRef(false);
  const ready = useRef(false);
  const locked = useRef(false);
  const generation = useRef(0);

  const timeout = useRef<number>(DEFAULT_INACTIVITY_MINUTES * 60_000);
  const deadline = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    deadline.current = null;
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }, []);

  const lock = useCallback(
    (reason = 'Bloqueio manual') => {
      if (locked.current) return;

      locked.current = true;
      generation.current += 1;
      ready.current = false;
      invalidateVaultSessions();

      setLockReason(reason);

      clearTimer();
      Keyboard.dismiss();

      setStatus('locked');

      if (__DEV__) {
        console.info('[SECURITY] Bloqueio:', reason);
      }
    },
    [clearTimer],
  );

  const touch = useCallback(() => {
    if (!focused.current || !ready.current || AppState.currentState !== 'active') {
      return;
    }

    const now = performance.now();

    // An overdue callback must not be able to renew an expired session.
    if (deadline.current !== null && now >= deadline.current) {
      lock('Tempo de inatividade atingido');
      return;
    }

    clearTimer();
    if (timeout.current === 0) return;

    const expiresAt = now + timeout.current;
    const currentGeneration = generation.current;
    deadline.current = expiresAt;

    timer.current = setTimeout(() => {
      if (
        generation.current === currentGeneration &&
        deadline.current === expiresAt &&
        ready.current
      ) {
        lock('Tempo de inatividade atingido');
      }
    }, timeout.current);
  }, [clearTimer, lock]);

  const checkSecurity = useCallback(async () => {
    if (!focused.current) return;

    if (AppState.currentState !== 'active') {
      lock(`AppState: ${AppState.currentState}`);
      return;
    }

    locked.current = false;

    const currentGeneration = ++generation.current;

    ready.current = false;

    clearTimer();

    setLockReason('');
    setStatus('loading');

    const isCurrent = () =>
      focused.current &&
      generation.current === currentGeneration &&
      AppState.currentState === 'active';

    try {
      if (Platform.OS !== 'android') {
        throw new Error('Plataforma não suportada.');
      }

      await ScreenCapture.preventScreenCaptureAsync('overthink-vault');

      const [configured, minutes] = await Promise.all([
        privacyService.getStatus(),
        readInactivityMinutes(),
      ]);

      if (!isCurrent()) return;

      if (!configured) {
        router.replace('/home');
        return;
      }

      timeout.current = minutes * 60_000;
      ready.current = true;

      setStatus('ready');

      touch();
    } catch {
      if (!isCurrent()) return;

      ready.current = false;

      setStatus('error');
    }
  }, [clearTimer, lock, touch]);

  useFocusEffect(
    useCallback(() => {
      focused.current = true;

      const appStateSubscription = AppState.addEventListener('change', (state) => {
        if (__DEV__) {
          console.info('[SECURITY] AppState:', state);
        }

        if (state !== 'active') {
          lock(`AppState: ${state}`);
        }
      });

      // Android may blur when the notification shade opens without changing AppState.
      const blurSubscription =
        Platform.OS === 'android'
          ? AppState.addEventListener('blur', () => lock('Perda de foco do aplicativo'))
          : null;
      void checkSecurity();

      return () => {
        focused.current = false;

        appStateSubscription.remove();
        blurSubscription?.remove();

        lock('Perda de foco da navegação');
      };
    }, [checkSecurity, lock]),
  );

  if (status !== 'ready') {
    return (
      <AuthScreen>
        <AuthHeading
          title={
            status === 'loading'
              ? 'Verificando segurança'
              : status === 'error'
                ? 'Acesso indisponível'
                : 'Cofre bloqueado'
          }
          description={
            status === 'locked'
              ? 'Nenhum conteúdo privado está disponível.'
              : 'A proteção do cofre precisa estar disponível para continuar.'
          }
        />

        {__DEV__ && status === 'locked' && (
          <AuthMessage message={`Motivo do bloqueio: ${lockReason}`} />
        )}

        {status === 'loading' ? (
          <ActivityIndicator color={colors.accent} size="large" />
        ) : (
          <>
            {status === 'error' && (
              <AuthMessage error message="Não foi possível verificar a segurança." />
            )}

            <AuthButton label="Continuar" onPress={() => void checkSecurity()} />

            <AuthButton
              label="Conta e configurações"
              secondary
              onPress={() => router.replace('/home')}
            />
          </>
        )}
      </AuthScreen>
    );
  }

  return (
    <VaultActivityContext.Provider value={touch}>
      <View style={styles.container} onTouchStart={touch} onTouchMove={touch}>
        <Tabs
          screenOptions={{
            header: () => <VaultHeader onLock={() => lock('Bloqueio manual')} />,

            tabBarActiveTintColor: colors.accent,
            tabBarInactiveTintColor: colors.muted,

            tabBarStyle: {
              backgroundColor: colors.surface,
              borderTopColor: colors.background,
            },

            tabBarItemStyle: {
              minHeight: theme.touchTarget,
            },

            tabBarLabelStyle: {
              fontFamily: theme.fonts.medium,
              fontSize: connectPreviewEnabled ? 10 : 12,
            },
          }}
        >
          <Tabs.Screen
            name="thoughts"
            listeners={{ tabPress: touch }}
            options={{
              title: 'Pensamentos',
              tabBarIcon: ({ color, size }) => <Brain color={color} size={size} />,
            }}
          />

          <Tabs.Screen
            name="projects"
            listeners={{ tabPress: touch }}
            options={{
              title: 'Projetos',
              tabBarIcon: ({ color, size }) => <Folder color={color} size={size} />,
            }}
          />
          <Tabs.Protected guard={connectPreviewEnabled}>
            <Tabs.Screen
              name="connect-preview"
              listeners={{
                tabPress: () => {
                  invalidateVaultSessions();
                  touch();
                },
              }}
              options={{
                title: 'Connect',
                tabBarIcon: ({ color, size }) => <UsersRound color={color} size={size} />,
              }}
            />
            <Tabs.Screen
              name="agenda-preview"
              listeners={{
                tabPress: () => {
                  invalidateVaultSessions();
                  touch();
                },
              }}
              options={{
                title: 'Agenda',
                tabBarIcon: ({ color, size }) => <CalendarDays color={color} size={size} />,
              }}
            />
            <Tabs.Screen
              name="profile-preview"
              listeners={{
                tabPress: () => {
                  invalidateVaultSessions();
                  touch();
                },
              }}
              options={{
                title: 'Perfil',
                tabBarIcon: ({ color, size }) => <UserRound color={color} size={size} />,
              }}
            />
          </Tabs.Protected>
        </Tabs>
      </View>
    </VaultActivityContext.Provider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
});
