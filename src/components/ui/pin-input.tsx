import { useState } from 'react';
import { AppState, Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/constants/colors';
import { theme } from '@/constants/theme';
import { useVaultActivity } from '@/contexts/vault-activity';

type PinInputProps = {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  editable?: boolean;
};

const rows = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['Limpar', '0', 'Apagar'],
] as const;

// A PIN is not an account password. Keep its entry out of the Android
// native editable-text hierarchy so credential suggestions cannot interrupt it.
export function PinInput({ label, value, onChangeText, editable = true }: PinInputProps) {
  const [expanded, setExpanded] = useState(false);
  const registerActivity = useVaultActivity();
  const pin = value.replace(/\D/g, '').slice(0, 6);

  function change(key: string) {
    if (!editable || AppState.currentState !== 'active') return;

    const next =
      key === 'Limpar' ? '' : key === 'Apagar' ? pin.slice(0, -1) : (pin + key).slice(0, 6);
    registerActivity();
    onChangeText(next);
    if (next.length === 6) setExpanded(false);
  }

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${pin.length} de 6 dígitos preenchidos`}
        accessibilityHint="Abre ou fecha o teclado numérico protegido"
        accessibilityState={{ expanded: expanded && editable, disabled: !editable }}
        disabled={!editable}
        onPress={() => {
          if (AppState.currentState !== 'active') return;
          Keyboard.dismiss();
          registerActivity();
          setExpanded((current) => !current);
        }}
        style={[styles.input, !editable && styles.disabled]}
      >
        <Text style={styles.mask} importantForAccessibility="no">
          {pin.length ? '●'.repeat(pin.length) + '○'.repeat(6 - pin.length) : 'Toque para digitar'}
        </Text>
      </Pressable>
      {expanded && editable && (
        <View style={styles.keypad}>
          {rows.map((row) => (
            <View key={row[0]} style={styles.row}>
              {row.map((key) => {
                const disabled = key !== 'Apagar' && key !== 'Limpar' && pin.length >= 6;
                return (
                  <Pressable
                    key={key}
                    accessibilityRole="button"
                    accessibilityLabel={key === 'Apagar' ? 'Apagar último dígito' : key}
                    accessibilityState={{ disabled }}
                    disabled={disabled}
                    onPress={() => change(key)}
                    style={({ pressed }) => [styles.key, (pressed || disabled) && styles.disabled]}
                  >
                    <Text style={styles.keyText}>{key}</Text>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  label: { fontFamily: theme.fonts.regular, color: colors.text, fontSize: 14 },
  input: {
    minHeight: 52,
    backgroundColor: colors.surface,
    borderRadius: 12,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  mask: { color: colors.text, fontFamily: theme.fonts.regular, fontSize: 16 },
  keypad: { gap: 6 },
  row: { flexDirection: 'row', gap: 6 },
  key: {
    flex: 1,
    minHeight: 48,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderRadius: 10,
  },
  keyText: { color: colors.accent, fontFamily: theme.fonts.semibold, fontSize: 17 },
  disabled: { opacity: 0.5 },
});
