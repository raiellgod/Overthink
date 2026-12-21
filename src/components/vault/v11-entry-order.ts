import type { VaultEntry } from '@/services/v11-vault.service';

export const vaultSortOptions = [
  { value: 'updated_desc', label: 'Modificação: recentes' },
  { value: 'updated_asc', label: 'Modificação: antigas' },
  { value: 'created_desc', label: 'Criação: recentes' },
  { value: 'created_asc', label: 'Criação: antigas' },
] as const;

export type VaultSort = (typeof vaultSortOptions)[number]['value'];

// Postgres provides microseconds; Date.parse preserves only milliseconds.
function subMilliseconds(value: string) {
  return Number((value.match(/\.(\d+)/)?.[1] ?? '').padEnd(6, '0').slice(3, 6));
}

export function visibleVaultEntries(
  entries: readonly VaultEntry[],
  folder: string | null,
  favoritesOnly: boolean,
  sort: VaultSort,
) {
  const key = sort.startsWith('created') ? 'created_at' : 'updated_at';
  const direction = sort.endsWith('asc') ? 1 : -1;
  return entries
    .filter((entry) => entry.folder_id === folder && (!favoritesOnly || entry.favorite))
    .sort((a, b) => {
      const difference =
        Date.parse(a[key]) - Date.parse(b[key]) ||
        subMilliseconds(a[key]) - subMilliseconds(b[key]);
      return difference * direction || a.id.localeCompare(b.id);
    });
}
