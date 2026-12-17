import { router, Tabs, useFocusEffect } from 'expo-router';
import * as ScreenCapture from 'expo-screen-capture';

import { Brain, Folder } from 'lucide-react-native';

import { useCallback, useRef, useState } from 'react';

import { ActivityIndicator, AppState, Keyboard, Platform, StyleSheet, View } from 'react-native';

import { AuthButton, AuthHeading, AuthMessage, AuthScreen } from '@/components/auth/auth-ui';

import { VaultHeader } from '@/components/ui/vault-ui';

import { colors } from '@/constants/colors';
import { theme } from '@/constants/theme';
import { privacyService } from '@/services/privacy.service';

type VaultStatus = 'loading' | 'ready' | 'locked' | 'error';

const INACTIVITY_TIMEOUT = 60_000;

export default function VaultLayout() {
  const [status, setStatus] = useState<VaultStatus>('loading');
  const [lockReason, setLockReason] = useState('');

  const focused = useRef(false);
  const ready = useRef(false);
  const locked = useRef(false);
  const generation = useRef(0);

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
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

    clearTimer();

    timer.current = setTimeout(() => {
      lock('Inatividade de 60 segundos');
    }, INACTIVITY_TIMEOUT);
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

      const configured = await privacyService.getStatus();

      if (!isCurrent()) return;

      if (!configured) {
        router.replace('/home');
        return;
      }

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

      void checkSecurity();

      return () => {
        focused.current = false;

        appStateSubscription.remove();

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
            fontSize: 12,
          },
        }}
      >
        <Tabs.Screen
          name="thoughts"
          options={{
            title: 'Pensamentos',
            tabBarIcon: ({ color, size }) => <Brain color={color} size={size} />,
          }}
        />

        <Tabs.Screen
          name="projects"
          options={{
            title: 'Projetos',
            tabBarIcon: ({ color, size }) => <Folder color={color} size={size} />,
          }}
        />
      </Tabs>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
});
