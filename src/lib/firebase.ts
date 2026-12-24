'use client';

import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const firebaseDb = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const firebaseAuth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: { providerId?: string | null; email?: string | null }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const u = firebaseAuth.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: u?.uid,
      email: u?.email,
      emailVerified: u?.emailVerified,
      isAnonymous: u?.isAnonymous,
      tenantId: u?.tenantId,
      providerInfo:
        u?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) || [],
    },
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function getFirebaseErrorCode(err: unknown): string {
  return typeof err === 'object' && err !== null && 'code' in err
    ? String((err as { code?: unknown }).code)
    : '';
}

function mapPasswordAuthError(err: unknown): string {
  const code = getFirebaseErrorCode(err);
  if (
    code === 'auth/operation-not-allowed' ||
    (err instanceof Error && err.message.includes('PASSWORD_LOGIN_DISABLED'))
  ) {
    return 'Email/Password sign-in is not enabled yet in Firebase Console. Enable Email/Password under Authentication → Sign-in method.';
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return 'Invalid email or password.';
  }
  if (code === 'auth/invalid-email') {
    return 'Please enter a valid email address.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many attempts. Wait a minute and try again.';
  }
  if (code === 'auth/user-disabled') {
    return 'This account has been disabled.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'This domain is not yet authorized in Firebase Auth. Wait ~60 seconds and reload.';
  }
  return err instanceof Error ? err.message : 'Unable to sign in.';
}

export async function signInWithGooglePopup(): Promise<
  | { ok: true; uid: string }
  | { ok: false; needsBrowserTab: boolean; message: string }
> {
  if (typeof window !== 'undefined') {
    const standaloneUrl = new URL(window.location.href);
    if (standaloneUrl.hostname === '127.0.0.1') {
      standaloneUrl.hostname = 'localhost';
      window.location.replace(standaloneUrl.toString());
      return { ok: false, needsBrowserTab: false, message: 'Redirecting to localhost...' };
    }
    if (window.self !== window.top) {
      return {
        ok: false,
        needsBrowserTab: true,
        message: 'Open in a browser tab to sign in with Google.',
      };
    }
  }

  try {
    const cred = await signInWithPopup(firebaseAuth, new GoogleAuthProvider());
    return { ok: true, uid: cred.user.uid };
  } catch (err: unknown) {
    const code = getFirebaseErrorCode(err);
    if (code === 'auth/unauthorized-domain') {
      return {
        ok: false,
        needsBrowserTab: false,
        message:
          'This domain was just authorized in Firebase Auth — wait ~60 seconds, reload the page, and try Google Sign-In again.',
      };
    }
    if (code === 'auth/popup-blocked') {
      return {
        ok: false,
        needsBrowserTab: true,
        message: 'Sign-in popup blocked — allow popups or open in a new browser tab to continue.',
      };
    }
    if (
      code === 'auth/popup-closed-by-user' ||
      code === 'auth/cancelled-popup-request'
    ) {
      return {
        ok: false,
        needsBrowserTab: false,
        message: 'Google Sign-In window was closed before completing.',
      };
    }
    return {
      ok: false,
      needsBrowserTab: false,
      message: err instanceof Error ? err.message : 'Unable to sign in with Google.',
    };
  }
}

export async function signInWithEmailPassword(
  email: string,
  password: string
): Promise<{ ok: true; uid: string } | { ok: false; message: string }> {
  const cleanEmail = email.trim();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return { ok: false, message: 'Please enter a valid email address.' };
  }
  if (!password) {
    return { ok: false, message: 'Please enter your password.' };
  }
  try {
    const cred = await signInWithEmailAndPassword(firebaseAuth, cleanEmail, password);
    return { ok: true, uid: cred.user.uid };
  } catch (err: unknown) {
    return { ok: false, message: mapPasswordAuthError(err) };
  }
}

export async function sendFounderPasswordReset(
  email: string
): Promise<{ ok: true } | { ok: false; message: string }> {
  const cleanEmail = email.trim();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return {
      ok: false,
      message: 'Enter your email address above first to receive a password reset link.',
    };
  }
  try {
    await sendPasswordResetEmail(firebaseAuth, cleanEmail);
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, message: mapPasswordAuthError(err) };
  }
}

export async function sendCurrentUserVerification(): Promise<
  { ok: true } | { ok: false; message: string }
> {
  const user = firebaseAuth.currentUser;
  if (!user) {
    return { ok: false, message: 'No signed-in user found.' };
  }
  try {
    await sendEmailVerification(user);
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, message: mapPasswordAuthError(err) };
  }
}

export async function connectGoogleWorkspaceWithPopup(
  scope: 'all' | 'calendar' | 'gmail' = 'all'
): Promise<
  | { ok: true; accessToken: string; email: string }
  | { ok: false; needsBrowserTab: boolean; message: string }
> {
  if (typeof window !== 'undefined') {
    const standaloneUrl = new URL(window.location.href);
    if (standaloneUrl.hostname === '127.0.0.1') {
      standaloneUrl.hostname = 'localhost';
      window.location.replace(standaloneUrl.toString());
      return {
        ok: false,
        needsBrowserTab: false,
        message: 'Redirecting to localhost...',
      };
    }
    if (window.self !== window.top) {
      return {
        ok: false,
        needsBrowserTab: true,
        message: 'Open in a new browser tab to authorize your Google account.',
      };
    }
  }

  try {
    const provider = new GoogleAuthProvider();
    provider.addScope('https://www.googleapis.com/auth/userinfo.email');
    if (scope === 'all' || scope === 'calendar') {
      provider.addScope('https://www.googleapis.com/auth/calendar');
      provider.addScope('https://www.googleapis.com/auth/calendar.events');
      provider.addScope('https://www.googleapis.com/auth/calendar.readonly');
    }
    if (scope === 'all' || scope === 'gmail') {
      provider.addScope('https://www.googleapis.com/auth/gmail.send');
      provider.addScope('https://www.googleapis.com/auth/gmail.readonly');
    }
    provider.setCustomParameters({ prompt: 'consent select_account' });

    const cred = await signInWithPopup(firebaseAuth, provider);
    const oauthCred = GoogleAuthProvider.credentialFromResult(cred);
    const accessToken = oauthCred?.accessToken || '';
    const email = cred.user.email || '';

    if (!accessToken) {
      return {
        ok: false,
        needsBrowserTab: false,
        message:
          'Google sign-in succeeded, but no Workspace access token was returned. Please grant Calendar/Gmail permissions and try again.',
      };
    }

    return { ok: true, accessToken, email };
  } catch (err: unknown) {
    const code = getFirebaseErrorCode(err);
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/popup-closed-by-user' ||
      code === 'auth/cancelled-popup-request' ||
      code === 'auth/unauthorized-domain'
    ) {
      return {
        ok: false,
        needsBrowserTab: code !== 'auth/unauthorized-domain',
        message:
          code === 'auth/unauthorized-domain'
            ? 'This domain needs to be authorized in Firebase Auth, or wait ~60s and reload.'
            : 'Google authorization popup was blocked or closed — please allow popups or open in a browser tab.',
      };
    }
    return {
      ok: false,
      needsBrowserTab: false,
      message:
        err instanceof Error
          ? err.message
          : 'Unable to authorize your Google account.',
    };
  }
}

export async function signOutFirebase(): Promise<void> {
  await signOut(firebaseAuth);
}
