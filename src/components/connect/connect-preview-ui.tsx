import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LockKeyhole } from 'lucide-react-native';

import { colors } from '@/constants/colors';
import { theme } from '@/constants/theme';

export function PreviewPage({
  title,
  description,
  children,
  enrollment = false,
}: {
  enrollment?: boolean;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.pageContent}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps={enrollment ? 'handled' : 'never'}
    >
      <View style={styles.notice}>
        <LockKeyhole size={16} color={colors.accent} />
        <Text style={styles.noticeText}>
          {enrollment
            ? 'CADASTRO DEV · Apenas dados fictícios'
            : 'PRÉVIA DEV · Dados fictícios, nenhuma ação real'}
        </Text>
      </View>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      {description ? <Text style={styles.description}>{description}</Text> : null}
      {children}
    </ScrollView>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <Text accessibilityRole="header" style={styles.sectionTitle}>
      {children}
    </Text>
  );
}

export function PreviewCard({ children }: { children: ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

export function CardTitle({ children }: { children: ReactNode }) {
  return <Text style={styles.cardTitle}>{children}</Text>;
}

export function Body({ children }: { children: ReactNode }) {
  return <Text style={styles.description}>{children}</Text>;
}

export function Status({ children }: { children: ReactNode }) {
  return (
    <View style={styles.status}>
      <Text style={styles.statusText}>{children}</Text>
    </View>
  );
}

export function PreviewAction({
  label,
  onPress,
  secondary = false,
}: {
  label: string;
  onPress?: () => void;
  secondary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !onPress }}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [
        styles.action,
        secondary && styles.secondary,
        !onPress && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.actionText, secondary && styles.secondaryText]}>{label}</Text>
    </Pressable>
  );
}

export function PreviewTabs<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.tabs}>
      {options.map((option) => (
        <Pressable
          key={option.value}
          accessibilityRole="button"
          accessibilityState={{ selected: value === option.value }}
          onPress={() => onChange(option.value)}
          style={[styles.tab, value === option.value && styles.selectedTab]}
        >
          <Text style={[styles.tabText, value === option.value && styles.selectedTabText]}>
            {option.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  pageContent: {
    padding: theme.spacing.md,
    paddingBottom: theme.spacing.xxl,
    gap: theme.spacing.md,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    borderColor: colors.accent,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: theme.radius.md,
    padding: theme.spacing.sm,
  },
  noticeText: { flex: 1, color: colors.accent, fontSize: 12, fontFamily: theme.fonts.medium },
  title: { color: colors.text, fontSize: theme.typography.title, fontFamily: theme.fonts.bold },
  description: {
    color: colors.muted,
    fontSize: theme.typography.body,
    fontFamily: theme.fonts.regular,
    lineHeight: 22,
  },
  sectionTitle: {
    fontFamily: theme.fonts.semibold,
    color: colors.text,
    fontSize: theme.typography.subtitle,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  cardTitle: { color: colors.text, fontSize: 17, fontFamily: theme.fonts.semibold },
  status: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    borderRadius: theme.radius.sm,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.accent,
  },
  statusText: { color: colors.accent, fontSize: 12, fontFamily: theme.fonts.medium },
  action: {
    minHeight: theme.touchTarget,
    borderRadius: theme.radius.md,
    backgroundColor: colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
  },
  actionText: {
    color: colors.background,
    fontSize: 14,
    fontFamily: theme.fonts.semibold,
    textAlign: 'center',
  },
  secondary: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.accent },
  secondaryText: { color: colors.accent },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.8 },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
  tab: {
    flexGrow: 1,
    minHeight: theme.touchTarget,
    backgroundColor: colors.surface,
    borderRadius: theme.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.sm,
  },
  selectedTab: { backgroundColor: colors.accent },
  tabText: { fontSize: 13, fontFamily: theme.fonts.medium, color: colors.text },
  selectedTabText: { color: colors.background },
});
