import { backendConfig, isBackendConfigured } from '@/config/backend';
import { mockAuthService } from '@/services/mock-auth-service';
import { getSupabase } from '@/services/supabase';
import { MockSession, SignInCredentials, UserRole } from '@/types/profile';

export type SignInError = 'invalid' | 'network' | 'no-profile' | 'not-configured' | 'rate-limited';
export type SignInResult = { readonly session: MockSession } | { readonly error: SignInError };

/**
 * Sign-in for both data modes. Screens and ProfileProvider call this interface only.
 *
 * Demo: the fixed demo accounts (services/mock-auth-service.ts).
 * Live: Supabase Auth. Staff sign in with email and password; parents with a phone code
 * (decisions D1, D2). The app session is built from the user's `profiles` row.
 */
export interface AuthService {
  readonly mode: 'demo' | 'live';
  signInWithPassword(credentials: SignInCredentials): Promise<SignInResult>;
  requestPhoneCode(phone: string): Promise<{ readonly ok: true } | { readonly error: SignInError }>;
  verifyPhoneCode(phone: string, code: string): Promise<SignInResult>;
  /** Live: the auth user signed in on this device, or null. Reads local storage only. */
  currentAuthUserId(): Promise<string | null>;
  /** Live: rebuilds the app session from the backend for the signed-in user. */
  rebuildSession(): Promise<SignInResult>;
  signOut(): Promise<void>;
  /** Live: called when the backend ends the session (expired or revoked). Returns an unsubscribe. */
  onSignedOut(callback: () => void): () => void;
}

/** Indian mobile numbers in E.164: 98460 31712 → +919846031712. Returns null if not a phone number. */
export function normalizeIndianPhone(input: string): string | null {
  const digits = input.replace(/\D/g, '');
  if (/^[6-9]\d{9}$/.test(digits)) return `+91${digits}`;
  if (/^91[6-9]\d{9}$/.test(digits)) return `+${digits}`;
  return null;
}

export function isEmail(input: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.trim());
}

const roleForApp: Readonly<Record<string, UserRole>> = { owner: 'admin', admin: 'admin', coach: 'coach', parent: 'player' };

/**
 * Phase 3 bridge: screens still read the demo academy data, so the live account is matched to
 * its demo record through the shared player and staff codes. Removed in Phase 4, when screens
 * read live data by database ID.
 */
const demoProfileByCode: Readonly<Record<string, string>> = { 'GCC-U13-024': 'player-ayaan', 'GCC-COACH-001': 'coach-sandeep', 'GCC-COACH-003': 'coach-ramshad' };

function toError(error: unknown): SignInError {
  const status = typeof error === 'object' && error !== null && 'status' in error ? Number((error as { status: unknown }).status) : 0;
  if (status === 429) return 'rate-limited';
  if (status === 400 || status === 401 || status === 403 || status === 422) return 'invalid';
  return 'network';
}

async function buildLiveSession(): Promise<SignInResult> {
  const supabase = getSupabase();
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) return { error: toError(userError) };
  const authUserId = userData.user.id;
  const { data: profile, error } = await supabase.from('profiles').select('role, display_name, staff_code, academy_id').eq('id', authUserId).maybeSingle();
  if (error) return { error: 'network' };
  if (!profile) return { error: 'no-profile' };
  const role = roleForApp[profile.role];
  const base = { schemaVersion: 2 as const, authUserId, role, displayName: profile.display_name, academyId: profile.academy_id, signedInAt: new Date().toISOString() };

  if (role === 'player') {
    // A parent signs in for their children; the first child opens by default (decision D3).
    const { data: children, error: childError } = await supabase.from('players').select('player_code, squads(code)').order('player_code').limit(1);
    if (childError) return { error: 'network' };
    const child = children?.[0];
    if (!child) return { error: 'no-profile' };
    return { session: { ...base, userId: child.player_code, profileId: demoProfileByCode[child.player_code] ?? child.player_code, categoryIds: child.squads ? [child.squads.code] : [] } };
  }
  const code = profile.staff_code ?? authUserId;
  return { session: { ...base, userId: code, profileId: demoProfileByCode[code] ?? code } };
}

const liveAuthService: AuthService = {
  mode: 'live',
  async signInWithPassword({ identifier, password }) {
    if (!isBackendConfigured()) return { error: 'not-configured' };
    try {
      const { error } = await getSupabase().auth.signInWithPassword({ email: identifier.trim().toLowerCase(), password });
      if (error) return { error: toError(error) };
      return await buildLiveSession();
    } catch {
      return { error: 'network' };
    }
  },
  async requestPhoneCode(phone) {
    if (!isBackendConfigured()) return { error: 'not-configured' };
    try {
      // Accounts are created by the academy office; a phone code never creates a new account.
      const { error } = await getSupabase().auth.signInWithOtp({ phone, options: { shouldCreateUser: false } });
      return error ? { error: toError(error) } : { ok: true };
    } catch {
      return { error: 'network' };
    }
  },
  async verifyPhoneCode(phone, code) {
    if (!isBackendConfigured()) return { error: 'not-configured' };
    try {
      const { error } = await getSupabase().auth.verifyOtp({ phone, token: code.trim(), type: 'sms' });
      if (error) return { error: toError(error) };
      return await buildLiveSession();
    } catch {
      return { error: 'network' };
    }
  },
  async currentAuthUserId() {
    if (!isBackendConfigured()) return null;
    try {
      const { data } = await getSupabase().auth.getSession();
      return data.session?.user.id ?? null;
    } catch {
      return null;
    }
  },
  async rebuildSession() {
    try { return await buildLiveSession(); } catch { return { error: 'network' }; }
  },
  async signOut() {
    try { await getSupabase().auth.signOut(); } catch { /* the local session is cleared regardless */ }
  },
  onSignedOut(callback) {
    if (!isBackendConfigured()) return () => undefined;
    const { data } = getSupabase().auth.onAuthStateChange((event) => { if (event === 'SIGNED_OUT') callback(); });
    return () => data.subscription.unsubscribe();
  },
};

const demoAuthService: AuthService = {
  mode: 'demo',
  async signInWithPassword(credentials) {
    const session = await mockAuthService.signIn(credentials);
    return session ? { session } : { error: 'invalid' };
  },
  async requestPhoneCode() { return { error: 'invalid' }; },
  async verifyPhoneCode() { return { error: 'invalid' }; },
  async currentAuthUserId() { return null; },
  async rebuildSession() { return { error: 'invalid' }; },
  async signOut() { /* nothing beyond clearing the stored session */ },
  onSignedOut() { return () => undefined; },
};

export const authService: AuthService = backendConfig.isLive ? liveAuthService : demoAuthService;
