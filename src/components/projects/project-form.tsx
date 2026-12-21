import { useRef, useState } from 'react';

import { StyleSheet, Text, View } from 'react-native';

import { AuthButton, AuthInput, AuthMessage, AuthScreen } from '@/components/auth/auth-ui';

import { ActivityTextInput } from '@/components/ui/activity-text-input';

import { colors } from '@/constants/colors';
import { theme } from '@/constants/theme';

export type FormType = 'folder' | 'project' | 'idea';

export type FormValues = {
  name: string;
  description: string;
  content: string;
};

type ProjectFormProps = {
  title: string;
  type: FormType;
  initialValues?: Partial<FormValues>;
  draftStatus?: string;
  busy?: boolean;
  error?: string;
  onDraftChange?: (values: FormValues) => void;
  onDiscard?: () => void;
  onSubmit: (values: FormValues) => void;
  onCancel: () => void;
};

export function ProjectForm({
  title,
  type,
  initialValues,
  draftStatus,
  busy = false,
  error = '',
  onDraftChange,
  onDiscard,
  onSubmit,
  onCancel,
}: ProjectFormProps) {
  const [values, setValues] = useState<FormValues>({
    name: initialValues?.name ?? '',
    description: initialValues?.description ?? '',
    content: initialValues?.content ?? '',
  });
  const latest = useRef(values);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  function change(field: keyof FormValues, value: string) {
    if (busy) return;
    const next = { ...latest.current, [field]: value };
    latest.current = next;
    setValues(next);
    onDraftChange?.(next);
  }

  const { name, description, content } = values;
  const valid = type === 'idea' ? content.trim().length > 0 : name.trim().length > 0;

  return (
    <AuthScreen>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>

      {type !== 'idea' && (
        <AuthInput
          label={type === 'folder' ? 'Nome da pasta' : 'Nome do projeto'}
          value={name}
          onChangeText={(value) => change('name', value)}
          editable={!busy}
          autoCorrect={false}
          spellCheck={false}
          autoComplete="off"
          importantForAutofill="no"
          contextMenuHidden
          placeholder="Informe um nome"
        />
      )}

      {type === 'project' && (
        <View style={styles.field}>
          <Text style={styles.label}>Descrição</Text>

          <ActivityTextInput
            accessibilityLabel="Descrição do projeto"
            style={styles.input}
            value={description}
            onChangeText={(value) => change('description', value)}
            editable={!busy}
            placeholder="Descreva seu projeto..."
            placeholderTextColor={colors.muted}
            multiline
            textAlignVertical="top"
            autoCorrect={false}
            spellCheck={false}
            autoComplete="off"
            importantForAutofill="no"
            contextMenuHidden
          />
        </View>
      )}

      {type === 'idea' && (
        <View style={styles.field}>
          <Text style={styles.label}>Ideia</Text>

          <ActivityTextInput
            accessibilityLabel="Conteúdo da ideia"
            style={[styles.input, styles.ideaInput]}
            value={content}
            onChangeText={(value) => change('content', value)}
            editable={!busy}
            placeholder="Escreva sua ideia..."
            placeholderTextColor={colors.muted}
            multiline
            textAlignVertical="top"
            autoCorrect={false}
            spellCheck={false}
            autoComplete="off"
            importantForAutofill="no"
            contextMenuHidden
          />
        </View>
      )}

      <AuthButton
        label="Continuar"
        disabled={!valid || busy}
        onPress={() =>
          onSubmit({
            name: name.trim(),
            description,
            content,
          })
        }
      />

      {draftStatus && (
        <Text accessibilityLiveRegion="polite" style={styles.label}>
          {draftStatus}
        </Text>
      )}
      <AuthMessage error message={error} />

      <AuthButton
        label={onDraftChange ? 'Voltar mantendo rascunho' : 'Cancelar'}
        secondary
        disabled={busy}
        onPress={onCancel}
      />

      {onDiscard &&
        (confirmDiscard ? (
          <>
            <Text style={styles.label}>Descartar este rascunho permanentemente?</Text>
            <AuthButton label="Confirmar descarte" disabled={busy} onPress={onDiscard} />
            <AuthButton
              label="Continuar escrevendo"
              secondary
              disabled={busy}
              onPress={() => setConfirmDiscard(false)}
            />
          </>
        ) : (
          <AuthButton
            label="Descartar rascunho"
            secondary
            disabled={busy}
            onPress={() => setConfirmDiscard(true)}
          />
        ))}
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  title: {
    fontFamily: theme.fonts.semibold,
    fontSize: theme.typography.title,
    color: colors.text,
  },
  field: {
    gap: theme.spacing.sm,
  },
  label: {
    fontFamily: theme.fonts.medium,
    fontSize: theme.typography.body,
    color: colors.text,
  },
  input: {
    minHeight: 160,
    padding: theme.spacing.md,
    backgroundColor: colors.surface,
    borderRadius: theme.radius.md,
    color: colors.text,
    fontFamily: theme.fonts.regular,
    fontSize: theme.typography.label,
    lineHeight: 24,
  },
  ideaInput: {
    minHeight: 240,
  },
});
