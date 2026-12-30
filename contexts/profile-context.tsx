import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useReducer, useState } from 'react';

import { demoConfig } from '@/config/demo';
import { defaultNotificationPreferences } from '@/data/profile';
import { backendConfig } from '@/config/backend';
import { authService, SignInError, SignInResult } from '@/services/auth-service';
import { ChildSummary, listChildren, loadPreferences, saveLanguage, savePreferences } from '@/services/live-player';
import { mockAuthService } from '@/services/mock-auth-service';
import { AppLanguage, MockSession, NotificationPreferenceKey, NotificationPreferences, SignInCredentials } from '@/types/profile';
import { readStoredValue, removeStoredValue, storageKeys, writeStoredValue } from '@/utils/app-storage';

interface ProfileState {
  readonly preferences: NotificationPreferences;
  readonly session: MockSession | null;
  readonly isAuthLoading: boolean;
  readonly selectedLanguage: AppLanguage;
}

type ProfileAction =
  | { readonly type: 'toggle-preference'; readonly key: NotificationPreferenceKey }
  | { readonly type: 'restore-settings'; readonly preferences: NotificationPreferences; readonly language: AppLanguage }
  | { readonly type: 'set-language'; readonly language: AppLanguage }
  | { readonly type: 'restore-session'; readonly session: MockSession | null }
  | { readonly type: 'sign-in'; readonly session: MockSession }
  | { readonly type: 'logout' }
  | { readonly type: 'reset-settings' };

interface ProfileContextValue extends ProfileState {
  togglePreference: (key: NotificationPreferenceKey) => void;
  setLanguage: (language: AppLanguage) => void;
  resetSettings: () => void;
  /** Demo account ID or (live) staff email, with a password. */
  signIn: (credentials: SignInCredentials) => Promise<SignInResult>;
  /** Live: sends a sign-in code to a registered parent phone number. */
  requestPhoneCode: (phone: string) => Promise<{ readonly ok: true } | { readonly error: SignInError }>;
  /** Live: signs in with the code sent to the phone. */
  verifyPhoneCode: (phone: string, code: string) => Promise<SignInResult>;
  logout: () => Promise<void>;
  readonly authMode: 'demo' | 'live';
  /** Live parents: every child linked to the account (decision D3). Empty for staff and demo builds. */
  readonly children: readonly ChildSummary[];
  /** Live parents: show another linked child's records across the app. */
  switchChild: (playerId: string) => Promise<void>;
  readonly isAuthenticated: boolean;
}

const initialState: ProfileState = {
  preferences: defaultNotificationPreferences,
  session: null,
  isAuthLoading: true,
  selectedLanguage: 'en',
};

function profileReducer(state: ProfileState, action: ProfileAction): ProfileState {
  switch (action.type) {
    case 'toggle-preference': return { ...state, preferences: { ...state.preferences, [action.key]: !state.preferences[action.key] } };
    case 'restore-settings': return { ...state, preferences: action.preferences, selectedLanguage: action.language };
    case 'set-language': return { ...state, selectedLanguage: action.language };
    case 'restore-session': return { ...state, session: action.session, isAuthLoading: false };
    case 'sign-in': return { ...state, session: action.session };
    case 'logout': return { ...state, session: null };
    case 'reset-settings': return { ...state, preferences: defaultNotificationPreferences, selectedLanguage: 'en' };
  }
}

const ProfileContext = createContext<ProfileContextValue | undefined>(undefined);

interface LegacyPlayerSession { readonly playerId: string; readonly signedInAt: string }
type StoredSession = MockSession | LegacyPlayerSession;

function isStoredSession(value: unknown): value is StoredSession {
  if (typeof value !== 'object' || value === null || !('signedInAt' in value) || typeof value.signedInAt !== 'string') return false;
  if ('playerId' in value) return typeof value.playerId === 'string';
  const validStringIds = (ids: unknown) => ids === undefined || (Array.isArray(ids) && ids.every((id) => typeof id === 'string'));
  return 'schemaVersion' in value && value.schemaVersion === 2 && 'userId' in value && typeof value.userId === 'string' && (!('profileId' in value) || value.profileId === undefined || typeof value.profileId === 'string') && (!('authUserId' in value) || value.authUserId === undefined || typeof value.authUserId === 'string') && 'role' in value && (value.role === 'player' || value.role === 'coach' || value.role === 'admin') && 'displayName' in value && typeof value.displayName === 'string' && 'academyId' in value && typeof value.academyId === 'string' && validStringIds('categoryIds' in value ? value.categoryIds : undefined) && validStringIds('assignedSquadIds' in value ? value.assignedSquadIds : undefined);
}

function migrateSession(session: StoredSession | null): MockSession | null {
  if (!session) return null;
  if ('playerId' in session) return { schemaVersion: 2, userId: session.playerId, profileId: mockAuthService.profileIdFor(session.playerId), role: 'player', displayName: demoConfig.player.name, academyId: 'gcc-chalissery', categoryIds: ['u13'], signedInAt: session.signedInAt };
  if (session.profileId || session.role === 'admin') return session;
  return { ...session, profileId: mockAuthService.profileIdFor(session.userId) };
}
function isPreferences(value: unknown): value is NotificationPreferences { return typeof value === 'object' && value !== null && ['trainingUpdates', 'progressFeedback', 'feeReminders', 'learningRecommendations', 'academyAnnouncements'].every((key) => key in value && typeof value[key as keyof typeof value] === 'boolean'); }
function isLanguage(value: unknown): value is AppLanguage { return value === 'en'; }

/**
 * Live mode restore. The cached app session is used straight away when it belongs to the auth
 * user still signed in on this device, so the app opens offline; it is then refreshed from the
 * backend. Without a cached copy the session is rebuilt, which needs a connection.
 */
async function restoreLiveSession(cached: MockSession | null): Promise<MockSession | null> {
  const authUserId = await authService.currentAuthUserId();
  if (!authUserId) {
    if (cached) await removeStoredValue(storageKeys.authSession);
    return null;
  }
  if (cached?.authUserId === authUserId) {
    void authService.rebuildSession().then((result) => {
      if ('session' in result) void writeStoredValue(storageKeys.authSession, result.session);
    });
    return cached;
  }
  const result = await authService.rebuildSession();
  if ('session' in result) {
    await writeStoredValue(storageKeys.authSession, result.session);
    return result.session;
  }
  return null;
}

export function ProfileProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(profileReducer, initialState);
  useEffect(() => {
    void Promise.all([
      readStoredValue(storageKeys.authSession, isStoredSession),
      readStoredValue(storageKeys.notificationSettings, isPreferences),
      readStoredValue(storageKeys.language, isLanguage),
    ]).then(([session, preferences, language]) => {
      dispatch({ type: 'restore-settings', preferences: preferences ?? defaultNotificationPreferences, language: language ?? 'en' });
      const migratedSession = migrateSession(session);
      if (authService.mode === 'demo') {
        if (migratedSession && migratedSession !== session) void writeStoredValue(storageKeys.authSession, migratedSession);
        dispatch({ type: 'restore-session', session: migratedSession });
        return;
      }
      void restoreLiveSession(migratedSession).then((restored) => dispatch({ type: 'restore-session', session: restored }));
    });
  }, []);

  // Live: the backend can end a session (expired or revoked); the app then returns to Sign In.
  useEffect(() => authService.onSignedOut(() => {
    void removeStoredValue(storageKeys.authSession);
    dispatch({ type: 'logout' });
  }), []);
  const togglePreference = useCallback((key: NotificationPreferenceKey) => {
    const next = { ...state.preferences, [key]: !state.preferences[key] };
    dispatch({ type: 'toggle-preference', key });
    void writeStoredValue(storageKeys.notificationSettings, next);
    if (backendConfig.isLive && state.session) void savePreferences(next).catch(() => undefined);
  }, [state.preferences, state.session]);
  const setLanguage = useCallback((language: AppLanguage) => {
    dispatch({ type: 'set-language', language }); void writeStoredValue(storageKeys.language, language);
    if (backendConfig.isLive && state.session) void saveLanguage(language).catch(() => undefined);
  }, [state.session]);

  // Live: settings and (for parents) the list of children belong to the account, so load them after sign-in.
  const [linkedChildren, setLinkedChildren] = useState<readonly ChildSummary[]>([]);
  const liveUser = backendConfig.isLive ? state.session?.authUserId ?? null : null;
  const liveRole = state.session?.role;
  useEffect(() => {
    if (!liveUser) { setLinkedChildren([]); return; }
    let active = true;
    void loadPreferences().then(({ preferences, language }) => {
      if (active && preferences) dispatch({ type: 'restore-settings', preferences, language: language ?? 'en' });
    }).catch(() => undefined);
    if (liveRole === 'player') void listChildren().then((found) => { if (active) setLinkedChildren(found); }).catch(() => undefined);
    return () => { active = false; };
  }, [liveRole, liveUser]);
  const switchChild = useCallback(async (playerId: string) => {
    const child = linkedChildren.find((item) => item.id === playerId);
    if (!child || !state.session) return;
    const next: MockSession = { ...state.session, userId: child.playerCode, profileId: child.id, categoryIds: [child.squadId] };
    await writeStoredValue(storageKeys.authSession, next);
    dispatch({ type: 'sign-in', session: next });
  }, [linkedChildren, state.session]);
  const resetSettings = useCallback(() => {
    dispatch({ type: 'reset-settings' });
    void writeStoredValue(storageKeys.notificationSettings, defaultNotificationPreferences);
    void writeStoredValue(storageKeys.language, 'en');
  }, []);
  const completeSignIn = useCallback(async (result: SignInResult) => {
    if ('session' in result) {
      await writeStoredValue(storageKeys.authSession, result.session);
      dispatch({ type: 'sign-in', session: result.session });
    }
    return result;
  }, []);
  const signIn = useCallback(async (credentials: SignInCredentials) => completeSignIn(await authService.signInWithPassword(credentials)), [completeSignIn]);
  const requestPhoneCode = useCallback((phone: string) => authService.requestPhoneCode(phone), []);
  const verifyPhoneCode = useCallback(async (phone: string, code: string) => completeSignIn(await authService.verifyPhoneCode(phone, code)), [completeSignIn]);
  const logout = useCallback(async () => {
    await authService.signOut();
    await removeStoredValue(storageKeys.authSession);
    dispatch({ type: 'logout' });
  }, []);
  const isAuthenticated = state.session !== null;
  const value = useMemo(() => ({ ...state, isAuthenticated, togglePreference, setLanguage, resetSettings, signIn, requestPhoneCode, verifyPhoneCode, logout, authMode: authService.mode, children: linkedChildren, switchChild }), [linkedChildren, switchChild, isAuthenticated, logout, requestPhoneCode, verifyPhoneCode, resetSettings, setLanguage, signIn, state, togglePreference]);
  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfile() {
  const context = useContext(ProfileContext);
  if (!context) throw new Error('useProfile must be used inside ProfileProvider');
  return context;
}
