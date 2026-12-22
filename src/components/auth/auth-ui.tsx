import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  type TextInputProps,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActivityTextInput } from '@/components/ui/activity-text-input';
import { useVaultActivity } from '@/contexts/vault-activity';

import { colors } from '@/constants/colors';
import { theme } from '@/constants/theme';

export function AuthScreen({ children }: { children: ReactNode }) {
  const registerActivity = useVaultActivity();

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        onScrollBeginDrag={registerActivity}
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function AuthHeading({ title, description }: { title: string; description: string }) {
  return (
    <View style={styles.heading}>
      <Text style={styles.brand}>overthink.</Text>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.description}>{description}</Text>
    </View>
  );
}

export function AuthInput({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <ActivityTextInput
        {...props}
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
        style={styles.input}
      />
    </View>
  );
}

export function AuthButton({
  label,
  onPress,
  loading = false,
  secondary = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  secondary?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{
        disabled: loading || disabled,
        busy: loading,
      }}
      disabled={loading || disabled}
      onPress={onPress}
      style={[
        styles.button,
        secondary && styles.secondaryButton,
        (loading || disabled) && styles.disabled,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={secondary ? colors.accent : colors.background} />
      ) : (
        <Text style={[styles.buttonText, secondary && styles.secondaryText]}>{label}</Text>
      )}
    </Pressable>
  );
}

export function AuthMessage({ message, error = false }: { message: string; error?: boolean }) {
  if (!message) return null;

  return (
    <Text accessibilityLiveRegion="polite" style={[styles.message, error && styles.error]}>
      {message}
    </Text>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
    gap: 16,
  },
  heading: {
    gap: 12,
    marginBottom: 16,
  },
  brand: {
    color: colors.accent,
    fontSize: 36,
    fontFamily: theme.fonts.bold,
  },
  title: {
    color: colors.text,
    fontSize: 24,
    fontFamily: theme.fonts.semibold,
  },
  description: {
    fontFamily: theme.fonts.regular,
    color: colors.muted,
    fontSize: 15,
    lineHeight: 23,
  },
  field: {
    gap: 8,
  },
  label: {
    fontFamily: theme.fonts.regular,
    color: colors.text,
    fontSize: 14,
  },
  input: {
    fontFamily: theme.fonts.regular,
    minHeight: 52,
    backgroundColor: colors.surface,
    borderRadius: 12,
    paddingHorizontal: 16,
    color: colors.text,
    fontSize: 16,
  },
  button: {
    minHeight: 52,
    borderRadius: 12,
    backgroundColor: colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 12,
  },
  secondaryButton: {
    backgroundColor: colors.surface,
  },
  buttonText: {
    color: colors.background,
    fontSize: 16,
    fontFamily: theme.fonts.semibold,
  },
  secondaryText: {
    color: colors.accent,
  },
  disabled: {
    opacity: 0.5,
  },
  message: {
    fontFamily: theme.fonts.regular,
    color: colors.accent,
    fontSize: 14,
    lineHeight: 21,
  },
  error: {
    color: colors.danger,
  },
});
