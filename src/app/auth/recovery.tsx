import { router } from 'expo-router';

import { AuthButton, AuthHeading, AuthScreen } from '@/components/auth/auth-ui';

export default function RecoveryPage() {
  return (
    <AuthScreen>
      <AuthHeading
        title="Recuperar senha"
        description="A recuperação de senha agora utiliza um código temporário enviado por e-mail. Inicie uma nova solicitação pela tela de login."
      />

      <AuthButton label="Voltar para o login" onPress={() => router.replace('/')} />
    </AuthScreen>
  );
}
