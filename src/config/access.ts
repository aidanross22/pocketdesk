import type { User } from 'firebase/auth';

export const FOUNDER_EMAIL = 'direct.aidanross@gmail.com';

export function isFounderUser(user: User | null | undefined): boolean {
  if (!user || !user.email) return false;
  return (
    user.email.toLowerCase() === FOUNDER_EMAIL.toLowerCase() &&
    user.emailVerified === true
  );
}

export function generateClientAccessToken(): string {
  return `pd_${Math.random().toString(36).slice(2, 10)}${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}
