import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const supabase = url && key ? createClient<Database>(url, key) : null;
export const callbackUrl = () =>
  new URL('/auth/callback', window.location.origin).href;
export const verificationUrl = () =>
  new URL('/auth/verify', window.location.origin).href;
export const recoveryUrl = () =>
  new URL('/reset-password', window.location.origin).href;

export function getAuth() {
  if (!supabase) throw new Error('Missing Supabase configuration');
  return supabase.auth;
}
