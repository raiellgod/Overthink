import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';

import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { CreatorSignature } from '@/components/ui/creator-signature';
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
        <Stack.Screen name="(protected)" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  if (fontError) {
    return (
      <View style={styles.loading}>
        <Text style={styles.error}>
          Não foi possível carregar a interface. Reinicie o aplicativo.
        </Text>
      </View>
    );
  }

  if (!fontsLoaded) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.accent} size="large" />
      </View>
    );
  }

  return (
    <AuthProvider>
      <StatusBar style="light" />

      <View style={styles.app}>
        <RootNavigator />
        <CreatorSignature />
      </View>
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  app: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    padding: 24,
  },
  error: {
    color: colors.danger,
    textAlign: 'center',
    fontSize: 16,
  },
});
