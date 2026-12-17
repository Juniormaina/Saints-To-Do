import type { CookieOptions } from 'express';
import { env } from '../../config/env';

export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const sessionCookieName =
  env.NODE_ENV === 'production' ? '__Host-session' : 'session';

/** Returns the attributes used when issuing the session cookie. */
export function sessionCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TTL_MS,
  };
}

/** Returns matching attributes for clearing the session cookie. */
export function clearSessionCookieOptions(): CookieOptions {
  const { maxAge: _maxAge, ...options } = sessionCookieOptions();
  return options;
}
