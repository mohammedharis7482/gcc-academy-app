import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useReducer } from 'react';

import { demoConfig } from '@/config/demo';
import { defaultNotificationPreferences } from '@/data/profile';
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
  signIn: (credentials: SignInCredentials) => Promise<MockSession | null>;
  logout: () => Promise<void>;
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
  return 'schemaVersion' in value && value.schemaVersion === 2 && 'userId' in value && typeof value.userId === 'string' && (!('profileId' in value) || value.profileId === undefined || typeof value.profileId === 'string') && 'role' in value && (value.role === 'player' || value.role === 'coach' || value.role === 'admin') && 'displayName' in value && typeof value.displayName === 'string' && 'academyId' in value && typeof value.academyId === 'string' && validStringIds('categoryIds' in value ? value.categoryIds : undefined) && validStringIds('assignedSquadIds' in value ? value.assignedSquadIds : undefined);
}

function migrateSession(session: StoredSession | null): MockSession | null {
  if (!session) return null;
  if ('playerId' in session) return { schemaVersion: 2, userId: session.playerId, profileId: mockAuthService.profileIdFor(session.playerId), role: 'player', displayName: demoConfig.player.name, academyId: 'gcc-chalissery', categoryIds: ['u13'], signedInAt: session.signedInAt };
  if (session.profileId || session.role === 'admin') return session;
  return { ...session, profileId: mockAuthService.profileIdFor(session.userId) };
}
function isPreferences(value: unknown): value is NotificationPreferences { return typeof value === 'object' && value !== null && ['trainingUpdates', 'progressFeedback', 'feeReminders', 'learningRecommendations', 'academyAnnouncements'].every((key) => key in value && typeof value[key as keyof typeof value] === 'boolean'); }
function isLanguage(value: unknown): value is AppLanguage { return value === 'en'; }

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
      if (migratedSession && migratedSession !== session) void writeStoredValue(storageKeys.authSession, migratedSession);
      dispatch({ type: 'restore-session', session: migratedSession });
    });
  }, []);
  const togglePreference = useCallback((key: NotificationPreferenceKey) => {
    const next = { ...state.preferences, [key]: !state.preferences[key] };
    dispatch({ type: 'toggle-preference', key });
    void writeStoredValue(storageKeys.notificationSettings, next);
  }, [state.preferences]);
  const setLanguage = useCallback((language: AppLanguage) => { dispatch({ type: 'set-language', language }); void writeStoredValue(storageKeys.language, language); }, []);
  const resetSettings = useCallback(() => {
    dispatch({ type: 'reset-settings' });
    void writeStoredValue(storageKeys.notificationSettings, defaultNotificationPreferences);
    void writeStoredValue(storageKeys.language, 'en');
  }, []);
  const signIn = useCallback(async (credentials: SignInCredentials) => {
    const session = await mockAuthService.signIn(credentials);
    if (!session) return null;
    await writeStoredValue(storageKeys.authSession, session);
    dispatch({ type: 'sign-in', session });
    return session;
  }, []);
  const logout = useCallback(async () => { await removeStoredValue(storageKeys.authSession); dispatch({ type: 'logout' }); }, []);
  const isAuthenticated = state.session !== null;
  const value = useMemo(() => ({ ...state, isAuthenticated, togglePreference, setLanguage, resetSettings, signIn, logout }), [isAuthenticated, logout, resetSettings, setLanguage, signIn, state, togglePreference]);
  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfile() {
  const context = useContext(ProfileContext);
  if (!context) throw new Error('useProfile must be used inside ProfileProvider');
  return context;
}
