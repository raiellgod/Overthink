import { router } from 'expo-router';

import { Brain, Folder, LockKeyhole, Plus, Settings } from 'lucide-react-native';

import { Pressable, StyleSheet, Text, View } from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';

import { colors } from '@/constants/colors';
import { theme } from '@/constants/theme';

export function VaultHeader({ onLock }: { onLock: () => void }) {
  return (
    <SafeAreaView edges={['top']} style={styles.headerArea}>
      <View style={styles.header}>
        <Text style={styles.brand}>overthink.</Text>

        <View style={styles.headerActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Bloquear cofre"
            onPress={onLock}
            style={styles.iconButton}
          >
            <LockKeyhole color={colors.accent} size={22} />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Conta e configurações de segurança"
            onPress={() => router.replace('/home')}
            style={styles.iconButton}
          >
            <Settings color={colors.text} size={22} />
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

export function VaultLanding({ section }: { section: 'thoughts' | 'projects' }) {
  const isThoughts = section === 'thoughts';

  const Icon = isThoughts ? Brain : Folder;

  return (
    <SafeAreaView edges={['left', 'right']} style={styles.screen}>
      <View style={styles.titleRow}>
        <Text accessibilityRole="header" style={styles.title}>
          {isThoughts ? 'Pensamentos' : 'Projetos'}
        </Text>

        <Pressable
          disabled
          accessibilityRole="button"
          accessibilityLabel={isThoughts ? 'Adicionar pensamento' : 'Criar pasta'}
          accessibilityState={{ disabled: true }}
          style={styles.addButton}
        >
          <Plus size={24} color={colors.background} />
        </Pressable>
      </View>

      <View style={styles.empty}>
        <View style={styles.emptyIcon}>
          <Icon color={colors.accent} size={40} strokeWidth={1.5} />
        </View>

        <Text style={styles.emptyTitle}>{isThoughts ? 'Seus pensamentos' : 'Seus projetos'}</Text>

        <Text style={styles.emptyDescription}>
          {isThoughts
            ? 'A listagem e a criação serão integradas na Fase 03.'
            : 'As pastas, os projetos e as ideias serão integrados na Fase 04.'}
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  headerArea: {
    backgroundColor: colors.background,
  },
  header: {
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
  },
  brand: {
    fontFamily: theme.fonts.bold,
    fontSize: 28,
    letterSpacing: -1,
    color: colors.accent,
  },
  headerActions: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  iconButton: {
    minWidth: theme.touchTarget,
    minHeight: theme.touchTarget,
    borderRadius: theme.radius.md,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  screen: {
    flex: 1,
    backgroundColor: colors.background,
    padding: theme.spacing.lg,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
  },
  title: {
    flex: 1,
    fontFamily: theme.fonts.semibold,
    fontSize: theme.typography.title,
    color: colors.text,
  },
  addButton: {
    minWidth: theme.touchTarget,
    minHeight: theme.touchTarget,
    borderRadius: theme.radius.md,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.5,
  },
  empty: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  emptyIcon: {
    width: 88,
    height: 88,
    borderRadius: theme.radius.xl,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontFamily: theme.fonts.semibold,
    fontSize: theme.typography.subtitle,
    color: colors.text,
    textAlign: 'center',
  },
  emptyDescription: {
    fontFamily: theme.fonts.regular,
    fontSize: theme.typography.body,
    color: colors.muted,
    textAlign: 'center',
    lineHeight: 24,
    maxWidth: 280,
  },
});
