import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
  signOut,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

// Initialize Firebase App safely (singleton)
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

// Provider with required Google Workspace scopes
const provider = new GoogleAuthProvider();
provider.addScope('https://www.googleapis.com/auth/gmail.modify');
provider.addScope('https://www.googleapis.com/auth/calendar.events');
// Prompt user to select account when needed
provider.setCustomParameters({
  prompt: 'select_account',
  access_type: 'offline',
});

export interface ConnectedGoogleAccount {
  id: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: 'personal' | 'university';
  connectedAt: string;
}

// In-memory token storage (MANDATORY: DO NOT store access token in localStorage or sessionStorage)
let cachedAccessToken: string | null = null;
const accountTokensInMemory = new Map<string, string>(); // key: role ('personal' | 'university') or email
let isSigningIn = false;

// Store connected account metadata in memory and light local storage (no tokens!)
const ACCOUNTS_METADATA_KEY = 'aura_connected_google_accounts_meta';

function getStoredAccountMetadata(): ConnectedGoogleAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_METADATA_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveAccountMetadata(accounts: ConnectedGoogleAccount[]) {
  try {
    localStorage.setItem(ACCOUNTS_METADATA_KEY, JSON.stringify(accounts));
  } catch {}
}

export const getConnectedAccounts = (): ConnectedGoogleAccount[] => {
  return getStoredAccountMetadata();
};

export const hasTokenForRole = (role: 'personal' | 'university'): boolean => {
  return accountTokensInMemory.has(role) || (role === 'personal' && cachedAccessToken !== null);
};

export const getAccessToken = (role: 'personal' | 'university' = 'personal'): string | null => {
  if (accountTokensInMemory.has(role)) {
    return accountTokensInMemory.get(role)!;
  }
  return cachedAccessToken;
};

export const setAccessTokenInMemory = (token: string, role: 'personal' | 'university' = 'personal') => {
  cachedAccessToken = token;
  accountTokensInMemory.set(role, token);
};

// Initialize auth state listener
export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        if (onAuthFailure) onAuthFailure();
      }
    } else {
      cachedAccessToken = null;
      accountTokensInMemory.clear();
      if (onAuthFailure) onAuthFailure();
    }
  });
};

/**
 * Sign in with Google Popup and obtain access token
 */
export const googleSignIn = async (
  role: 'personal' | 'university' = 'personal'
): Promise<{ user: User; accessToken: string; role: 'personal' | 'university' } | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to get access token from Firebase Auth credential');
    }

    const token = credential.accessToken;
    cachedAccessToken = token;
    accountTokensInMemory.set(role, token);
    if (result.user.email) {
      accountTokensInMemory.set(result.user.email.toLowerCase(), token);
    }

    // Update account metadata
    const existing = getStoredAccountMetadata().filter((a) => a.role !== role);
    const newAccount: ConnectedGoogleAccount = {
      id: result.user.uid,
      email: result.user.email || 'user@gmail.com',
      displayName: result.user.displayName || (role === 'university' ? 'University Account' : 'Personal Account'),
      photoURL: result.user.photoURL || undefined,
      role,
      connectedAt: new Date().toISOString(),
    };
    existing.push(newAccount);
    saveAccountMetadata(existing);

    return { user: result.user, accessToken: token, role };
  } catch (error: any) {
    console.error('[GOOGLE_SIGN_IN_ERROR]', error);
    throw error;
  } finally {
    isSigningIn = false;
  }
};

/**
 * Disconnect an account
 */
export const disconnectGoogleAccount = async (role: 'personal' | 'university') => {
  accountTokensInMemory.delete(role);
  if (role === 'personal') {
    cachedAccessToken = null;
  }
  const accounts = getStoredAccountMetadata().filter((a) => a.role !== role);
  saveAccountMetadata(accounts);
  if (accounts.length === 0) {
    await signOut(auth);
  }
};

export const logoutAllGoogle = async () => {
  await signOut(auth);
  cachedAccessToken = null;
  accountTokensInMemory.clear();
  localStorage.removeItem(ACCOUNTS_METADATA_KEY);
};
