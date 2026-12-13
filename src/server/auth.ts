import type { NextFunction, Request, Response } from 'express';
import { and, eq, gt } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { sessions, users } from '../db/schema.ts';
import { generateRandomToken } from './security.ts';

export interface AuthUser {
  id: number;
  uid: string;
  name: string;
  email: string;
  image: string | null;
  provider: string;
  emailVerified: boolean;
  role: string;
}

export interface AuthRequest extends Request {
  authUser?: AuthUser;
}

export const SESSION_COOKIE_NAME = 'islam_script_session';

export function getAdminEmail(): string {
  return (process.env['ADMIN_EMAIL'] || 'mohammedalamrani@gmail.com').trim().toLowerCase();
}

export function setSessionCookie(res: Response, sessionId: string, rememberMe: boolean): void {
  const maxAge = rememberMe ? 30 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
  res.cookie(SESSION_COOKIE_NAME, sessionId, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    path: '/',
    maxAge,
  });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    path: '/',
  });
}

export async function createDbSession(userId: number, rememberMe: boolean): Promise<string> {
  const sessionId = generateRandomToken(32);
  const ttlMs = rememberMe ? 30 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
  const expiresAt = new Date(Date.now() + ttlMs);

  await db.insert(sessions).values({
    id: sessionId,
    userId,
    rememberMe,
    expiresAt,
  });

  return sessionId;
}

export async function upsertGoogleUser(decoded: {
  uid: string;
  email?: string;
  name?: string;
  picture?: string;
  email_verified?: boolean;
}): Promise<AuthUser> {
  const email = (decoded.email || '').trim().toLowerCase();
  if (!email) {
    throw new Error('Google account has no verified email address.');
  }

  const isAdminEmail = email === getAdminEmail() && decoded.email_verified !== false;
  const displayName = decoded.name || email.split('@')[0] || 'Reader';
  const avatar = decoded.picture || null;

  // Check if user exists by email first (link Google account instead of duplicating)
  const existing = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (existing[0]) {
    const u = existing[0];
    const nextRole = isAdminEmail ? 'admin' : u.role;
    const updated = await db
      .update(users)
      .set({
        uid: decoded.uid,
        googleId: decoded.uid,
        image: u.image || avatar,
        name: u.name || displayName,
        emailVerified: true,
        role: nextRole,
        updatedAt: new Date(),
      })
      .where(eq(users.id, u.id))
      .returning();
    const row = updated[0]!;
    return {
      id: row.id,
      uid: row.uid,
      name: row.name,
      email: row.email,
      image: row.image,
      provider: row.provider,
      emailVerified: row.emailVerified,
      role: row.role,
    };
  }

  const inserted = await db
    .insert(users)
    .values({
      uid: decoded.uid,
      name: displayName,
      email,
      image: avatar,
      provider: 'google',
      googleId: decoded.uid,
      emailVerified: true,
      role: isAdminEmail ? 'admin' : 'user',
    })
    .onConflictDoUpdate({
      target: users.uid,
      set: {
        email,
        name: displayName,
        image: avatar,
        emailVerified: true,
        role: isAdminEmail ? 'admin' : 'user',
        updatedAt: new Date(),
      },
    })
    .returning();

  const row = inserted[0]!;
  return {
    id: row.id,
    uid: row.uid,
    name: row.name,
    email: row.email,
    image: row.image,
    provider: row.provider,
    emailVerified: row.emailVerified,
    role: row.role,
  };
}

export async function resolveAuthUser(req: AuthRequest, _res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice('Bearer '.length).trim();
      if (token) {
        try {
          const decoded = await adminAuth.verifyIdToken(token);
          req.authUser = await upsertGoogleUser(decoded);
          next();
          return;
        } catch {
          // Fall through to cookie check if Bearer token was not a Firebase ID token
        }
      }
    }

    const sessionId = req.cookies?.[SESSION_COOKIE_NAME];
    if (typeof sessionId === 'string' && sessionId.length > 0) {
      const rows = await db
        .select({
          user: users,
          session: sessions,
        })
        .from(sessions)
        .innerJoin(users, eq(sessions.userId, users.id))
        .where(and(eq(sessions.id, sessionId), gt(sessions.expiresAt, new Date())))
        .limit(1);

      if (rows[0]) {
        const u = rows[0].user;
        req.authUser = {
          id: u.id,
          uid: u.uid,
          name: u.name,
          email: u.email,
          image: u.image,
          provider: u.provider,
          emailVerified: u.emailVerified,
          role: u.role,
        };
      }
    }
    next();
  } catch (err) {
    console.error('Auth resolution error:', err);
    next();
  }
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  if (!req.authUser) {
    res.status(401).json({ error: 'Authentication required. Please log in.' });
    return;
  }
  if (!req.authUser.emailVerified) {
    res.status(403).json({
      error: 'Please verify your email address to access this feature.',
      code: 'EMAIL_NOT_VERIFIED',
    });
    return;
  }
  next();
}

export function requireAdmin(req: AuthRequest, res: Response, next: NextFunction): void {
  if (!req.authUser) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (!req.authUser.emailVerified || req.authUser.role !== 'admin') {
    res.status(403).json({ error: 'Admin privileges required.' });
    return;
  }
  next();
}
