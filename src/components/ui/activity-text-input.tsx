import { TextInput, type TextInputProps } from 'react-native';
import { useVaultActivity } from '@/contexts/vault-activity';

export function ActivityTextInput({ onChangeText, ...props }: TextInputProps) {
  const registerActivity = useVaultActivity();

  return (
    <TextInput
      {...props}
      onChangeText={(value) => {
        registerActivity();
        onChangeText?.(value);
      }}
    />
  );
}
