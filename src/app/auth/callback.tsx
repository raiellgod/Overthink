import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { AuthButton, AuthHeading, AuthMessage, AuthScreen } from '@/components/auth/auth-ui';
import { colors } from '@/constants/colors';
import { authService } from '@/services/auth.service';

export default function AuthCallbackPage() {
  const { code } = useLocalSearchParams<{
    code?: string;
  }>();

  const started = useRef(false);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (started.current) return;

    started.current = true;

    async function completeAuthentication() {
      try {
        if (typeof code !== 'string' || !code) {
          throw new Error('Código inválido.');
        }

        await authService.exchangeAuthCode(code);

        router.replace('/');
      } catch {
        setFailed(true);
      } finally {
        setLoading(false);
      }
    }

    void completeAuthentication();
  }, [code]);

  return (
    <AuthScreen>
      <AuthHeading
        title="Confirmando autenticação"
        description="Estamos validando sua solicitação."
      />

      {loading && <ActivityIndicator color={colors.accent} />}

      {failed && (
        <>
          <AuthMessage error message="Link inválido, expirado ou já utilizado." />

          <AuthButton label="Voltar para o login" onPress={() => router.replace('/')} />
        </>
      )}
    </AuthScreen>
  );
}
