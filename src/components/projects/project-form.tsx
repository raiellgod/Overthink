import { useState } from 'react';

import { StyleSheet, Text, View } from 'react-native';

import { AuthButton, AuthInput, AuthScreen } from '@/components/auth/auth-ui';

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
  onSubmit: (values: FormValues) => void;
  onCancel: () => void;
};

export function ProjectForm({ title, type, initialValues, onSubmit, onCancel }: ProjectFormProps) {
  const [name, setName] = useState(initialValues?.name ?? '');

  const [description, setDescription] = useState(initialValues?.description ?? '');

  const [content, setContent] = useState(initialValues?.content ?? '');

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
          onChangeText={setName}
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
            onChangeText={setDescription}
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
            onChangeText={setContent}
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
        disabled={!valid}
        onPress={() =>
          onSubmit({
            name: name.trim(),
            description,
            content,
          })
        }
      />

      <AuthButton label="Cancelar" secondary onPress={onCancel} />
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
