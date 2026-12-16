import { recoveryStorage } from '@/lib/recovery-storage';
import { supabase } from '@/lib/supabase';

export const sessionSecurityService = {
  async validateRestoredSession(): Promise<void> {
    const pending = await recoveryStorage.isPending();

    if (!pending) return;

    const { error } = await supabase.auth.signOut({
      scope: 'local',
    });

    if (error) throw error;

    await recoveryStorage.clear();
  },

  async beginRecovery(): Promise<void> {
    await recoveryStorage.markPending();
  },

  async finishRecovery(): Promise<void> {
    const { error } = await supabase.auth.signOut({
      scope: 'global',
    });

    if (error) throw error;

    await recoveryStorage.clear();
  },

  async cancelRecovery(): Promise<void> {
    const { error } = await supabase.auth.signOut({
      scope: 'local',
    });

    if (error) throw error;

    await recoveryStorage.clear();
  },
};
