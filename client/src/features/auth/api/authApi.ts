import {
  getAuth,
  callbackUrl,
  recoveryUrl,
  verificationUrl,
} from '@/lib/supabase';
import type { Credentials } from '../schemas/auth';

export const authApi = {
  async signIn(credentials: Credentials) {
    const { error } = await getAuth().signInWithPassword(credentials);
    if (error?.code === 'email_not_confirmed') return 'unconfirmed';
    if (error) throw error;
    return 'signed-in';
  },
  async signUp({ email, password }: Credentials) {
    const { error } = await getAuth().signUp({
      email,
      password,
      options: { emailRedirectTo: verificationUrl() },
    });
    if (error) throw error;
  },
  async resend(email: string) {
    const { error } = await getAuth().resend({
      type: 'signup',
      email,
      options: { emailRedirectTo: verificationUrl() },
    });
    if (error) throw error;
  },
  async requestReset(email: string) {
    const { error } = await getAuth().resetPasswordForEmail(email, {
      redirectTo: recoveryUrl(),
    });
    if (error) throw error;
  },
  async changePassword(password: string) {
    const { error } = await getAuth().updateUser({ password });
    if (error) throw error;
  },
  async google() {
    const { error } = await getAuth().signInWithOAuth({
      provider: 'google',
      options: { redirectTo: callbackUrl() },
    });
    if (error) throw error;
  },
};
