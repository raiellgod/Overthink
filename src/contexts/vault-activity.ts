import { createContext, useContext } from 'react';

export const VaultActivityContext = createContext<() => void>(() => {});

export function useVaultActivity() {
  return useContext(VaultActivityContext);
}
