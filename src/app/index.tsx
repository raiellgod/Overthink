import { sessionSecurityService } from '@/services/session-security.service';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator } from 'react-native';

import {
  AuthButton,
  AuthHeading,
  AuthInput,
  AuthMessage,
  AuthScreen,
} from '@/components/auth/auth-ui';
import { colors } from '@/constants/colors';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/auth-provider';
import { authService } from '@/services/auth.service';

type AuthMode = 'login' | 'register' | 'confirm' | 'recovery' | 'recovery-code' | 'new-password';

const titles: Record<AuthMode, string> = {
  login: 'Bem-vindo',
  register: 'Criar conta',
  confirm: 'Confirme seu e-mail',
  recovery: 'Recuperar senha',
  'recovery-code': 'Código de recuperação',
  'new-password': 'Cadastrar nova senha',
};

function getErrorMessage(error: unknown): string {
  const authError = error as {
    code?: string;
    status?: number;
  } | null;

  if (
    authError?.status === 429 ||
    authError?.code === 'over_email_send_rate_limit' ||
    authError?.code === 'over_request_rate_limit'
  ) {
    return 'Limite de solicitações atingido. Aguarde antes de tentar novamente.';
  }

  if (authError?.code === 'otp_expired') {
    return 'Código inválido ou expirado.';
  }

  if (authError?.code === 'invalid_credentials') {
    return 'E-mail ou senha incorretos.';
  }

  if (authError?.code === 'email_not_confirmed') {
    return 'Confirme seu e-mail antes de entrar.';
  }

  return 'Não foi possível concluir a operação. Tente novamente.';
}

export default function AuthPage() {
  const { session, loading, error: sessionError, recoveryPending } = useAuth();

  const [recoveryInProgress, setRecoveryInProgress] = useState(false);
  const recoveryUserId = useRef<string | null>(null);
  const submitting = useRef(false);

  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [code, setCode] = useState('');

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (
      session &&
      !loading &&
      !sessionError &&
      !recoveryPending &&
      !recoveryInProgress &&
      mode !== 'new-password'
    ) {
      router.replace('/thoughts');
    }
  }, [session, loading, sessionError, mode, recoveryInProgress, recoveryPending]);

  function changeMode(nextMode: AuthMode) {
    setMode(nextMode);
    setPassword('');
    setConfirmation('');
    setCode('');
    setMessage('');
    setFailed(false);
  }

  function showError(text: string) {
    setFailed(true);
    setMessage(text);
  }

  async function submit() {
    if (submitting.current) return;

    if (mode !== 'new-password' && !email.trim()) {
      showError('Informe seu e-mail.');
      return;
    }

    if (['login', 'register', 'new-password'].includes(mode) && password.length < 8) {
      showError('Informe uma senha com pelo menos 8 caracteres.');
      return;
    }

    if (['confirm', 'recovery-code'].includes(mode) && !/^\d{6,8}$/.test(code)) {
      showError('Informe o código recebido por e-mail.');
      return;
    }

    if (mode === 'new-password' && password !== confirmation) {
      showError('As senhas não coincidem.');
      return;
    }

    submitting.current = true;
    setBusy(true);
    setFailed(false);
    setMessage('');

    try {
      switch (mode) {
        case 'login':
          await authService.signIn(email, password);
          break;

        case 'register': {
          const result = await authService.signUp(email, password);

          if (!result.session) {
            changeMode('confirm');
            setMessage('Confira o código enviado ao seu e-mail.');
          }

          break;
        }

        case 'confirm':
          await authService.verifyEmailCode(email, code);
          break;

        case 'recovery':
          await authService.requestPasswordReset(email);

          changeMode('recovery-code');
          setMessage('Se a conta existir, você receberá um código por e-mail.');
          break;

        case 'recovery-code': {
          setRecoveryInProgress(true);

          const result = await authService.verifyRecoveryCode(email, code);

          if (!result.session?.user.id) {
            throw new Error('Sessão de recuperação inválida.');
          }

          recoveryUserId.current = result.session.user.id;

          changeMode('new-password');
          break;
        }

        case 'new-password': {
          const { data, error } = await supabase.auth.getUser();

          if (error || !data.user || data.user.id !== recoveryUserId.current) {
            throw new Error('Sessão de recuperação inválida.');
          }

          await authService.updatePassword(password);

          await sessionSecurityService.finishRecovery();

          setRecoveryInProgress(false);
          recoveryUserId.current = null;

          changeMode('login');
          setMessage('Senha alterada com sucesso. Entre novamente.');
          break;
        }
      }
    } catch (error) {
      if (mode === 'recovery-code') {
        setRecoveryInProgress(false);
        recoveryUserId.current = null;
      }

      showError(getErrorMessage(error));
    } finally {
      setPassword('');
      setConfirmation('');
      setCode('');
      setBusy(false);
      submitting.current = false;
    }
  }

  async function resendCode() {
    if (submitting.current) return;

    submitting.current = true;
    setBusy(true);
    setFailed(false);
    setMessage('');

    try {
      if (mode === 'confirm') {
        await authService.resendConfirmation(email);
      } else {
        await authService.requestPasswordReset(email);
      }

      setCode('');
      setMessage('Se a solicitação for válida, um código será enviado.');
    } catch (error) {
      showError(getErrorMessage(error));
    } finally {
      setBusy(false);
      submitting.current = false;
    }
  }

  async function cancelRecovery() {
    if (submitting.current) return;

    if (recoveryInProgress || recoveryPending) {
      try {
        await sessionSecurityService.cancelRecovery();
      } catch {
        showError('Não foi possível encerrar a sessão.');
        return;
      }
    }

    setRecoveryInProgress(false);
    recoveryUserId.current = null;
    changeMode('login');
  }

  async function signInWithGoogle() {
    if (submitting.current) return;

    submitting.current = true;
    setBusy(true);
    setMessage('');
    setFailed(false);

    try {
      const url = await authService.signInWithGoogle();

      if (url) {
        const parsed = new URL(url);

        if (
          parsed.protocol !== 'overthink:' ||
          parsed.hostname !== 'auth' ||
          parsed.pathname !== '/callback'
        ) {
          throw new Error('Redirecionamento inválido.');
        }

        const authCode = parsed.searchParams.get('code');

        if (!authCode) {
          throw new Error('Código ausente.');
        }

        await authService.exchangeAuthCode(authCode);
      }
    } catch {
      showError('Não foi possível entrar com o Google.');
    } finally {
      setBusy(false);
      submitting.current = false;
    }
  }

  if (loading || (session && !recoveryInProgress && !recoveryPending)) {
    return (
      <AuthScreen>
        <ActivityIndicator color={colors.accent} />
      </AuthScreen>
    );
  }

  const isCodeMode = mode === 'confirm' || mode === 'recovery-code';

  return (
    <AuthScreen>
      <AuthHeading
        title={titles[mode]}
        description={
          isCodeMode
            ? 'Digite o código temporário enviado ao seu e-mail.'
            : mode === 'new-password'
              ? 'A alteração da senha não modifica seu PIN de privacidade.'
              : 'Um espaço privado para organizar seus pensamentos.'
        }
      />

      {sessionError && <AuthMessage error message="Não foi possível restaurar a sessão." />}

      {mode !== 'new-password' && (
        <AuthInput
          label="E-mail"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          editable={!busy && !isCodeMode}
        />
      )}

      {['login', 'register', 'new-password'].includes(mode) && (
        <AuthInput
          label={mode === 'new-password' ? 'Nova senha' : 'Senha da conta'}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          editable={!busy}
        />
      )}

      {mode === 'new-password' && (
        <AuthInput
          label="Confirmar nova senha"
          value={confirmation}
          onChangeText={setConfirmation}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          editable={!busy}
        />
      )}

      {isCodeMode && (
        <AuthInput
          label="Código de verificação"
          value={code}
          onChangeText={(value) => setCode(value.replace(/\D/g, '').slice(0, 8))}
          keyboardType="number-pad"
          autoComplete="one-time-code"
          maxLength={8}
          editable={!busy}
        />
      )}

      <AuthMessage message={message} error={failed} />

      <AuthButton
        label={
          mode === 'login'
            ? 'Entrar'
            : mode === 'register'
              ? 'Criar conta'
              : mode === 'recovery'
                ? 'Enviar código'
                : mode === 'new-password'
                  ? 'Alterar senha'
                  : 'Verificar código'
        }
        loading={busy}
        onPress={() => void submit()}
      />

      {isCodeMode && (
        <AuthButton
          label="Reenviar código"
          secondary
          disabled={busy}
          onPress={() => void resendCode()}
        />
      )}

      {mode === 'login' ? (
        <>
          <AuthButton
            label="Entrar com Google"
            secondary
            disabled={busy}
            onPress={() => void signInWithGoogle()}
          />

          <AuthButton
            label="Criar uma conta"
            secondary
            disabled={busy}
            onPress={() => changeMode('register')}
          />

          <AuthButton
            label="Esqueci minha senha"
            secondary
            disabled={busy}
            onPress={() => changeMode('recovery')}
          />

          <AuthButton
            label="Já tenho um código de confirmação"
            secondary
            disabled={busy}
            onPress={() => {
              if (!email.trim()) {
                showError('Informe primeiro seu e-mail.');
                return;
              }

              changeMode('confirm');
            }}
          />
        </>
      ) : (
        <AuthButton
          label="Voltar para o login"
          secondary
          disabled={busy}
          onPress={() => void cancelRecovery()}
        />
      )}
    </AuthScreen>
  );
}
