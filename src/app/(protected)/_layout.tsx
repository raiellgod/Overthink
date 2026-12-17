import { Stack } from 'expo-router';

import { colors } from '@/constants/colors';

export default function ProtectedLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'none',
        contentStyle: {
          backgroundColor: colors.background,
        },
      }}
    >
      <Stack.Screen name="(vault)" />

      <Stack.Screen name="home" />
    </Stack>
  );
}
