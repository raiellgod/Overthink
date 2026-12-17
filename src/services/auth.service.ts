import * as WebBrowser from 'expo-web-browser';

import { supabase } from '@/lib/supabase';
import { assertPkceCrypto } from '@/lib/pkce';
import { sessionSecurityService } from '@/services/session-security.service';

const AUTH_REDIRECT_URL = 'overthink://auth/callback';

export const authService = {
  async signIn(email: string, password: string) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) throw error;

    return data;
  },

  async signUp(email: string, password: string) {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
    });

    if (error) throw error;

    return data;
  },

  async verifyEmailCode(email: string, token: string) {
    const { data, error } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: token.trim(),
      type: 'email',
    });

    if (error) throw error;

    return data;
  },

  async resendConfirmation(email: string) {
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim(),
    });

    if (error) throw error;
  },

  async requestPasswordReset(email: string) {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim());

    if (error) throw error;
  },

  async verifyRecoveryCode(email: string, token: string) {
    await sessionSecurityService.beginRecovery();

    const { data, error } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: token.trim(),
      type: 'recovery',
    });

    if (error) throw error;

    return data;
  },

  async updatePassword(password: string) {
    const { error } = await supabase.auth.updateUser({
      password,
    });

    if (error) throw error;
  },

  async signOut() {
    const { error } = await supabase.auth.signOut({
      scope: 'local',
    });

    if (error) throw error;
  },

  async exchangeAuthCode(code: string) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) throw error;

    return data;
  },

  async signInWithGoogle() {
    assertPkceCrypto();

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: AUTH_REDIRECT_URL,
        skipBrowserRedirect: true,
      },
    });

    if (error) throw error;

    if (!data.url) {
      throw new Error('Não foi possível iniciar a autenticação.');
    }

    const authorizationUrl = new URL(data.url);

    const challengeMethod = authorizationUrl.searchParams
      .get('code_challenge_method')
      ?.toLowerCase();

    const challenge = authorizationUrl.searchParams.get('code_challenge');

    if (challengeMethod !== 's256' || !challenge || !/^[A-Za-z0-9_-]{43}$/.test(challenge)) {
      throw new Error('Não foi possível estabelecer uma autenticação segura.');
    }

    const result = await WebBrowser.openAuthSessionAsync(data.url, AUTH_REDIRECT_URL);

    if (result.type === 'success') {
      return result.url;
    }

    return null;
  },
};
