import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { colors } from '@/constants/colors';
import { AuthProvider, useAuth } from '@/providers/auth-provider';

function RootNavigator() {
  const { session, loading, error, recoveryPending } = useAuth();

  const canAccessProtectedRoutes = !loading && !error && !recoveryPending && Boolean(session);

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: {
          backgroundColor: colors.background,
        },
      }}
    >
      <Stack.Screen name="index" />

      <Stack.Screen name="auth/callback" />

      <Stack.Screen name="auth/recovery" />

      <Stack.Protected guard={canAccessProtectedRoutes}>
        <Stack.Screen name="(protected)/home" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="light" />

      <RootNavigator />
    </AuthProvider>
  );
}
