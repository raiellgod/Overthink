import type { Session, User } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';

import { recoveryStorage } from '@/lib/recovery-storage';
import { supabase } from '@/lib/supabase';
import { authService } from '@/services/auth.service';
import { sessionSecurityService } from '@/services/session-security.service';

type AuthContextValue = {
  session: Session | null;
  user: User | null;
  loading: boolean;
  error: boolean;
  recoveryPending: boolean;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [recoveryPending, setRecoveryPending] = useState(true);

  useEffect(() => {
    let mounted = true;
    let initialized = false;
    let revision = 0;

    async function applySession(nextSession: Session | null, currentRevision: number) {
      try {
        const pending = await recoveryStorage.isPending();

        if (!mounted || currentRevision !== revision) return;

        setRecoveryPending(pending);
        setSession(nextSession);
        setError(false);
        setLoading(false);
      } catch {
        if (!mounted || currentRevision !== revision) return;

        setSession(null);
        setRecoveryPending(true);
        setError(true);
        setLoading(false);
      }
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted || !initialized) return;

      const currentRevision = ++revision;

      setRecoveryPending(true);

      void applySession(nextSession, currentRevision);
    });

    async function initialize() {
      try {
        await sessionSecurityService.validateRestoredSession();

        if (!mounted) return;

        initialized = true;

        const currentRevision = ++revision;

        const { data, error: sessionError } = await supabase.auth.getSession();

        if (sessionError) throw sessionError;

        await applySession(data.session, currentRevision);
      } catch {
        if (!mounted) return;

        revision += 1;
        initialized = false;

        setSession(null);
        setRecoveryPending(true);
        setError(true);
        setLoading(false);
      }
    }

    void initialize();

    return () => {
      mounted = false;
      revision += 1;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') return;

    function updateRefresh(state: string | null | undefined) {
      if (state === 'active') {
        void supabase.auth.startAutoRefresh();
      } else {
        void supabase.auth.stopAutoRefresh();
      }
    }

    updateRefresh(AppState.currentState);

    const subscription = AppState.addEventListener('change', updateRefresh);

    return () => {
      subscription.remove();
      void supabase.auth.stopAutoRefresh();
    };
  }, []);

  async function signOut() {
    await authService.signOut();
    await recoveryStorage.clear();

    setSession(null);
    setRecoveryPending(false);
  }

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        loading,
        error,
        recoveryPending,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth deve ser utilizado dentro do AuthProvider.');
  }

  return context;
}
