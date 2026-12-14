import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import {
  and,
  asc,
  desc,
  eq,
  gt,
  ilike,
  inArray,
  isNotNull,
  isNull,
  or,
  sql,
} from 'drizzle-orm';
import { z } from 'zod';
import { db } from './src/db/index.ts';
import {
  bookmarks,
  channelStats,
  chapters,
  contactMessages,
  newsletterSubscribers,
  notes,
  playlists,
  readingProgress,
  savedPlaylists,
  savedVideos,
  savedWorks,
  sections,
  sessions,
  users,
  verificationTokens,
  videos,
  watchProgress,
  works,
} from './src/db/schema.ts';
import {
  clearSessionCookie,
  createDbSession,
  getAdminEmail,
  requireAdmin,
  requireAuth,
  resolveAuthUser,
  SESSION_COOKIE_NAME,
  setSessionCookie,
  upsertGoogleUser,
  type AuthRequest,
} from './src/server/auth.ts';
import {
  sendContactNotificationEmail,
  sendPasswordResetEmail,
  sendVerificationEmail,
} from './src/server/email.ts';
import {
  createRateLimiter,
  detectImageMagicBytes,
  generateRandomToken,
  generateSixDigitCode,
  hashPassword,
  hashSecretValue,
  parseYouTubeInput,
  safeEqualHex,
  sanitizePlainText,
  validateSafeImageUrl,
  verifyMutationOrigin,
  verifyPassword,
} from './src/server/security.ts';
import { ensureSeeded } from './src/server/seed.ts';
import { importYoutubePlaylistAsWork, syncYouTubeChannel } from './src/server/youtube.ts';
import { adminAuth } from './src/lib/firebase-admin.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOADS_DIR = path.resolve(__dirname, 'public', 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const app = express();
const PORT = Number(process.env['PORT'] || '3000');

app.set('trust proxy', 1);
app.use(cookieParser());
app.use('/api/admin/upload-image', express.json({ limit: '12mb' }));
app.use(express.json({ limit: '1mb' }));

// Security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Serve admin-uploaded images cleanly in both dev and production
app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '1d' }));

// Lazy seed middleware for /api routes
app.use('/api', async (_req, res, next) => {
  try {
    await ensureSeeded();
    next();
  } catch (err) {
    console.error('Database initialization error:', err);
    res.status(500).json({ error: 'Database is initializing. Please try again shortly.' });
  }
});

app.use('/api', verifyMutationOrigin);
app.use('/api', resolveAuthUser);

// Rate limiters
const authLimiter = createRateLimiter('auth', 15, 15 * 60 * 1000);
const verifyLimiter = createRateLimiter('verify', 12, 15 * 60 * 1000);
const publicFormLimiter = createRateLimiter('forms', 10, 15 * 60 * 1000);

// ────────────────────────────────────────────────────────────
// HEALTH & SEO SITEMAP
// ────────────────────────────────────────────────────────────

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, brand: 'Islam Script' });
});

app.get('/robots.txt', (_req, res) => {
  const appUrl = (process.env['APP_URL'] || 'https://islamscript.org').replace(/\/+$/, '');
  res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /dashboard\nSitemap: ${appUrl}/sitemap.xml\n`);
});

app.get('/sitemap.xml', async (_req, res) => {
  try {
    await ensureSeeded();
    const appUrl = (process.env['APP_URL'] && process.env['APP_URL'] !== 'MY_APP_URL'
      ? process.env['APP_URL']
      : 'https://islamscript.org'
    ).replace(/\/+$/, '');

    const allWorks = await db
      .select({ slug: works.slug, updatedAt: works.updatedAt })
      .from(works)
      .where(eq(works.isPublished, true));
    const allPodcasts = await db
      .select({ slug: playlists.slug, lastUpdatedAt: playlists.lastUpdatedAt })
      .from(playlists)
      .where(eq(playlists.isPodcast, true));

    const staticPaths = [
      '/',
      '/library',
      '/listen',
      '/videos',
      '/shorts',
      '/podcasts',
      '/playlists',
      '/courses',
      '/about',
      '/contact',
      '/terms',
      '/privacy',
      '/copyright',
    ];

    const urls = [
      ...staticPaths.map((p) => `<url><loc>${appUrl}${p}</loc></url>`),
      ...allWorks.map(
        (w) =>
          `<url><loc>${appUrl}/library/${w.slug}</loc><lastmod>${w.updatedAt.toISOString()}</lastmod></url>`,
      ),
      ...allPodcasts.map(
        (p) =>
          `<url><loc>${appUrl}/podcasts/${p.slug}</loc><lastmod>${p.lastUpdatedAt.toISOString()}</lastmod></url>`,
      ),
    ];

    res.type('application/xml').send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`,
    );
  } catch (err) {
    console.error('Sitemap error:', err);
    res.status(500).send('Unable to generate sitemap.');
  }
});

// ────────────────────────────────────────────────────────────
// AUTHENTICATION ENDPOINTS
// ────────────────────────────────────────────────────────────

app.get('/api/auth/me', (req: AuthRequest, res) => {
  if (!req.authUser) {
    res.json({ user: null });
    return;
  }
  res.json({ user: req.authUser });
});

app.post('/api/auth/google', authLimiter, async (req, res) => {
  const schema = z.object({
    idToken: z.string().min(10),
    rememberMe: z.boolean().optional().default(true),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid Google authentication token.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(parsed.data.idToken);
    const user = await upsertGoogleUser(decoded);
    const sessionId = await createDbSession(user.id, parsed.data.rememberMe);
    setSessionCookie(res, sessionId, parsed.data.rememberMe);
    res.json({ user });
  } catch (err) {
    console.error('Google sign-in error:', err);
    res.status(401).json({ error: 'Could not verify Google sign-in.' });
  }
});

const signupSchema = z
  .object({
    name: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(120),
    email: z.string().trim().email('Please enter a valid email address.').max(200),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters.')
      .max(128)
      .refine((v) => /[a-zA-Z]/.test(v) && /\d/.test(v), {
        message: 'Password must contain at least one letter and one number.',
      }),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

async function issueVerificationForUser(user: { id: number; name: string; email: string }) {
  const rawToken = generateRandomToken(32);
  const code = generateSixDigitCode();

  // Invalidate prior unused email verification tokens for this user
  await db
    .update(verificationTokens)
    .set({ usedAt: new Date() })
    .where(
      and(
        eq(verificationTokens.userId, user.id),
        eq(verificationTokens.type, 'email_verification'),
        isNull(verificationTokens.usedAt),
      ),
    );

  await db.insert(verificationTokens).values({
    userId: user.id,
    tokenHash: hashSecretValue(rawToken),
    codeHash: hashSecretValue(code),
    type: 'email_verification',
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    codeExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
  });

  const emailResult = await sendVerificationEmail({
    to: user.email,
    name: user.name,
    token: rawToken,
    code,
  });

  return emailResult;
}

app.post('/api/auth/signup', authLimiter, async (req, res) => {
  const parsed = signupSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid signup input.' });
    return;
  }

  try {
    const email = parsed.data.email.toLowerCase();
    const existing = await db.select().from(users).where(eq(users.email, email)).limit(1);

    if (existing[0]) {
      if (existing[0].emailVerified) {
        res.status(400).json({ error: 'Unable to register with this email address. Try logging in instead.' });
        return;
      }
      // Unverified account re-signup updates password and resends verification
      const passwordHash = hashPassword(parsed.data.password);
      const updated = await db
        .update(users)
        .set({
          name: sanitizePlainText(parsed.data.name),
          passwordHash,
          updatedAt: new Date(),
        })
        .where(eq(users.id, existing[0].id))
        .returning();

      const emailResult = await issueVerificationForUser(updated[0]!);
      res.status(201).json({
        message: 'Verification email sent. Please check your inbox.',
        email,
        emailDelivered: emailResult.delivered,
      });
      return;
    }

    const passwordHash = hashPassword(parsed.data.password);
    const isAdminEmail = email === getAdminEmail();
    const created = await db
      .insert(users)
      .values({
        uid: `cred_${generateRandomToken(12)}`,
        name: sanitizePlainText(parsed.data.name),
        email,
        passwordHash,
        provider: 'credentials',
        emailVerified: false,
        role: isAdminEmail ? 'admin' : 'user',
      })
      .returning();

    const emailResult = await issueVerificationForUser(created[0]!);
    res.status(201).json({
      message: 'Account created! Please check your inbox to verify your email.',
      email,
      emailDelivered: emailResult.delivered,
    });
  } catch (err) {
    console.error('Signup error:', err);
    res.status(500).json({ error: 'Unable to create account right now.' });
  }
});

app.post('/api/auth/resend-verification', authLimiter, async (req, res) => {
  const schema = z.object({ email: z.string().trim().email() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }

  try {
    const email = parsed.data.email.toLowerCase();
    const found = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (!found[0] || found[0].emailVerified) {
      res.json({
        message: 'If an unverified account exists for this email, a new verification message has been sent.',
      });
      return;
    }

    const emailResult = await issueVerificationForUser(found[0]);
    res.json({
      message: 'A new verification email has been sent.',
      emailDelivered: emailResult.delivered,
    });
  } catch (err) {
    console.error('Resend verification error:', err);
    res.status(500).json({ error: 'Unable to resend verification email.' });
  }
});

app.post('/api/auth/verify-email', verifyLimiter, async (req, res) => {
  const schema = z.object({
    token: z.string().optional(),
    email: z.string().trim().email().optional(),
    code: z.string().trim().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid verification request.' });
    return;
  }

  try {
    const now = new Date();

    if (parsed.data.token) {
      const tokenHash = hashSecretValue(parsed.data.token);
      const rows = await db
        .select()
        .from(verificationTokens)
        .where(
          and(
            eq(verificationTokens.tokenHash, tokenHash),
            eq(verificationTokens.type, 'email_verification'),
          ),
        )
        .limit(1);

      const record = rows[0];
      if (!record) {
        res.status(400).json({ error: 'Invalid verification link.', code: 'TOKEN_INVALID' });
        return;
      }
      if (record.usedAt) {
        res.status(400).json({ error: 'This verification link has already been used.', code: 'TOKEN_USED' });
        return;
      }
      if (record.expiresAt <= now) {
        res.status(400).json({ error: 'This verification link has expired. Please request a new one.', code: 'TOKEN_EXPIRED' });
        return;
      }

      await db.update(verificationTokens).set({ usedAt: now }).where(eq(verificationTokens.id, record.id));
      const updatedUsers = await db
        .update(users)
        .set({ emailVerified: true, updatedAt: now })
        .where(eq(users.id, record.userId))
        .returning();

      const verifiedUser = updatedUsers[0]!;
      const sessionId = await createDbSession(verifiedUser.id, true);
      setSessionCookie(res, sessionId, true);
      res.json({
        verified: true,
        user: {
          id: verifiedUser.id,
          uid: verifiedUser.uid,
          name: verifiedUser.name,
          email: verifiedUser.email,
          image: verifiedUser.image,
          provider: verifiedUser.provider,
          emailVerified: verifiedUser.emailVerified,
          role: verifiedUser.role,
        },
      });
      return;
    }

    if (parsed.data.email && parsed.data.code) {
      const email = parsed.data.email.toLowerCase();
      const userRows = await db.select().from(users).where(eq(users.email, email)).limit(1);
      const user = userRows[0];
      if (!user) {
        res.status(400).json({ error: 'Invalid verification code or email.', code: 'CODE_INVALID' });
        return;
      }

      const tokenRows = await db
        .select()
        .from(verificationTokens)
        .where(
          and(
            eq(verificationTokens.userId, user.id),
            eq(verificationTokens.type, 'email_verification'),
            isNull(verificationTokens.usedAt),
          ),
        )
        .orderBy(desc(verificationTokens.createdAt))
        .limit(1);

      const record = tokenRows[0];
      if (!record || !record.codeHash) {
        res.status(400).json({ error: 'No active verification code found. Please resend.', code: 'TOKEN_EXPIRED' });
        return;
      }
      if (record.attempts >= 5) {
        res.status(429).json({
          error: 'Maximum verification attempts exceeded. Please request a new code.',
          code: 'MAX_ATTEMPTS',
        });
        return;
      }
      if (!record.codeExpiresAt || record.codeExpiresAt <= now) {
        res.status(400).json({
          error: 'This 6-digit code has expired. Please request a new verification email.',
          code: 'TOKEN_EXPIRED',
        });
        return;
      }

      const candidateHash = hashSecretValue(parsed.data.code);
      if (!safeEqualHex(candidateHash, record.codeHash)) {
        await db
          .update(verificationTokens)
          .set({ attempts: record.attempts + 1 })
          .where(eq(verificationTokens.id, record.id));
        const remaining = Math.max(0, 5 - (record.attempts + 1));
        res.status(400).json({
          error: `Incorrect verification code. ${remaining} attempt(s) remaining.`,
          code: 'CODE_INVALID',
        });
        return;
      }

      await db.update(verificationTokens).set({ usedAt: now }).where(eq(verificationTokens.id, record.id));
      const updatedUsers = await db
        .update(users)
        .set({ emailVerified: true, updatedAt: now })
        .where(eq(users.id, user.id))
        .returning();

      const verifiedUser = updatedUsers[0]!;
      const sessionId = await createDbSession(verifiedUser.id, true);
      setSessionCookie(res, sessionId, true);
      res.json({
        verified: true,
        user: {
          id: verifiedUser.id,
          uid: verifiedUser.uid,
          name: verifiedUser.name,
          email: verifiedUser.email,
          image: verifiedUser.image,
          provider: verifiedUser.provider,
          emailVerified: verifiedUser.emailVerified,
          role: verifiedUser.role,
        },
      });
      return;
    }

    res.status(400).json({ error: 'Provide either a verification token or email + 6-digit code.' });
  } catch (err) {
    console.error('Verify email error:', err);
    res.status(500).json({ error: 'Verification failed. Please try again.' });
  }
});

app.post('/api/auth/login', authLimiter, async (req, res) => {
  const schema = z.object({
    email: z.string().trim().email(),
    password: z.string().min(1),
    rememberMe: z.boolean().optional().default(false),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid email or password.' });
    return;
  }

  try {
    const email = parsed.data.email.toLowerCase();
    const found = await db.select().from(users).where(eq(users.email, email)).limit(1);
    const user = found[0];

    if (!user || !user.passwordHash || !verifyPassword(parsed.data.password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (!user.emailVerified) {
      res.status(403).json({
        error: 'Please verify your email address before logging in.',
        code: 'EMAIL_NOT_VERIFIED',
        email: user.email,
      });
      return;
    }

    const sessionId = await createDbSession(user.id, parsed.data.rememberMe);
    setSessionCookie(res, sessionId, parsed.data.rememberMe);
    res.json({
      user: {
        id: user.id,
        uid: user.uid,
        name: user.name,
        email: user.email,
        image: user.image,
        provider: user.provider,
        emailVerified: user.emailVerified,
        role: user.role,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Unable to log in right now.' });
  }
});

app.post('/api/auth/forgot-password', authLimiter, async (req, res) => {
  const schema = z.object({ email: z.string().trim().email() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }

  try {
    const email = parsed.data.email.toLowerCase();
    const found = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (found[0]) {
      const rawToken = generateRandomToken(32);
      await db.insert(verificationTokens).values({
        userId: found[0].id,
        tokenHash: hashSecretValue(rawToken),
        type: 'password_reset',
        expiresAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour
      });
      await sendPasswordResetEmail({
        to: found[0].email,
        name: found[0].name,
        token: rawToken,
      });
    }
    res.json({
      message: 'If an account matches that email, a password reset link has been sent (valid for 1 hour).',
    });
  } catch (err) {
    console.error('Forgot password error:', err);
    res.status(500).json({ error: 'Unable to process password reset request.' });
  }
});

app.post('/api/auth/reset-password', authLimiter, async (req, res) => {
  const schema = z
    .object({
      token: z.string().min(10),
      password: z
        .string()
        .min(8, 'Password must be at least 8 characters.')
        .max(128)
        .refine((v) => /[a-zA-Z]/.test(v) && /\d/.test(v), {
          message: 'Password must contain at least one letter and one number.',
        }),
      confirmPassword: z.string(),
    })
    .refine((d) => d.password === d.confirmPassword, {
      message: 'Passwords do not match.',
      path: ['confirmPassword'],
    });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid password reset input.' });
    return;
  }

  try {
    const tokenHash = hashSecretValue(parsed.data.token);
    const now = new Date();
    const rows = await db
      .select()
      .from(verificationTokens)
      .where(
        and(
          eq(verificationTokens.tokenHash, tokenHash),
          eq(verificationTokens.type, 'password_reset'),
        ),
      )
      .limit(1);

    const record = rows[0];
    if (!record || record.usedAt || record.expiresAt <= now) {
      res.status(400).json({ error: 'This password reset link is invalid or has expired.' });
      return;
    }

    await db.update(verificationTokens).set({ usedAt: now }).where(eq(verificationTokens.id, record.id));
    await db
      .update(users)
      .set({ passwordHash: hashPassword(parsed.data.password), updatedAt: now })
      .where(eq(users.id, record.userId));

    // Invalidate existing sessions on password reset
    await db.delete(sessions).where(eq(sessions.userId, record.userId));

    res.json({ message: 'Your password has been reset. You may now log in.' });
  } catch (err) {
    console.error('Reset password error:', err);
    res.status(500).json({ error: 'Unable to reset password.' });
  }
});

app.post('/api/auth/logout', async (req: Request, res: Response) => {
  const sessionId = req.cookies?.[SESSION_COOKIE_NAME];
  if (typeof sessionId === 'string' && sessionId.length > 0) {
    await db.delete(sessions).where(eq(sessions.id, sessionId));
  }
  clearSessionCookie(res);
  res.json({ ok: true });
});

// ────────────────────────────────────────────────────────────
// PUBLIC CONTENT ENDPOINTS (HOME, SEARCH, LIBRARY, MEDIA)
// ────────────────────────────────────────────────────────────

app.get('/api/site-branding', async (_req, res) => {
  try {
    const statsRows = await db.select().from(channelStats).limit(1);
    res.json({
      logoUrl: statsRows[0]?.avatarUrl ?? null,
      bannerUrl: statsRows[0]?.bannerUrl ?? null,
    });
  } catch (err) {
    console.error('Site branding API error:', err);
    res.json({ logoUrl: null, bannerUrl: null });
  }
});

app.get('/api/home', async (req: AuthRequest, res) => {
  try {
    const statsRows = await db.select().from(channelStats).limit(1);
    const sectionList = await db
      .select()
      .from(sections)
      .where(eq(sections.isVisibleOnHome, true))
      .orderBy(asc(sections.sortOrder));

    const featuredWorks = await db
      .select()
      .from(works)
      .where(and(eq(works.isPublished, true), eq(works.isFeatured, true)))
      .orderBy(asc(works.sortOrder));

    const allWorks = await db
      .select()
      .from(works)
      .where(eq(works.isPublished, true))
      .orderBy(asc(works.sortOrder));

    const allPlaylists = await db.select().from(playlists).orderBy(asc(playlists.sortOrder));

    const latestVideos = await db
      .select()
      .from(videos)
      .where(eq(videos.type, 'video'))
      .orderBy(desc(videos.publishedAt))
      .limit(12);

    const latestShorts = await db
      .select()
      .from(videos)
      .where(eq(videos.type, 'short'))
      .orderBy(desc(videos.publishedAt))
      .limit(12);

    let continueItems: Array<Record<string, unknown>> = [];
    if (req.authUser && req.authUser.emailVerified) {
      const progressRows = await db
        .select({
          progress: readingProgress,
          work: works,
          chapter: chapters,
        })
        .from(readingProgress)
        .innerJoin(works, eq(readingProgress.workId, works.id))
        .innerJoin(chapters, eq(readingProgress.chapterId, chapters.id))
        .where(eq(readingProgress.userId, req.authUser.id))
        .orderBy(desc(readingProgress.updatedAt))
        .limit(8);

      continueItems = progressRows.map((r) => ({
        workId: r.work.id,
        slug: r.work.slug,
        titleEn: r.work.titleEn,
        titleAr: r.work.titleAr,
        coverImage: r.work.coverImage,
        chapterNumber: r.chapter.number,
        chapterTitleEn: r.chapter.titleEn,
        scrollPosition: r.progress.scrollPosition,
        audioPositionSeconds: r.progress.audioPositionSeconds,
        updatedAt: r.progress.updatedAt,
      }));
    }

    res.json({
      channelStats: statsRows[0] ?? null,
      catalogStats: {
        totalWorks: allWorks.length,
        totalSeries: allPlaylists.length,
        totalAudioWorks: allWorks.filter((w) => w.hasAudio).length,
      },
      sections: sectionList,
      featuredWorks: featuredWorks.length > 0 ? featuredWorks : allWorks.slice(0, 6),
      playlistsBySection: {
        quran: allPlaylists.filter((p) => !p.isPodcast && p.category === "Qur'an"),
        hadith: allPlaylists.filter((p) => !p.isPodcast && p.category === 'Hadith'),
        prophets: allPlaylists.filter((p) => !p.isPodcast && p.category === 'Messengers & Prophets'),
      },
      latestVideos,
      latestShorts,
      podcastSeries: allPlaylists.filter((p) => p.isPodcast),
      continueItems,
    });
  } catch (err) {
    console.error('Home API error:', err);
    res.status(500).json({ error: 'Unable to load Islam Script home data.' });
  }
});

app.get('/api/search', async (req, res) => {
  const q = typeof req.query['q'] === 'string' ? req.query['q'].trim() : '';
  if (!q) {
    res.json({ works: [], chapters: [], videos: [], playlists: [] });
    return;
  }

  try {
    const likePattern = `%${q}%`;
    const matchedWorks = await db
      .select()
      .from(works)
      .where(
        and(
          eq(works.isPublished, true),
          or(
            sql`to_tsvector('english', coalesce(${works.titleEn}, '') || ' ' || coalesce(${works.author}, '') || ' ' || coalesce(${works.description}, '')) @@ plainto_tsquery('english', ${q})`,
            ilike(works.titleEn, likePattern),
            ilike(works.titleAr, likePattern),
            ilike(works.author, likePattern),
            ilike(works.authorAr, likePattern),
            ilike(works.category, likePattern),
          ),
        ),
      )
      .limit(12);

    const matchedChapters = await db
      .select({
        id: chapters.id,
        number: chapters.number,
        titleEn: chapters.titleEn,
        titleAr: chapters.titleAr,
        workSlug: works.slug,
        workTitleEn: works.titleEn,
      })
      .from(chapters)
      .innerJoin(works, eq(chapters.workId, works.id))
      .where(
        and(
          eq(works.isPublished, true),
          or(
            sql`to_tsvector('english', coalesce(${chapters.titleEn}, '') || ' ' || coalesce(${chapters.contentMarkdown}, '')) @@ plainto_tsquery('english', ${q})`,
            ilike(chapters.titleEn, likePattern),
            ilike(chapters.titleAr, likePattern),
            ilike(chapters.contentArabic, likePattern),
          ),
        ),
      )
      .limit(12);

    const matchedVideos = await db
      .select()
      .from(videos)
      .where(
        or(
          sql`to_tsvector('english', coalesce(${videos.title}, '') || ' ' || coalesce(${videos.description}, '')) @@ plainto_tsquery('english', ${q})`,
          ilike(videos.title, likePattern),
          ilike(videos.titleAr, likePattern),
          ilike(videos.category, likePattern),
        ),
      )
      .limit(12);

    const matchedPlaylists = await db
      .select()
      .from(playlists)
      .where(
        or(
          ilike(playlists.titleEn, likePattern),
          ilike(playlists.titleAr, likePattern),
          ilike(playlists.category, likePattern),
        ),
      )
      .limit(12);

    res.json({
      works: matchedWorks,
      chapters: matchedChapters,
      videos: matchedVideos,
      playlists: matchedPlaylists,
    });
  } catch (err) {
    console.error('Search error:', err);
    res.status(500).json({ error: 'Search failed.' });
  }
});

app.get('/api/library', async (req: AuthRequest, res) => {
  const category = typeof req.query['category'] === 'string' ? req.query['category'].trim() : '';
  const author = typeof req.query['author'] === 'string' ? req.query['author'].trim() : '';
  const format = typeof req.query['format'] === 'string' ? req.query['format'].trim() : '';
  const q = typeof req.query['q'] === 'string' ? req.query['q'].trim() : '';

  try {
    const conditions = [eq(works.isPublished, true)];
    if (category && category !== 'All') {
      conditions.push(eq(works.category, category));
    }
    if (author && author !== 'All') {
      conditions.push(eq(works.author, author));
    }
    if (format === 'read') {
      conditions.push(eq(works.hasText, true));
    } else if (format === 'listen') {
      conditions.push(eq(works.hasAudio, true));
    } else if (format === 'watch') {
      conditions.push(eq(works.hasVideo, true));
    }
    if (q) {
      const likePattern = `%${q}%`;
      conditions.push(
        or(
          sql`to_tsvector('english', coalesce(${works.titleEn}, '') || ' ' || coalesce(${works.author}, '') || ' ' || coalesce(${works.description}, '')) @@ plainto_tsquery('english', ${q})`,
          ilike(works.titleEn, likePattern),
          ilike(works.titleAr, likePattern),
          ilike(works.author, likePattern),
          ilike(works.authorAr, likePattern),
        )!,
      );
    }

    const items = await db
      .select()
      .from(works)
      .where(and(...conditions))
      .orderBy(asc(works.sortOrder), desc(works.createdAt));

    const allAuthorsRows = await db
      .select({ author: works.author })
      .from(works)
      .where(eq(works.isPublished, true));
    const authors = Array.from(
      new Set(allAuthorsRows.map((r) => r.author).filter((a): a is string => Boolean(a && a.trim()))),
    );

    let savedIds: number[] = [];
    if (req.authUser && req.authUser.emailVerified) {
      const saved = await db
        .select({ workId: savedWorks.workId })
        .from(savedWorks)
        .where(eq(savedWorks.userId, req.authUser.id));
      savedIds = saved.map((s) => s.workId);
    }

    res.json({ works: items, authors, savedWorkIds: savedIds });
  } catch (err) {
    console.error('Library error:', err);
    res.status(500).json({ error: 'Unable to load library catalog.' });
  }
});

app.get('/api/works/:slug', async (req: AuthRequest, res) => {
  try {
    const slug = req.params['slug'] || '';
    const workRows = await db.select().from(works).where(eq(works.slug, slug)).limit(1);
    const work = workRows[0];
    if (!work || (!work.isPublished && req.authUser?.role !== 'admin')) {
      res.status(404).json({ error: 'Work not found.' });
      return;
    }

    const chapterList = await db
      .select({
        id: chapters.id,
        workId: chapters.workId,
        number: chapters.number,
        titleEn: chapters.titleEn,
        titleAr: chapters.titleAr,
        youtubeVideoId: chapters.youtubeVideoId,
        audioUrl: chapters.audioUrl,
        durationSeconds: chapters.durationSeconds,
        hasText: sql<boolean>`coalesce(length(${chapters.contentMarkdown}), 0) > 0`,
      })
      .from(chapters)
      .where(eq(chapters.workId, work.id))
      .orderBy(asc(chapters.number));

    let isSaved = false;
    let progress = null;
    if (req.authUser && req.authUser.emailVerified) {
      const saved = await db
        .select()
        .from(savedWorks)
        .where(and(eq(savedWorks.userId, req.authUser.id), eq(savedWorks.workId, work.id)))
        .limit(1);
      isSaved = Boolean(saved[0]);

      const progRows = await db
        .select()
        .from(readingProgress)
        .where(and(eq(readingProgress.userId, req.authUser.id), eq(readingProgress.workId, work.id)))
        .limit(1);
      progress = progRows[0] ?? null;
    }

    res.json({ work, chapters: chapterList, isSaved, progress });
  } catch (err) {
    console.error('Work detail error:', err);
    res.status(500).json({ error: 'Unable to load work.' });
  }
});

app.get('/api/works/:slug/chapters/:chapterNumber', async (req: AuthRequest, res) => {
  try {
    const slug = req.params['slug'] || '';
    const chapterNum = Number(req.params['chapterNumber']);
    if (!Number.isFinite(chapterNum)) {
      res.status(400).json({ error: 'Invalid chapter number.' });
      return;
    }

    const workRows = await db.select().from(works).where(eq(works.slug, slug)).limit(1);
    const work = workRows[0];
    if (!work) {
      res.status(404).json({ error: 'Work not found.' });
      return;
    }

    const allChapters = await db
      .select({
        id: chapters.id,
        number: chapters.number,
        titleEn: chapters.titleEn,
        titleAr: chapters.titleAr,
        youtubeVideoId: chapters.youtubeVideoId,
        audioUrl: chapters.audioUrl,
        durationSeconds: chapters.durationSeconds,
      })
      .from(chapters)
      .where(eq(chapters.workId, work.id))
      .orderBy(asc(chapters.number));

    const chapterRows = await db
      .select()
      .from(chapters)
      .where(and(eq(chapters.workId, work.id), eq(chapters.number, chapterNum)))
      .limit(1);
    const chapter = chapterRows[0];
    if (!chapter) {
      res.status(404).json({ error: 'Chapter not found.' });
      return;
    }

    let userBookmarks: Array<typeof bookmarks.$inferSelect> = [];
    let userNotes: Array<typeof notes.$inferSelect> = [];
    let progress = null;

    if (req.authUser && req.authUser.emailVerified) {
      userBookmarks = await db
        .select()
        .from(bookmarks)
        .where(and(eq(bookmarks.userId, req.authUser.id), eq(bookmarks.chapterId, chapter.id)))
        .orderBy(desc(bookmarks.createdAt));

      userNotes = await db
        .select()
        .from(notes)
        .where(and(eq(notes.userId, req.authUser.id), eq(notes.chapterId, chapter.id)))
        .orderBy(desc(notes.createdAt));

      const progRows = await db
        .select()
        .from(readingProgress)
        .where(and(eq(readingProgress.userId, req.authUser.id), eq(readingProgress.workId, work.id)))
        .limit(1);
      progress = progRows[0] ?? null;
    }

    res.json({
      work,
      chapter,
      chapters: allChapters,
      bookmarks: userBookmarks,
      notes: userNotes,
      progress,
    });
  } catch (err) {
    console.error('Reader chapter error:', err);
    res.status(500).json({ error: 'Unable to load chapter.' });
  }
});

app.get('/api/listen', async (_req, res) => {
  try {
    const audioWorks = await db
      .select()
      .from(works)
      .where(and(eq(works.isPublished, true), eq(works.hasAudio, true)))
      .orderBy(asc(works.sortOrder));

    const workIds = audioWorks.map((w) => w.id);
    const chapterRows =
      workIds.length > 0
        ? await db
            .select({
              id: chapters.id,
              workId: chapters.workId,
              number: chapters.number,
              titleEn: chapters.titleEn,
              titleAr: chapters.titleAr,
              youtubeVideoId: chapters.youtubeVideoId,
              audioUrl: chapters.audioUrl,
              durationSeconds: chapters.durationSeconds,
            })
            .from(chapters)
            .where(inArray(chapters.workId, workIds))
            .orderBy(asc(chapters.number))
        : [];

    const quranPlaylists = await db
      .select()
      .from(playlists)
      .where(
        or(
          eq(playlists.slug, 'quran-audio-english'),
          eq(playlists.slug, 'quran-audio-arabic'),
          eq(playlists.category, "Qur'an"),
        ),
      )
      .orderBy(asc(playlists.sortOrder));

    res.json({
      audioWorks: audioWorks.map((w) => ({
        ...w,
        chapters: chapterRows.filter((c) => c.workId === w.id),
      })),
      quranPlaylists,
    });
  } catch (err) {
    console.error('Listen API error:', err);
    res.status(500).json({ error: 'Unable to load audio library.' });
  }
});

app.get('/api/videos', async (req: AuthRequest, res) => {
  const sort = typeof req.query['sort'] === 'string' ? req.query['sort'] : 'latest';
  const category = typeof req.query['category'] === 'string' ? req.query['category'].trim() : '';
  const type = typeof req.query['type'] === 'string' ? req.query['type'].trim() : 'video';

  try {
    const conditions = [];
    if (type && type !== 'all') {
      conditions.push(eq(videos.type, type));
    }
    if (category && category !== 'All') {
      conditions.push(eq(videos.category, category));
    }

    const orderByClause =
      sort === 'popular'
        ? desc(videos.viewCount)
        : sort === 'oldest'
          ? asc(videos.publishedAt)
          : desc(videos.publishedAt);

    const list = await db
      .select()
      .from(videos)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(orderByClause);

    let watchedIds: number[] = [];
    let savedIds: number[] = [];
    if (req.authUser && req.authUser.emailVerified) {
      const wp = await db
        .select({ videoId: watchProgress.videoId })
        .from(watchProgress)
        .where(and(eq(watchProgress.userId, req.authUser.id), eq(watchProgress.watched, true)));
      watchedIds = wp.map((r) => r.videoId);

      const sv = await db
        .select({ videoId: savedVideos.videoId })
        .from(savedVideos)
        .where(eq(savedVideos.userId, req.authUser.id));
      savedIds = sv.map((r) => r.videoId);
    }

    res.json({ videos: list, watchedVideoIds: watchedIds, savedVideoIds: savedIds });
  } catch (err) {
    console.error('Videos API error:', err);
    res.status(500).json({ error: 'Unable to load videos.' });
  }
});

app.get('/api/videos/:id', async (req: AuthRequest, res) => {
  const rawId = req.params['id'] || '';
  const numericId = Number(rawId);

  try {
    const rows = Number.isFinite(numericId)
      ? await db.select().from(videos).where(eq(videos.id, numericId)).limit(1)
      : await db.select().from(videos).where(eq(videos.youtubeVideoId, rawId)).limit(1);

    const video = rows[0];
    if (!video) {
      res.status(404).json({ error: 'Video not found.' });
      return;
    }

    const related = await db
      .select()
      .from(videos)
      .where(and(eq(videos.category, video.category), eq(videos.type, video.type)))
      .orderBy(desc(videos.publishedAt))
      .limit(8);

    let isSaved = false;
    let isWatched = false;
    if (req.authUser && req.authUser.emailVerified) {
      const sv = await db
        .select()
        .from(savedVideos)
        .where(and(eq(savedVideos.userId, req.authUser.id), eq(savedVideos.videoId, video.id)))
        .limit(1);
      isSaved = Boolean(sv[0]);

      const wp = await db
        .select()
        .from(watchProgress)
        .where(and(eq(watchProgress.userId, req.authUser.id), eq(watchProgress.videoId, video.id)))
        .limit(1);
      isWatched = Boolean(wp[0]?.watched);
    }

    res.json({
      video,
      related: related.filter((r) => r.id !== video.id),
      isSaved,
      isWatched,
    });
  } catch (err) {
    console.error('Video detail error:', err);
    res.status(500).json({ error: 'Unable to load video.' });
  }
});

app.get('/api/podcasts', async (_req, res) => {
  try {
    const series = await db
      .select()
      .from(playlists)
      .where(eq(playlists.isPodcast, true))
      .orderBy(asc(playlists.sortOrder));
    res.json({ series });
  } catch (err) {
    console.error('Podcasts API error:', err);
    res.status(500).json({ error: 'Unable to load podcast series.' });
  }
});

app.get('/api/podcasts/:slug', async (req: AuthRequest, res) => {
  const slug = req.params['slug'] || '';
  try {
    const rows = await db.select().from(playlists).where(eq(playlists.slug, slug)).limit(1);
    const series = rows[0];
    if (!series) {
      res.status(404).json({ error: 'Series not found.' });
      return;
    }

    const episodes = await db
      .select()
      .from(videos)
      .where(eq(videos.playlistId, series.id))
      .orderBy(asc(videos.episodeNumber), desc(videos.publishedAt));

    let isSaved = false;
    let watchedVideoIds: number[] = [];
    if (req.authUser && req.authUser.emailVerified) {
      const sp = await db
        .select()
        .from(savedPlaylists)
        .where(and(eq(savedPlaylists.userId, req.authUser.id), eq(savedPlaylists.playlistId, series.id)))
        .limit(1);
      isSaved = Boolean(sp[0]);

      const wp = await db
        .select({ videoId: watchProgress.videoId })
        .from(watchProgress)
        .where(and(eq(watchProgress.userId, req.authUser.id), eq(watchProgress.watched, true)));
      watchedVideoIds = wp.map((r) => r.videoId);
    }

    res.json({ series, episodes, isSaved, watchedVideoIds });
  } catch (err) {
    console.error('Podcast detail error:', err);
    res.status(500).json({ error: 'Unable to load podcast series.' });
  }
});

app.get('/api/playlists', async (req, res) => {
  const coursesOnly = req.query['courses'] === 'true';
  try {
    const list = await db
      .select()
      .from(playlists)
      .where(coursesOnly ? eq(playlists.isCourse, true) : undefined)
      .orderBy(asc(playlists.sortOrder));
    res.json({ playlists: list });
  } catch (err) {
    console.error('Playlists API error:', err);
    res.status(500).json({ error: 'Unable to load playlists.' });
  }
});

// ────────────────────────────────────────────────────────────
// PROTECTED USER LIBRARY, PROGRESS, BOOKMARKS & NOTES
// ────────────────────────────────────────────────────────────

app.get('/api/dashboard', requireAuth, async (req: AuthRequest, res) => {
  const userId = req.authUser!.id;
  try {
    const myWorks = await db
      .select({ work: works, savedAt: savedWorks.createdAt })
      .from(savedWorks)
      .innerJoin(works, eq(savedWorks.workId, works.id))
      .where(eq(savedWorks.userId, userId))
      .orderBy(desc(savedWorks.createdAt));

    const myPlaylists = await db
      .select({ playlist: playlists, savedAt: savedPlaylists.createdAt })
      .from(savedPlaylists)
      .innerJoin(playlists, eq(savedPlaylists.playlistId, playlists.id))
      .where(eq(savedPlaylists.userId, userId))
      .orderBy(desc(savedPlaylists.createdAt));

    const myVideos = await db
      .select({ video: videos, savedAt: savedVideos.createdAt })
      .from(savedVideos)
      .innerJoin(videos, eq(savedVideos.videoId, videos.id))
      .where(eq(savedVideos.userId, userId))
      .orderBy(desc(savedVideos.createdAt));

    const progressList = await db
      .select({
        progress: readingProgress,
        work: works,
        chapter: chapters,
      })
      .from(readingProgress)
      .innerJoin(works, eq(readingProgress.workId, works.id))
      .innerJoin(chapters, eq(readingProgress.chapterId, chapters.id))
      .where(eq(readingProgress.userId, userId))
      .orderBy(desc(readingProgress.updatedAt));

    const myBookmarks = await db
      .select({
        bookmark: bookmarks,
        chapterTitleEn: chapters.titleEn,
        chapterNumber: chapters.number,
        workSlug: works.slug,
        workTitleEn: works.titleEn,
      })
      .from(bookmarks)
      .innerJoin(chapters, eq(bookmarks.chapterId, chapters.id))
      .innerJoin(works, eq(chapters.workId, works.id))
      .where(eq(bookmarks.userId, userId))
      .orderBy(desc(bookmarks.createdAt));

    const myNotes = await db
      .select({
        note: notes,
        chapterTitleEn: chapters.titleEn,
        chapterNumber: chapters.number,
        workSlug: works.slug,
        workTitleEn: works.titleEn,
      })
      .from(notes)
      .innerJoin(chapters, eq(notes.chapterId, chapters.id))
      .innerJoin(works, eq(chapters.workId, works.id))
      .where(eq(notes.userId, userId))
      .orderBy(desc(notes.createdAt));

    res.json({
      savedWorks: myWorks.map((r) => ({ ...r.work, savedAt: r.savedAt })),
      savedPlaylists: myPlaylists.map((r) => ({ ...r.playlist, savedAt: r.savedAt })),
      savedVideos: myVideos.map((r) => ({ ...r.video, savedAt: r.savedAt })),
      continueReading: progressList.map((r) => ({
        workId: r.work.id,
        slug: r.work.slug,
        titleEn: r.work.titleEn,
        titleAr: r.work.titleAr,
        coverImage: r.work.coverImage,
        chapterNumber: r.chapter.number,
        chapterTitleEn: r.chapter.titleEn,
        scrollPosition: r.progress.scrollPosition,
        audioPositionSeconds: r.progress.audioPositionSeconds,
        updatedAt: r.progress.updatedAt,
      })),
      bookmarks: myBookmarks.map((r) => ({
        ...r.bookmark,
        chapterTitleEn: r.chapterTitleEn,
        chapterNumber: r.chapterNumber,
        workSlug: r.workSlug,
        workTitleEn: r.workTitleEn,
      })),
      notes: myNotes.map((r) => ({
        ...r.note,
        chapterTitleEn: r.chapterTitleEn,
        chapterNumber: r.chapterNumber,
        workSlug: r.workSlug,
        workTitleEn: r.workTitleEn,
      })),
    });
  } catch (err) {
    console.error('Dashboard error:', err);
    res.status(500).json({ error: 'Unable to load dashboard.' });
  }
});

app.post('/api/library/save', requireAuth, async (req: AuthRequest, res) => {
  const schema = z.object({
    kind: z.enum(['work', 'playlist', 'video']),
    targetId: z.number().int().positive(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid save target.' });
    return;
  }

  const userId = req.authUser!.id;
  const { kind, targetId } = parsed.data;

  try {
    if (kind === 'work') {
      const existing = await db
        .select()
        .from(savedWorks)
        .where(and(eq(savedWorks.userId, userId), eq(savedWorks.workId, targetId)))
        .limit(1);
      if (existing[0]) {
        await db.delete(savedWorks).where(eq(savedWorks.id, existing[0].id));
        res.json({ saved: false });
        return;
      }
      await db.insert(savedWorks).values({ userId, workId: targetId });
      res.json({ saved: true });
      return;
    }

    if (kind === 'playlist') {
      const existing = await db
        .select()
        .from(savedPlaylists)
        .where(and(eq(savedPlaylists.userId, userId), eq(savedPlaylists.playlistId, targetId)))
        .limit(1);
      if (existing[0]) {
        await db.delete(savedPlaylists).where(eq(savedPlaylists.id, existing[0].id));
        res.json({ saved: false });
        return;
      }
      await db.insert(savedPlaylists).values({ userId, playlistId: targetId });
      res.json({ saved: true });
      return;
    }

    const existing = await db
      .select()
      .from(savedVideos)
      .where(and(eq(savedVideos.userId, userId), eq(savedVideos.videoId, targetId)))
      .limit(1);
    if (existing[0]) {
      await db.delete(savedVideos).where(eq(savedVideos.id, existing[0].id));
      res.json({ saved: false });
      return;
    }
    await db.insert(savedVideos).values({ userId, videoId: targetId });
    res.json({ saved: true });
  } catch (err) {
    console.error('Save toggle error:', err);
    res.status(500).json({ error: 'Unable to update saved item.' });
  }
});

app.post('/api/progress/reading', requireAuth, async (req: AuthRequest, res) => {
  const schema = z.object({
    workId: z.number().int().positive(),
    chapterId: z.number().int().positive(),
    scrollPosition: z.number().int().min(0).max(100).optional(),
    audioPositionSeconds: z.number().int().min(0).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid progress payload.' });
    return;
  }

  const userId = req.authUser!.id;
  try {
    const existing = await db
      .select()
      .from(readingProgress)
      .where(and(eq(readingProgress.userId, userId), eq(readingProgress.workId, parsed.data.workId)))
      .limit(1);

    const updated = await db
      .insert(readingProgress)
      .values({
        userId,
        workId: parsed.data.workId,
        chapterId: parsed.data.chapterId,
        scrollPosition: parsed.data.scrollPosition ?? 0,
        audioPositionSeconds: parsed.data.audioPositionSeconds ?? 0,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [readingProgress.userId, readingProgress.workId],
        set: {
          chapterId: parsed.data.chapterId,
          scrollPosition:
            parsed.data.scrollPosition !== undefined
              ? parsed.data.scrollPosition
              : (existing[0]?.scrollPosition ?? 0),
          audioPositionSeconds:
            parsed.data.audioPositionSeconds !== undefined
              ? parsed.data.audioPositionSeconds
              : (existing[0]?.audioPositionSeconds ?? 0),
          updatedAt: new Date(),
        },
      })
      .returning();

    res.json({ progress: updated[0] });
  } catch (err) {
    console.error('Reading progress error:', err);
    res.status(500).json({ error: 'Unable to save progress.' });
  }
});

app.post('/api/progress/watch', requireAuth, async (req: AuthRequest, res) => {
  const schema = z.object({
    videoId: z.number().int().positive(),
    watched: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid watch status.' });
    return;
  }

  const userId = req.authUser!.id;
  try {
    const existing = await db
      .select()
      .from(watchProgress)
      .where(and(eq(watchProgress.userId, userId), eq(watchProgress.videoId, parsed.data.videoId)))
      .limit(1);

    const nextWatched =
      parsed.data.watched !== undefined ? parsed.data.watched : !(existing[0]?.watched ?? false);

    await db
      .insert(watchProgress)
      .values({
        userId,
        videoId: parsed.data.videoId,
        watched: nextWatched,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [watchProgress.userId, watchProgress.videoId],
        set: { watched: nextWatched, updatedAt: new Date() },
      });

    res.json({ watched: nextWatched });
  } catch (err) {
    console.error('Watch progress error:', err);
    res.status(500).json({ error: 'Unable to update watch status.' });
  }
});

app.post('/api/bookmarks', requireAuth, async (req: AuthRequest, res) => {
  const schema = z.object({
    chapterId: z.number().int().positive(),
    position: z.number().int().min(0).max(100),
    label: z.string().trim().min(1).max(120),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a bookmark label.' });
    return;
  }

  try {
    const created = await db
      .insert(bookmarks)
      .values({
        userId: req.authUser!.id,
        chapterId: parsed.data.chapterId,
        position: parsed.data.position,
        label: sanitizePlainText(parsed.data.label),
      })
      .returning();
    res.status(201).json({ bookmark: created[0] });
  } catch (err) {
    console.error('Create bookmark error:', err);
    res.status(500).json({ error: 'Unable to save bookmark.' });
  }
});

app.delete('/api/bookmarks/:id', requireAuth, async (req: AuthRequest, res) => {
  const id = Number(req.params['id']);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: 'Invalid bookmark ID.' });
    return;
  }
  await db
    .delete(bookmarks)
    .where(and(eq(bookmarks.id, id), eq(bookmarks.userId, req.authUser!.id)));
  res.json({ ok: true });
});

app.post('/api/notes', requireAuth, async (req: AuthRequest, res) => {
  const schema = z.object({
    chapterId: z.number().int().positive(),
    selectedText: z.string().trim().max(1000).optional(),
    noteText: z.string().trim().min(1, 'Note text cannot be empty.').max(4000),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid note.' });
    return;
  }

  try {
    const created = await db
      .insert(notes)
      .values({
        userId: req.authUser!.id,
        chapterId: parsed.data.chapterId,
        selectedText: parsed.data.selectedText ? sanitizePlainText(parsed.data.selectedText) : null,
        noteText: sanitizePlainText(parsed.data.noteText),
      })
      .returning();
    res.status(201).json({ note: created[0] });
  } catch (err) {
    console.error('Create note error:', err);
    res.status(500).json({ error: 'Unable to save private note.' });
  }
});

app.delete('/api/notes/:id', requireAuth, async (req: AuthRequest, res) => {
  const id = Number(req.params['id']);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: 'Invalid note ID.' });
    return;
  }
  await db.delete(notes).where(and(eq(notes.id, id), eq(notes.userId, req.authUser!.id)));
  res.json({ ok: true });
});

// ────────────────────────────────────────────────────────────
// CONTACT & NEWSLETTER
// ────────────────────────────────────────────────────────────

app.post('/api/contact', publicFormLimiter, async (req, res) => {
  const schema = z.object({
    name: z.string().trim().min(2, 'Please enter your name.').max(120),
    email: z.string().trim().email('Please enter a valid email address.').max(200),
    subject: z.string().trim().max(160).optional().default('General Inquiry'),
    message: z.string().trim().min(10, 'Message must be at least 10 characters.').max(5000),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid contact message.' });
    return;
  }

  try {
    const name = sanitizePlainText(parsed.data.name);
    const email = parsed.data.email.toLowerCase();
    const subject = sanitizePlainText(parsed.data.subject || 'General Inquiry');
    const message = sanitizePlainText(parsed.data.message);

    await db.insert(contactMessages).values({ name, email, subject, message });

    const emailResult = await sendContactNotificationEmail({
      senderName: name,
      senderEmail: email,
      subject,
      message,
    });

    res.status(201).json({
      ok: true,
      emailDelivered: emailResult.delivered,
      message: 'Your message has been received. Thank you for contacting Islam Script.',
    });
  } catch (err) {
    console.error('Contact form error:', err);
    res.status(500).json({ error: 'Unable to submit your message right now.' });
  }
});

app.post('/api/newsletter', publicFormLimiter, async (req: AuthRequest, res) => {
  const schema = z.object({
    email: z.string().trim().email('Please enter a valid email address.').max(200),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid email.' });
    return;
  }

  try {
    const email = parsed.data.email.toLowerCase();
    await db
      .insert(newsletterSubscribers)
      .values({
        email,
        userId: req.authUser?.id ?? null,
      })
      .onConflictDoNothing();

    res.status(201).json({
      ok: true,
      message: 'Subscribed to Islam Script updates.',
    });
  } catch (err) {
    console.error('Newsletter error:', err);
    res.status(500).json({ error: 'Unable to subscribe right now.' });
  }
});

// ────────────────────────────────────────────────────────────
// CRON & ADMIN ENDPOINTS
// ────────────────────────────────────────────────────────────

app.post('/api/cron/sync', async (req, res) => {
  const cronSecret = process.env['CRON_SECRET'];
  const authHeader = req.headers.authorization;
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    res.status(401).json({ error: 'Unauthorized cron call.' });
    return;
  }
  const result = await syncYouTubeChannel();
  res.json(result);
});

async function isAdminClaimed(): Promise<boolean> {
  const claimed = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.role, 'admin'), or(isNotNull(users.googleId), isNotNull(users.passwordHash))))
    .limit(1);
  return Boolean(claimed[0]);
}

app.get('/api/admin/bootstrap-status', async (_req, res) => {
  try {
    const envPasscode = (process.env['ADMIN_PASSCODE'] || '').trim();
    if (envPasscode.length > 0) {
      res.json({ canClaim: false, requiresPasscode: true });
      return;
    }
    const claimed = await isAdminClaimed();
    res.json({ canClaim: !claimed, requiresPasscode: false });
  } catch (err) {
    console.error('Admin bootstrap status error:', err);
    res.status(500).json({ error: 'Unable to check admin status.' });
  }
});

app.post('/api/admin/passcode-login', authLimiter, async (req, res) => {
  const envPasscode = (process.env['ADMIN_PASSCODE'] || '').trim();
  if (!envPasscode) {
    res.status(400).json({ error: 'Admin passcode login is not configured.' });
    return;
  }

  const schema = z.object({ passcode: z.string().min(1) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Passcode is required.' });
    return;
  }

  const expectedDigest = crypto.createHash('sha256').update(envPasscode).digest();
  const providedDigest = crypto.createHash('sha256').update(parsed.data.passcode.trim()).digest();
  if (!crypto.timingSafeEqual(expectedDigest, providedDigest)) {
    res.status(401).json({ error: 'Invalid admin passcode.' });
    return;
  }

  const adminEmail = getAdminEmail();
  const existing = await db.select().from(users).where(eq(users.email, adminEmail)).limit(1);
  let adminUser = existing[0];
  if (!adminUser) {
    const inserted = await db
      .insert(users)
      .values({
        uid: `admin_${generateRandomToken(12)}`,
        name: 'Islam Script Admin',
        email: adminEmail,
        provider: 'credentials',
        emailVerified: true,
        role: 'admin',
      })
      .returning();
    adminUser = inserted[0]!;
  } else if (adminUser.role !== 'admin' || !adminUser.emailVerified) {
    const updated = await db
      .update(users)
      .set({ role: 'admin', emailVerified: true, updatedAt: new Date() })
      .where(eq(users.id, adminUser.id))
      .returning();
    adminUser = updated[0]!;
  }

  const sessionId = await createDbSession(adminUser.id, true);
  setSessionCookie(res, sessionId, true);
  res.json({
    user: {
      id: adminUser.id,
      uid: adminUser.uid,
      name: adminUser.name,
      email: adminUser.email,
      image: adminUser.image,
      provider: adminUser.provider,
      emailVerified: adminUser.emailVerified,
      role: adminUser.role,
    },
  });
});

app.post('/api/admin/claim', authLimiter, async (req: AuthRequest, res) => {
  const envPasscode = (process.env['ADMIN_PASSCODE'] || '').trim();
  if (envPasscode.length > 0) {
    res.status(403).json({ error: 'Admin access is managed by ADMIN_PASSCODE.' });
    return;
  }

  try {
    // Allow already-signed-in verified user to claim first-run admin if unclaimed
    if (req.authUser && req.authUser.emailVerified && req.body?.useCurrentAccount === true) {
      const result = await db.transaction(async (tx) => {
        const alreadyClaimed = await tx
          .select({ id: users.id })
          .from(users)
          .where(and(eq(users.role, 'admin'), or(isNotNull(users.googleId), isNotNull(users.passwordHash))))
          .limit(1);
        if (alreadyClaimed[0]) return null;

        const updated = await tx
          .update(users)
          .set({ role: 'admin', updatedAt: new Date() })
          .where(eq(users.id, req.authUser!.id))
          .returning();
        return updated[0] ?? null;
      });

      if (!result) {
        res.status(403).json({ error: 'Admin access has already been claimed.' });
        return;
      }

      const sessionId = await createDbSession(result.id, true);
      setSessionCookie(res, sessionId, true);
      res.json({
        user: {
          id: result.id,
          uid: result.uid,
          name: result.name,
          email: result.email,
          image: result.image,
          provider: result.provider,
          emailVerified: result.emailVerified,
          role: result.role,
        },
      });
      return;
    }

    const claimSchema = z
      .object({
        name: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(120),
        email: z.string().trim().email('Please enter a valid email address.').max(200),
        password: z
          .string()
          .min(8, 'Password must be at least 8 characters.')
          .max(128)
          .refine((v) => /[a-zA-Z]/.test(v) && /\d/.test(v), {
            message: 'Password must contain at least one letter and one number.',
          }),
        confirmPassword: z.string(),
      })
      .refine((d) => d.password === d.confirmPassword, {
        message: 'Passwords do not match.',
        path: ['confirmPassword'],
      });

    const parsed = claimSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid admin setup input.' });
      return;
    }

    const email = parsed.data.email.toLowerCase();
    const passwordHash = hashPassword(parsed.data.password);
    const cleanName = sanitizePlainText(parsed.data.name);

    const claimedUser = await db.transaction(async (tx) => {
      const alreadyClaimed = await tx
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.role, 'admin'), or(isNotNull(users.googleId), isNotNull(users.passwordHash))))
        .limit(1);
      if (alreadyClaimed[0]) return null;

      const existing = await tx.select().from(users).where(eq(users.email, email)).limit(1);
      if (existing[0]) {
        const updated = await tx
          .update(users)
          .set({
            name: cleanName,
            passwordHash,
            emailVerified: true,
            role: 'admin',
            updatedAt: new Date(),
          })
          .where(eq(users.id, existing[0].id))
          .returning();
        return updated[0] ?? null;
      }

      const inserted = await tx
        .insert(users)
        .values({
          uid: `admin_${generateRandomToken(12)}`,
          name: cleanName,
          email,
          passwordHash,
          provider: 'credentials',
          emailVerified: true,
          role: 'admin',
        })
        .returning();
      return inserted[0] ?? null;
    });

    if (!claimedUser) {
      res.status(403).json({ error: 'Admin access has already been claimed. Please log in.' });
      return;
    }

    const sessionId = await createDbSession(claimedUser.id, true);
    setSessionCookie(res, sessionId, true);
    res.status(201).json({
      user: {
        id: claimedUser.id,
        uid: claimedUser.uid,
        name: claimedUser.name,
        email: claimedUser.email,
        image: claimedUser.image,
        provider: claimedUser.provider,
        emailVerified: claimedUser.emailVerified,
        role: claimedUser.role,
      },
    });
  } catch (err) {
    console.error('Admin claim error:', err);
    res.status(500).json({ error: 'Unable to complete admin setup.' });
  }
});

app.get('/api/admin/overview', requireAdmin, async (_req, res) => {
  try {
    const allWorks = await db.select().from(works).orderBy(asc(works.sortOrder), desc(works.createdAt));
    const allChapters = await db
      .select({
        id: chapters.id,
        workId: chapters.workId,
        number: chapters.number,
        titleEn: chapters.titleEn,
        titleAr: chapters.titleAr,
        youtubeVideoId: chapters.youtubeVideoId,
        audioUrl: chapters.audioUrl,
        durationSeconds: chapters.durationSeconds,
      })
      .from(chapters)
      .orderBy(asc(chapters.workId), asc(chapters.number));
    const allSections = await db.select().from(sections).orderBy(asc(sections.sortOrder));
    const allPlaylists = await db.select().from(playlists).orderBy(asc(playlists.sortOrder), desc(playlists.id));
    const allVideos = await db.select().from(videos).orderBy(desc(videos.publishedAt));
    const messages = await db
      .select()
      .from(contactMessages)
      .orderBy(desc(contactMessages.createdAt))
      .limit(100);
    const stats = await db.select().from(channelStats).limit(1);
    const subscribers = await db
      .select({ id: newsletterSubscribers.id })
      .from(newsletterSubscribers);

    res.json({
      works: allWorks,
      chapters: allChapters,
      sections: allSections,
      playlists: allPlaylists,
      videos: allVideos,
      messages,
      channelStats: stats[0] ?? null,
      newsletterCount: subscribers.length,
    });
  } catch (err) {
    console.error('Admin overview error:', err);
    res.status(500).json({ error: 'Unable to load admin overview.' });
  }
});

app.get('/api/admin/backup', requireAdmin, async (_req, res) => {
  try {
    const [
      usersRows,
      verificationTokensRows,
      sessionsRows,
      channelStatsRows,
      sectionsRows,
      worksRows,
      chaptersRows,
      playlistsRows,
      videosRows,
      savedWorksRows,
      savedPlaylistsRows,
      savedVideosRows,
      readingProgressRows,
      bookmarksRows,
      notesRows,
      watchProgressRows,
      contactMessagesRows,
      newsletterSubscribersRows,
    ] = await Promise.all([
      db
        .select({
          id: users.id,
          uid: users.uid,
          name: users.name,
          email: users.email,
          image: users.image,
          provider: users.provider,
          googleId: users.googleId,
          emailVerified: users.emailVerified,
          role: users.role,
          createdAt: users.createdAt,
          updatedAt: users.updatedAt,
        })
        .from(users)
        .orderBy(asc(users.id)),
      db
        .select({
          id: verificationTokens.id,
          userId: verificationTokens.userId,
          type: verificationTokens.type,
          expiresAt: verificationTokens.expiresAt,
          codeExpiresAt: verificationTokens.codeExpiresAt,
          usedAt: verificationTokens.usedAt,
          attempts: verificationTokens.attempts,
          createdAt: verificationTokens.createdAt,
        })
        .from(verificationTokens)
        .orderBy(asc(verificationTokens.id)),
      db
        .select({
          userId: sessions.userId,
          rememberMe: sessions.rememberMe,
          expiresAt: sessions.expiresAt,
          createdAt: sessions.createdAt,
        })
        .from(sessions)
        .orderBy(asc(sessions.createdAt)),
      db.select().from(channelStats).orderBy(asc(channelStats.id)),
      db.select().from(sections).orderBy(asc(sections.id)),
      db.select().from(works).orderBy(asc(works.id)),
      db.select().from(chapters).orderBy(asc(chapters.id)),
      db.select().from(playlists).orderBy(asc(playlists.id)),
      db.select().from(videos).orderBy(asc(videos.id)),
      db.select().from(savedWorks).orderBy(asc(savedWorks.id)),
      db.select().from(savedPlaylists).orderBy(asc(savedPlaylists.id)),
      db.select().from(savedVideos).orderBy(asc(savedVideos.id)),
      db.select().from(readingProgress).orderBy(asc(readingProgress.id)),
      db.select().from(bookmarks).orderBy(asc(bookmarks.id)),
      db.select().from(notes).orderBy(asc(notes.id)),
      db.select().from(watchProgress).orderBy(asc(watchProgress.id)),
      db.select().from(contactMessages).orderBy(asc(contactMessages.id)),
      db.select().from(newsletterSubscribers).orderBy(asc(newsletterSubscribers.id)),
    ]);

    const tables = {
      users: usersRows,
      verification_tokens: verificationTokensRows,
      sessions: sessionsRows,
      channel_stats: channelStatsRows,
      sections: sectionsRows,
      works: worksRows,
      chapters: chaptersRows,
      playlists: playlistsRows,
      videos: videosRows,
      saved_works: savedWorksRows,
      saved_playlists: savedPlaylistsRows,
      saved_videos: savedVideosRows,
      reading_progress: readingProgressRows,
      bookmarks: bookmarksRows,
      notes: notesRows,
      watch_progress: watchProgressRows,
      contact_messages: contactMessagesRows,
      newsletter_subscribers: newsletterSubscribersRows,
    };

    const recordCounts = Object.fromEntries(
      Object.entries(tables).map(([tableName, rows]) => [tableName, rows.length]),
    );

    const exportedAt = new Date().toISOString();
    const dateStamp = exportedAt.slice(0, 10);
    const backupPayload = {
      app: 'Islam Script',
      database: 'postgresql',
      exportedAt,
      tableCount: Object.keys(tables).length,
      recordCounts,
      tables,
    };

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="islam-script-backup-${dateStamp}.json"`,
    );
    res.setHeader('Cache-Control', 'no-store');
    res.send(JSON.stringify(backupPayload, null, 2));
  } catch (err) {
    console.error('Admin full backup error:', err);
    res.status(500).json({ error: 'Unable to export database backup.' });
  }
});

app.post('/api/admin/upload-image', requireAdmin, async (req, res) => {
  try {
    const rawData = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
    if (!rawData) {
      res.status(400).json({ error: 'Image file payload is required.' });
      return;
    }

    const base64Payload = rawData.includes(',') ? rawData.split(',')[1] ?? '' : rawData;
    const buffer = Buffer.from(base64Payload, 'base64');
    if (buffer.length === 0) {
      res.status(400).json({ error: 'Uploaded image file is empty.' });
      return;
    }
    if (buffer.length > 5 * 1024 * 1024) {
      res.status(400).json({ error: 'Image size must be 5 MB or less.' });
      return;
    }

    const detected = detectImageMagicBytes(buffer);
    if (!detected) {
      res.status(400).json({ error: 'Only valid JPG, PNG, WebP, or GIF images are supported.' });
      return;
    }

    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    const fileName = `${crypto.randomUUID()}.${detected.ext}`;
    const resolvedPath = path.resolve(UPLOADS_DIR, fileName);
    if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }

    await fs.promises.writeFile(resolvedPath, buffer);
    res.status(201).json({ url: `/uploads/${fileName}` });
  } catch (err) {
    console.error('Admin image upload error:', err);
    res.status(500).json({ error: 'Unable to save uploaded image.' });
  }
});

app.put('/api/admin/site-photos', requireAdmin, async (req, res) => {
  const hasHero = req.body && Object.prototype.hasOwnProperty.call(req.body, 'heroImage');
  const hasLogo = req.body && Object.prototype.hasOwnProperty.call(req.body, 'logoImage');
  if (!hasHero && !hasLogo) {
    res.status(400).json({ error: 'Provide heroImage or logoImage to update.' });
    return;
  }

  let nextBannerUrl: string | null | undefined;
  if (hasHero) {
    const rawHero = typeof req.body?.heroImage === 'string' ? req.body.heroImage : '';
    const safeHero = rawHero.trim() === '' ? null : validateSafeImageUrl(rawHero);
    if (rawHero.trim() !== '' && !safeHero) {
      res.status(400).json({ error: 'Please provide a valid http(s) URL or uploaded photo path.' });
      return;
    }
    nextBannerUrl = safeHero;
  }

  let nextAvatarUrl: string | null | undefined;
  if (hasLogo) {
    const rawLogo = typeof req.body?.logoImage === 'string' ? req.body.logoImage : '';
    const safeLogo = rawLogo.trim() === '' ? null : validateSafeImageUrl(rawLogo);
    if (rawLogo.trim() !== '' && !safeLogo) {
      res.status(400).json({ error: 'Please provide a valid http(s) URL or uploaded logo path.' });
      return;
    }
    nextAvatarUrl = safeLogo;
  }

  try {
    const stats = await db.select().from(channelStats).limit(1);
    if (!stats[0]) {
      const handle = (process.env['YOUTUBE_CHANNEL_HANDLE'] || 'islamscript').replace(/^@/, '');
      const inserted = await db
        .insert(channelStats)
        .values({
          channelHandle: handle,
          channelTitle: 'Islam Script',
          subscriberCount: 0,
          videoCount: 0,
          viewCount: 0,
          bannerUrl: nextBannerUrl ?? null,
          avatarUrl: nextAvatarUrl ?? null,
          syncSource: 'seed',
        })
        .returning();
      res.json({ channelStats: inserted[0] });
      return;
    }
    const updated = await db
      .update(channelStats)
      .set({
        ...(nextBannerUrl !== undefined ? { bannerUrl: nextBannerUrl } : {}),
        ...(nextAvatarUrl !== undefined ? { avatarUrl: nextAvatarUrl } : {}),
      })
      .where(eq(channelStats.id, stats[0].id))
      .returning();
    res.json({ channelStats: updated[0] });
  } catch (err) {
    console.error('Admin site photos error:', err);
    res.status(500).json({ error: 'Unable to update site photo.' });
  }
});

app.post('/api/admin/sync-youtube', requireAdmin, async (_req, res) => {
  const result = await syncYouTubeChannel();
  res.json(result);
});

app.post('/api/admin/works', requireAdmin, async (req, res) => {
  const schema = z.object({
    slug: z.string().trim().min(2).max(120),
    titleEn: z.string().trim().min(2).max(240),
    titleAr: z.string().trim().max(240).optional().default(''),
    author: z.string().trim().max(200).optional().default(''),
    authorAr: z.string().trim().max(200).optional().default(''),
    translator: z.string().trim().max(200).optional().default(''),
    category: z.string().trim().min(2).max(100),
    description: z.string().trim().max(5000).optional().default(''),
    coverImage: z.string().trim().max(1000).optional().default('/src/assets/images/cover_quran_illumination_1797118773707.jpg'),
    youtubeLink: z.string().trim().max(500).optional().default(''),
    language: z.string().trim().max(80).optional().default('English / Arabic'),
    hasText: z.boolean().optional().default(true),
    hasAudio: z.boolean().optional().default(false),
    hasVideo: z.boolean().optional().default(false),
    rightsNote: z.string().trim().min(2).max(500),
    isFeatured: z.boolean().optional().default(false),
    isPublished: z.boolean().optional().default(true),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid work fields.' });
    return;
  }

  const safeCover = validateSafeImageUrl(parsed.data.coverImage);
  if (!safeCover) {
    res.status(400).json({ error: 'Invalid cover image URL.' });
    return;
  }

  let parsedYoutubeId: string | null = null;
  if (parsed.data.youtubeLink) {
    const yt = parseYouTubeInput(parsed.data.youtubeLink);
    if (!yt) {
      res.status(400).json({
        error: 'Please enter a valid YouTube video or playlist link (youtube.com or youtu.be).',
      });
      return;
    }
    parsedYoutubeId = yt.storedValue;
  }

  try {
    const { youtubeLink: _ignored, ...workFields } = parsed.data;
    const created = await db
      .insert(works)
      .values({
        ...workFields,
        coverImage: safeCover,
        youtubePlaylistId: parsedYoutubeId,
        hasVideo: parsedYoutubeId ? true : workFields.hasVideo,
      })
      .returning();
    res.status(201).json({ work: created[0] });
  } catch (err) {
    console.error('Admin create work error:', err);
    res.status(500).json({ error: 'Unable to create work. Ensure slug is unique.' });
  }
});

app.put('/api/admin/works/:id', requireAdmin, async (req, res) => {
  const id = Number(req.params['id']);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: 'Invalid work ID.' });
    return;
  }

  const schema = z.object({
    titleEn: z.string().trim().min(2).max(240).optional(),
    titleAr: z.string().trim().max(240).optional(),
    author: z.string().trim().max(200).optional(),
    authorAr: z.string().trim().max(200).optional(),
    translator: z.string().trim().max(200).optional(),
    category: z.string().trim().max(100).optional(),
    description: z.string().trim().max(5000).optional(),
    coverImage: z.string().trim().max(1000).optional(),
    youtubeLink: z.string().trim().max(500).optional(),
    rightsNote: z.string().trim().max(500).optional(),
    hasText: z.boolean().optional(),
    hasAudio: z.boolean().optional(),
    hasVideo: z.boolean().optional(),
    isFeatured: z.boolean().optional(),
    isPublished: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid update fields.' });
    return;
  }

  let validatedCover: string | undefined;
  if (parsed.data.coverImage !== undefined) {
    const safeCover = validateSafeImageUrl(parsed.data.coverImage);
    if (!safeCover) {
      res.status(400).json({ error: 'Please provide a valid cover image URL or upload.' });
      return;
    }
    validatedCover = safeCover;
  }

  let nextYoutubePlaylistId: string | null | undefined;
  let forceHasVideo: boolean | undefined;
  if (parsed.data.youtubeLink !== undefined) {
    if (parsed.data.youtubeLink === '') {
      nextYoutubePlaylistId = null;
      forceHasVideo = false;
    } else {
      const yt = parseYouTubeInput(parsed.data.youtubeLink);
      if (!yt) {
        res.status(400).json({
          error: 'Please enter a valid YouTube video or playlist URL (youtube.com or youtu.be).',
        });
        return;
      }
      nextYoutubePlaylistId = yt.storedValue;
      forceHasVideo = true;
    }
  }

  try {
    const { youtubeLink: _ignored, ...restFields } = parsed.data;
    const updated = await db
      .update(works)
      .set({
        ...restFields,
        ...(validatedCover !== undefined ? { coverImage: validatedCover } : {}),
        ...(nextYoutubePlaylistId !== undefined ? { youtubePlaylistId: nextYoutubePlaylistId } : {}),
        ...(forceHasVideo !== undefined && restFields.hasVideo === undefined ? { hasVideo: forceHasVideo } : {}),
        updatedAt: new Date(),
      })
      .where(eq(works.id, id))
      .returning();
    res.json({ work: updated[0] });
  } catch (err) {
    console.error('Admin update work error:', err);
    res.status(500).json({ error: 'Unable to update work.' });
  }
});

app.put('/api/admin/books/bulk-cover', requireAdmin, async (req, res) => {
  const schema = z.object({
    coverImage: z.string().trim().min(1).max(1000),
    scope: z.enum(['works', 'all_catalog']).optional().default('works'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Cover image URL is required.' });
    return;
  }

  const safeCover = validateSafeImageUrl(parsed.data.coverImage);
  if (!safeCover) {
    res.status(400).json({ error: 'Please provide a valid cover image URL or upload.' });
    return;
  }

  try {
    const updatedWorks = await db
      .update(works)
      .set({ coverImage: safeCover, updatedAt: new Date() })
      .returning({ id: works.id });

    let updatedPlaylistsCount = 0;
    if (parsed.data.scope === 'all_catalog') {
      const updatedPlaylists = await db
        .update(playlists)
        .set({ coverImage: safeCover, lastUpdatedAt: new Date() })
        .returning({ id: playlists.id });
      updatedPlaylistsCount = updatedPlaylists.length;
    }

    res.json({
      ok: true,
      coverImage: safeCover,
      updatedWorksCount: updatedWorks.length,
      updatedPlaylistsCount,
    });
  } catch (err) {
    console.error('Admin bulk cover update error:', err);
    res.status(500).json({ error: 'Unable to update book covers.' });
  }
});

app.post('/api/admin/playlists', requireAdmin, async (req, res) => {
  const schema = z.object({
    titleEn: z.string().trim().min(2, 'Playlist or series title is required.').max(240),
    titleAr: z.string().trim().max(240).optional().default(''),
    category: z.string().trim().min(2, 'Category is required.').max(100),
    kind: z.enum(['playlist', 'course', 'podcast']).optional().default('playlist'),
    description: z.string().trim().max(5000).optional().default(''),
    coverImage: z.string().trim().max(1000).optional().default(''),
    youtubeLink: z.string().trim().max(500).optional().default(''),
    videoLinks: z
      .array(
        z.object({
          youtubeLink: z.string().trim().min(5).max(500),
          title: z.string().trim().max(240).optional().default(''),
          thumbnail: z.string().trim().max(1000).optional().default(''),
        }),
      )
      .max(50)
      .optional()
      .default([]),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid playlist fields.' });
    return;
  }

  let storedYoutubeId = `seed-pl-${crypto.randomUUID().slice(0, 12)}`;
  let firstVideoThumb: string | null = null;
  if (parsed.data.youtubeLink) {
    const yt = parseYouTubeInput(parsed.data.youtubeLink);
    if (!yt) {
      res.status(400).json({
        error: 'Please enter a valid YouTube video or playlist URL (youtube.com or youtu.be).',
      });
      return;
    }
    storedYoutubeId = yt.storedValue;
    if (yt.kind === 'video') {
      firstVideoThumb = `https://i.ytimg.com/vi/${yt.id}/maxresdefault.jpg`;
    }
  }

  let safeCover =
    firstVideoThumb || '/src/assets/images/cover_quran_illumination_1797118773707.jpg';
  if (parsed.data.coverImage) {
    const validated = validateSafeImageUrl(parsed.data.coverImage);
    if (!validated) {
      res.status(400).json({ error: 'Please provide a valid cover image URL or upload.' });
      return;
    }
    safeCover = validated;
  }

  const baseSlug =
    parsed.data.titleEn
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 80) || 'series';

  try {
    const existingSlug = await db
      .select({ id: playlists.id })
      .from(playlists)
      .where(eq(playlists.slug, baseSlug))
      .limit(1);
    const slug = existingSlug[0]
      ? `${baseSlug}-${crypto.randomUUID().slice(0, 6)}`
      : baseSlug;

    const insertedPlaylistRows = await db
      .insert(playlists)
      .values({
        youtubePlaylistId: storedYoutubeId,
        slug,
        titleEn: parsed.data.titleEn,
        titleAr: parsed.data.titleAr || null,
        description: parsed.data.description || null,
        coverImage: safeCover,
        category: parsed.data.category,
        videoCount: 0,
        isPodcast: parsed.data.kind === 'podcast',
        isCourse: parsed.data.kind === 'course',
        lastUpdatedAt: new Date(),
      })
      .returning();

    let createdPlaylist = insertedPlaylistRows[0]!;
    const createdVideos: Array<typeof videos.$inferSelect> = [];
    let skippedVideosCount = 0;

    if (parsed.data.videoLinks.length > 0) {
      const videoType =
        parsed.data.kind === 'podcast'
          ? 'podcast'
          : parsed.data.kind === 'course'
            ? 'course'
            : 'video';
      const seenIds = new Set<string>();
      const candidateItems: Array<{
        ytId: string;
        title: string;
        thumb: string;
      }> = [];

      for (let i = 0; i < parsed.data.videoLinks.length; i++) {
        const entry = parsed.data.videoLinks[i]!;
        const yt = parseYouTubeInput(entry.youtubeLink);
        if (!yt || yt.kind !== 'video' || seenIds.has(yt.id)) {
          skippedVideosCount++;
          continue;
        }
        seenIds.add(yt.id);
        let thumb = `https://i.ytimg.com/vi/${yt.id}/maxresdefault.jpg`;
        if (entry.thumbnail) {
          const validThumb = validateSafeImageUrl(entry.thumbnail);
          if (validThumb) thumb = validThumb;
        }
        candidateItems.push({
          ytId: yt.id,
          title: entry.title || `${createdPlaylist.titleEn} — Part ${candidateItems.length + 1}`,
          thumb,
        });
      }

      if (candidateItems.length > 0) {
        const existingRows = await db
          .select({ youtubeVideoId: videos.youtubeVideoId })
          .from(videos)
          .where(
            inArray(
              videos.youtubeVideoId,
              candidateItems.map((c) => c.ytId),
            ),
          );
        const existingSet = new Set(existingRows.map((r) => r.youtubeVideoId));

        for (let i = 0; i < candidateItems.length; i++) {
          const item = candidateItems[i]!;
          if (existingSet.has(item.ytId)) {
            skippedVideosCount++;
            continue;
          }
          const vidRows = await db
            .insert(videos)
            .values({
              youtubeVideoId: item.ytId,
              playlistId: createdPlaylist.id,
              title: item.title,
              thumbnail: item.thumb,
              type: videoType,
              category: createdPlaylist.category,
              episodeNumber: createdVideos.length + 1,
            })
            .returning();
          if (vidRows[0]) createdVideos.push(vidRows[0]);
        }

        if (createdVideos.length > 0) {
          const updatedPl = await db
            .update(playlists)
            .set({
              videoCount: createdVideos.length,
              lastUpdatedAt: new Date(),
            })
            .where(eq(playlists.id, createdPlaylist.id))
            .returning();
          if (updatedPl[0]) createdPlaylist = updatedPl[0];
        }
      }
    }

    res.status(201).json({
      playlist: createdPlaylist,
      videos: createdVideos,
      addedVideosCount: createdVideos.length,
      skippedVideosCount,
    });
  } catch (err) {
    const pgCode =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    if (pgCode === '23505') {
      res.status(400).json({ error: 'That YouTube link is already assigned to another playlist or series.' });
      return;
    }
    console.error('Admin create playlist error:', err);
    res.status(500).json({ error: 'Unable to create playlist or series.' });
  }
});

app.put('/api/admin/playlists/:id', requireAdmin, async (req, res) => {
  const id = Number(req.params['id']);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: 'Invalid playlist ID.' });
    return;
  }

  const schema = z.object({
    coverImage: z.string().trim().min(1).max(1000).optional(),
    youtubeLink: z.string().trim().max(500).optional(),
    titleEn: z.string().trim().min(2).max(240).optional(),
    titleAr: z.string().trim().max(240).optional(),
    category: z.string().trim().min(2).max(100).optional(),
    description: z.string().trim().max(5000).optional(),
    isPodcast: z.boolean().optional(),
    isCourse: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid playlist update fields.' });
    return;
  }

  if (
    parsed.data.coverImage === undefined &&
    parsed.data.youtubeLink === undefined &&
    parsed.data.titleEn === undefined &&
    parsed.data.titleAr === undefined &&
    parsed.data.category === undefined &&
    parsed.data.description === undefined &&
    parsed.data.isPodcast === undefined &&
    parsed.data.isCourse === undefined
  ) {
    res.status(400).json({ error: 'Provide at least one playlist field to update.' });
    return;
  }

  let safeCover: string | undefined;
  if (parsed.data.coverImage !== undefined) {
    const validated = validateSafeImageUrl(parsed.data.coverImage);
    if (!validated) {
      res.status(400).json({ error: 'Please provide a valid cover image URL or upload.' });
      return;
    }
    safeCover = validated;
  }

  let nextYoutubePlaylistId: string | undefined;
  if (parsed.data.youtubeLink !== undefined) {
    if (parsed.data.youtubeLink === '') {
      nextYoutubePlaylistId = `seed-pl-${id}-${Date.now()}`;
    } else {
      const yt = parseYouTubeInput(parsed.data.youtubeLink);
      if (!yt) {
        res.status(400).json({
          error: 'Please enter a valid YouTube video or playlist URL (youtube.com or youtu.be).',
        });
        return;
      }
      nextYoutubePlaylistId = yt.storedValue;
    }
  }

  try {
    const updated = await db
      .update(playlists)
      .set({
        ...(safeCover !== undefined ? { coverImage: safeCover } : {}),
        ...(nextYoutubePlaylistId !== undefined ? { youtubePlaylistId: nextYoutubePlaylistId } : {}),
        ...(parsed.data.titleEn !== undefined ? { titleEn: parsed.data.titleEn } : {}),
        ...(parsed.data.titleAr !== undefined ? { titleAr: parsed.data.titleAr || null } : {}),
        ...(parsed.data.category !== undefined ? { category: parsed.data.category } : {}),
        ...(parsed.data.description !== undefined ? { description: parsed.data.description || null } : {}),
        ...(parsed.data.isPodcast !== undefined ? { isPodcast: parsed.data.isPodcast } : {}),
        ...(parsed.data.isCourse !== undefined ? { isCourse: parsed.data.isCourse } : {}),
        lastUpdatedAt: new Date(),
      })
      .where(eq(playlists.id, id))
      .returning();

    if (!updated[0]) {
      res.status(404).json({ error: 'Playlist or series not found.' });
      return;
    }
    res.json({ playlist: updated[0] });
  } catch (err) {
    const pgCode =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    if (pgCode === '23505') {
      res.status(400).json({ error: 'That YouTube link is already assigned to another series.' });
      return;
    }
    console.error('Admin update playlist error:', err);
    res.status(500).json({ error: 'Unable to update playlist or series.' });
  }
});

app.delete('/api/admin/playlists/:id', requireAdmin, async (req, res) => {
  const id = Number(req.params['id']);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: 'Invalid playlist ID.' });
    return;
  }
  const deleted = await db.delete(playlists).where(eq(playlists.id, id)).returning({ id: playlists.id });
  if (!deleted[0]) {
    res.status(404).json({ error: 'Playlist or series not found.' });
    return;
  }
  res.json({ ok: true });
});

app.post('/api/admin/videos', requireAdmin, async (req, res) => {
  const schema = z.object({
    title: z.string().trim().min(2, 'Video title is required.').max(240),
    titleAr: z.string().trim().max(240).optional().default(''),
    youtubeLink: z.string().trim().min(5, 'YouTube link or video ID is required.').max(500),
    type: z.enum(['video', 'short', 'podcast', 'course']).optional().default('video'),
    category: z.string().trim().min(2).max(100).optional().default('History'),
    thumbnail: z.string().trim().max(1000).optional().default(''),
    description: z.string().trim().max(5000).optional().default(''),
    playlistId: z.number().int().positive().nullable().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid video fields.' });
    return;
  }

  const yt = parseYouTubeInput(parsed.data.youtubeLink);
  if (!yt || yt.kind !== 'video') {
    res.status(400).json({
      error: 'Please enter a valid YouTube video or Shorts link (youtube.com or youtu.be).',
    });
    return;
  }

  let safeThumb = `https://i.ytimg.com/vi/${yt.id}/maxresdefault.jpg`;
  if (parsed.data.thumbnail.trim()) {
    const validated = validateSafeImageUrl(parsed.data.thumbnail);
    if (!validated) {
      res.status(400).json({ error: 'Please provide a valid thumbnail image URL or upload.' });
      return;
    }
    safeThumb = validated;
  }

  try {
    let episodeNumber: number | null = null;
    if (parsed.data.playlistId) {
      const parentRows = await db
        .select({ id: playlists.id })
        .from(playlists)
        .where(eq(playlists.id, parsed.data.playlistId))
        .limit(1);
      if (!parentRows[0]) {
        res.status(400).json({ error: 'Selected playlist or series was not found.' });
        return;
      }
      const existingEpisodes = await db
        .select({ id: videos.id })
        .from(videos)
        .where(eq(videos.playlistId, parsed.data.playlistId));
      episodeNumber = existingEpisodes.length + 1;
    }

    const created = await db
      .insert(videos)
      .values({
        youtubeVideoId: yt.id,
        playlistId: parsed.data.playlistId ?? null,
        title: parsed.data.title,
        titleAr: parsed.data.titleAr || null,
        description: parsed.data.description || null,
        thumbnail: safeThumb,
        type: parsed.data.type,
        category: parsed.data.category,
        episodeNumber,
      })
      .returning();

    if (parsed.data.playlistId) {
      const totalEpisodes = await db
        .select({ id: videos.id })
        .from(videos)
        .where(eq(videos.playlistId, parsed.data.playlistId));
      await db
        .update(playlists)
        .set({ videoCount: totalEpisodes.length, lastUpdatedAt: new Date() })
        .where(eq(playlists.id, parsed.data.playlistId));
    }

    res.status(201).json({ video: created[0] });
  } catch (err) {
    const pgCode = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code) : '';
    if (pgCode === '23505') {
      res.status(400).json({ error: 'That YouTube video link is already added to the library.' });
      return;
    }
    console.error('Admin create video error:', err);
    res.status(500).json({ error: 'Unable to add video right now.' });
  }
});

app.post('/api/admin/videos/bulk', requireAdmin, async (req, res) => {
  const itemSchema = z.object({
    youtubeLink: z.string().trim().min(5).max(500),
    title: z.string().trim().max(240).optional().default(''),
    type: z.enum(['video', 'short', 'podcast', 'course']).optional().default('video'),
    category: z.string().trim().min(2).max(100).optional().default('Battles & History'),
    thumbnail: z.string().trim().max(1000).optional().default(''),
    playlistId: z.number().int().positive().nullable().optional(),
  });
  const schema = z.object({
    items: z.array(itemSchema).min(1, 'Provide at least one YouTube video link.').max(50),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid bulk video payload.' });
    return;
  }

  try {
    const playlistIds = Array.from(
      new Set(
        parsed.data.items
          .map((i) => i.playlistId)
          .filter((id): id is number => typeof id === 'number'),
      ),
    );
    const validPlaylistSet = new Set<number>();
    if (playlistIds.length > 0) {
      const found = await db
        .select({ id: playlists.id })
        .from(playlists)
        .where(inArray(playlists.id, playlistIds));
      for (const row of found) validPlaylistSet.add(row.id);
    }

    const errors: string[] = [];
    const seenBatchIds = new Set<string>();
    const prepared: Array<{
      youtubeVideoId: string;
      title: string;
      thumbnail: string;
      type: 'video' | 'short' | 'podcast' | 'course';
      category: string;
      playlistId: number | null;
    }> = [];
    let skippedCount = 0;

    for (let idx = 0; idx < parsed.data.items.length; idx++) {
      const entry = parsed.data.items[idx]!;
      const yt = parseYouTubeInput(entry.youtubeLink);
      if (!yt || yt.kind !== 'video') {
        skippedCount++;
        errors.push(`Line ${idx + 1}: Not a valid YouTube video or Shorts URL.`);
        continue;
      }
      if (seenBatchIds.has(yt.id)) {
        skippedCount++;
        continue;
      }
      seenBatchIds.add(yt.id);

      let thumb = `https://i.ytimg.com/vi/${yt.id}/maxresdefault.jpg`;
      if (entry.thumbnail) {
        const validThumb = validateSafeImageUrl(entry.thumbnail);
        if (!validThumb) {
          skippedCount++;
          errors.push(`Line ${idx + 1}: Invalid thumbnail URL.`);
          continue;
        }
        thumb = validThumb;
      }

      const safePlaylistId =
        entry.playlistId && validPlaylistSet.has(entry.playlistId) ? entry.playlistId : null;

      prepared.push({
        youtubeVideoId: yt.id,
        title: entry.title || `Islam Script Video (${yt.id})`,
        thumbnail: thumb,
        type: entry.type,
        category: entry.category,
        playlistId: safePlaylistId,
      });
    }

    const insertedVideos: Array<typeof videos.$inferSelect> = [];
    if (prepared.length > 0) {
      const existingRows = await db
        .select({ youtubeVideoId: videos.youtubeVideoId })
        .from(videos)
        .where(
          inArray(
            videos.youtubeVideoId,
            prepared.map((p) => p.youtubeVideoId),
          ),
        );
      const existingSet = new Set(existingRows.map((r) => r.youtubeVideoId));

      const episodeCountByPlaylist = new Map<number, number>();
      for (const pid of validPlaylistSet) {
        const countRows = await db
          .select({ id: videos.id })
          .from(videos)
          .where(eq(videos.playlistId, pid));
        episodeCountByPlaylist.set(pid, countRows.length);
      }

      const touchedPlaylists = new Set<number>();
      for (const item of prepared) {
        if (existingSet.has(item.youtubeVideoId)) {
          skippedCount++;
          continue;
        }
        let nextEp: number | null = null;
        if (item.playlistId) {
          nextEp = (episodeCountByPlaylist.get(item.playlistId) ?? 0) + 1;
          episodeCountByPlaylist.set(item.playlistId, nextEp);
          touchedPlaylists.add(item.playlistId);
        }
        const rows = await db
          .insert(videos)
          .values({
            youtubeVideoId: item.youtubeVideoId,
            playlistId: item.playlistId,
            title: item.title,
            thumbnail: item.thumbnail,
            type: item.type,
            category: item.category,
            episodeNumber: nextEp,
          })
          .returning();
        if (rows[0]) insertedVideos.push(rows[0]);
      }

      for (const pid of touchedPlaylists) {
        await db
          .update(playlists)
          .set({
            videoCount: episodeCountByPlaylist.get(pid) ?? 0,
            lastUpdatedAt: new Date(),
          })
          .where(eq(playlists.id, pid));
      }
    }

    if (insertedVideos.length === 0 && errors.length > 0 && skippedCount === parsed.data.items.length) {
      res.status(400).json({
        error: errors[0] || 'No valid new YouTube video links found.',
        addedCount: 0,
        skippedCount,
        errors,
      });
      return;
    }

    res.status(insertedVideos.length > 0 ? 201 : 200).json({
      videos: insertedVideos,
      addedCount: insertedVideos.length,
      skippedCount,
      errors,
    });
  } catch (err) {
    console.error('Admin bulk add videos error:', err);
    res.status(500).json({ error: 'Unable to add video links right now.' });
  }
});

app.put('/api/admin/videos/:id', requireAdmin, async (req, res) => {
  const id = Number(req.params['id']);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: 'Invalid video ID.' });
    return;
  }

  const schema = z.object({
    thumbnail: z.string().trim().min(1).max(1000).optional(),
    youtubeLink: z.string().trim().max(500).optional(),
    title: z.string().trim().min(2).max(240).optional(),
    titleAr: z.string().trim().max(240).optional(),
    category: z.string().trim().min(2).max(100).optional(),
    type: z.enum(['video', 'short', 'podcast', 'course']).optional(),
    description: z.string().trim().max(5000).optional(),
    playlistId: z.number().int().positive().nullable().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid video update fields.' });
    return;
  }

  if (
    parsed.data.thumbnail === undefined &&
    parsed.data.youtubeLink === undefined &&
    parsed.data.title === undefined &&
    parsed.data.titleAr === undefined &&
    parsed.data.category === undefined &&
    parsed.data.type === undefined &&
    parsed.data.description === undefined &&
    parsed.data.playlistId === undefined
  ) {
    res.status(400).json({ error: 'No video update fields were provided.' });
    return;
  }

  let safeThumb: string | undefined;
  if (parsed.data.thumbnail !== undefined) {
    const validated = validateSafeImageUrl(parsed.data.thumbnail);
    if (!validated) {
      res.status(400).json({ error: 'Please provide a valid thumbnail URL or upload.' });
      return;
    }
    safeThumb = validated;
  }

  let nextYoutubeVideoId: string | undefined;
  if (parsed.data.youtubeLink !== undefined) {
    if (parsed.data.youtubeLink === '') {
      nextYoutubeVideoId = `seed-vid-${id}-${Date.now()}`;
    } else {
      const yt = parseYouTubeInput(parsed.data.youtubeLink);
      if (!yt || yt.kind !== 'video') {
        res.status(400).json({
          error: 'Please enter a valid YouTube video or Shorts URL (youtube.com or youtu.be).',
        });
        return;
      }
      nextYoutubeVideoId = yt.id;
    }
  }

  try {
    const updated = await db
      .update(videos)
      .set({
        ...(safeThumb !== undefined ? { thumbnail: safeThumb } : {}),
        ...(nextYoutubeVideoId !== undefined ? { youtubeVideoId: nextYoutubeVideoId } : {}),
        ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
        ...(parsed.data.titleAr !== undefined ? { titleAr: parsed.data.titleAr || null } : {}),
        ...(parsed.data.category !== undefined ? { category: parsed.data.category } : {}),
        ...(parsed.data.type !== undefined ? { type: parsed.data.type } : {}),
        ...(parsed.data.description !== undefined ? { description: parsed.data.description || null } : {}),
        ...(parsed.data.playlistId !== undefined ? { playlistId: parsed.data.playlistId } : {}),
      })
      .where(eq(videos.id, id))
      .returning();

    if (!updated[0]) {
      res.status(404).json({ error: 'Video not found.' });
      return;
    }
    res.json({ video: updated[0] });
  } catch (err) {
    const pgCode = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code) : '';
    if (pgCode === '23505') {
      res.status(400).json({ error: 'That YouTube video link is already linked to another video.' });
      return;
    }
    console.error('Admin update video error:', err);
    res.status(500).json({ error: 'Unable to update video.' });
  }
});

app.delete('/api/admin/videos/:id', requireAdmin, async (req, res) => {
  const id = Number(req.params['id']);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: 'Invalid video ID.' });
    return;
  }
  await db.delete(videos).where(eq(videos.id, id));
  res.json({ ok: true });
});

app.delete('/api/admin/works/:id', requireAdmin, async (req, res) => {
  const id = Number(req.params['id']);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: 'Invalid work ID.' });
    return;
  }
  await db.delete(works).where(eq(works.id, id));
  res.json({ ok: true });
});

app.post('/api/admin/works/:id/chapters', requireAdmin, async (req, res) => {
  const workId = Number(req.params['id']);
  if (!Number.isFinite(workId)) {
    res.status(400).json({ error: 'Invalid work ID.' });
    return;
  }

  const schema = z.object({
    number: z.number().int().positive(),
    titleEn: z.string().trim().min(1).max(240),
    titleAr: z.string().trim().max(240).optional().default(''),
    contentMarkdown: z.string().optional().default(''),
    contentArabic: z.string().optional().default(''),
    youtubeVideoId: z.string().trim().max(500).optional().default(''),
    audioUrl: z.string().trim().max(500).optional().default(''),
    durationSeconds: z.number().int().min(0).optional().default(0),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid chapter input.' });
    return;
  }

  let cleanVideoId: string | null = null;
  if (parsed.data.youtubeVideoId) {
    const yt = parseYouTubeInput(parsed.data.youtubeVideoId);
    if (!yt || yt.kind !== 'video') {
      res.status(400).json({
        error: 'Please enter a valid YouTube video URL (youtube.com/watch?v=... or youtu.be/...) or 11-character video ID.',
      });
      return;
    }
    cleanVideoId = yt.id;
  }

  try {
    const created = await db
      .insert(chapters)
      .values({
        workId,
        number: parsed.data.number,
        titleEn: parsed.data.titleEn,
        titleAr: parsed.data.titleAr || null,
        contentMarkdown: parsed.data.contentMarkdown || null,
        contentArabic: parsed.data.contentArabic || null,
        youtubeVideoId: cleanVideoId,
        audioUrl: parsed.data.audioUrl || null,
        durationSeconds: parsed.data.durationSeconds,
      })
      .returning();

    if (cleanVideoId) {
      await db.update(works).set({ hasVideo: true, updatedAt: new Date() }).where(eq(works.id, workId));
    }

    res.status(201).json({ chapter: created[0] });
  } catch (err) {
    console.error('Admin add chapter error:', err);
    res.status(500).json({ error: 'Unable to create chapter.' });
  }
});

app.put('/api/admin/chapters/:id', requireAdmin, async (req, res) => {
  const id = Number(req.params['id']);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: 'Invalid chapter ID.' });
    return;
  }

  const schema = z.object({
    youtubeLink: z.string().trim().max(500).optional(),
    titleEn: z.string().trim().min(1).max(240).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid chapter update input.' });
    return;
  }

  let cleanVideoId: string | null | undefined;
  if (parsed.data.youtubeLink !== undefined) {
    if (parsed.data.youtubeLink === '') {
      cleanVideoId = null;
    } else {
      const yt = parseYouTubeInput(parsed.data.youtubeLink);
      if (!yt || yt.kind !== 'video') {
        res.status(400).json({
          error: 'Please enter a valid YouTube video URL or 11-character video ID for this chapter.',
        });
        return;
      }
      cleanVideoId = yt.id;
    }
  }

  try {
    const updated = await db
      .update(chapters)
      .set({
        ...(cleanVideoId !== undefined ? { youtubeVideoId: cleanVideoId } : {}),
        ...(parsed.data.titleEn !== undefined ? { titleEn: parsed.data.titleEn } : {}),
      })
      .where(eq(chapters.id, id))
      .returning();

    const chapterRow = updated[0];
    if (!chapterRow) {
      res.status(404).json({ error: 'Chapter not found.' });
      return;
    }
    if (cleanVideoId) {
      await db
        .update(works)
        .set({ hasVideo: true, updatedAt: new Date() })
        .where(eq(works.id, chapterRow.workId));
    }

    res.json({ chapter: chapterRow });
  } catch (err) {
    console.error('Admin update chapter error:', err);
    res.status(500).json({ error: 'Unable to update chapter.' });
  }
});

app.post('/api/admin/import-playlist', requireAdmin, async (req, res) => {
  const rawInput =
    typeof req.body?.playlistInput === 'string'
      ? req.body.playlistInput
      : typeof req.body?.playlistUrlOrId === 'string'
        ? req.body.playlistUrlOrId
        : '';
  const schema = z.object({
    playlistInput: z.string().trim().min(5),
    category: z.string().trim().min(2).max(100),
    author: z.string().trim().max(200).optional().default(''),
    rightsNote: z.string().trim().max(500).optional(),
  });
  const parsed = schema.safeParse({ ...req.body, playlistInput: rawInput });
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide a valid YouTube playlist ID or URL and category.' });
    return;
  }

  try {
    const result = await importYoutubePlaylistAsWork(parsed.data);
    res.status(201).json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to import YouTube playlist.';
    res.status(400).json({ error: msg });
  }
});

app.put('/api/admin/sections/:id', requireAdmin, async (req, res) => {
  const id = Number(req.params['id']);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: 'Invalid section ID.' });
    return;
  }
  const schema = z.object({
    sortOrder: z.number().int().min(0).max(100).optional(),
    isVisibleOnHome: z.boolean().optional(),
    titleEn: z.string().trim().min(2).max(120).optional(),
    titleAr: z.string().trim().max(120).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid section update.' });
    return;
  }

  const updated = await db
    .update(sections)
    .set(parsed.data)
    .where(eq(sections.id, id))
    .returning();
  res.json({ section: updated[0] });
});

app.patch('/api/admin/messages/:id', requireAdmin, async (req, res) => {
  const id = Number(req.params['id']);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: 'Invalid message ID.' });
    return;
  }
  const updated = await db
    .update(contactMessages)
    .set({ isRead: true })
    .where(eq(contactMessages.id, id))
    .returning();
  res.json({ message: updated[0] });
});

app.use('/api', (err: unknown, _req: Request, res: Response, next: express.NextFunction) => {
  if (err && typeof err === 'object') {
    const status =
      'status' in err && typeof (err as { status?: unknown }).status === 'number'
        ? (err as { status: number }).status
        : 'statusCode' in err && typeof (err as { statusCode?: unknown }).statusCode === 'number'
          ? (err as { statusCode: number }).statusCode
          : 500;
    const type = 'type' in err ? String((err as { type?: unknown }).type) : '';
    if (type === 'entity.too.large' || status === 413) {
      res.status(413).json({ error: 'Uploaded image is too large. Please choose a smaller image.' });
      return;
    }
    if (status >= 400 && status < 500) {
      res.status(status).json({ error: 'Invalid request payload.' });
      return;
    }
  }
  next(err);
});

// ────────────────────────────────────────────────────────────
// VITE DEV MIDDLEWARE OR PRODUCTION STATIC SERVING
// ────────────────────────────────────────────────────────────

async function startServer() {
  if (process.env['NODE_ENV'] !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Islam Script server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Islam Script server:', err);
  process.exit(1);
});
