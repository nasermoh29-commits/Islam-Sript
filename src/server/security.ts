import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import sanitizeHtml from 'sanitize-html';

// Ephemeral fallback signing key when AUTH_SECRET is not set in env
const runtimeSecret =
  process.env['AUTH_SECRET'] && process.env['AUTH_SECRET'].length >= 16
    ? process.env['AUTH_SECRET']
    : (globalThis.__islamScriptAuthSecret ??= crypto.randomBytes(32).toString('hex'));

declare global {
  var __islamScriptAuthSecret: string | undefined;
  var __islamScriptRateLimits: Map<string, { count: number; resetAt: number }> | undefined;
}

export function getAuthSecret(): string {
  return runtimeSecret;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function generateRandomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('hex');
}

export function generateSixDigitCode(): string {
  const num = crypto.randomInt(0, 1_000_000);
  return num.toString().padStart(6, '0');
}

export function hashSecretValue(value: string): string {
  return crypto.createHmac('sha256', runtimeSecret).update(value).digest('hex');
}

export function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function sanitizeReaderHtml(dirtyHtml: string): string {
  return sanitizeHtml(dirtyHtml, {
    allowedTags: [
      'h1',
      'h2',
      'h3',
      'h4',
      'p',
      'br',
      'hr',
      'blockquote',
      'ul',
      'ol',
      'li',
      'strong',
      'em',
      'b',
      'i',
      'sup',
      'sub',
      'span',
      'div',
      'a',
    ],
    allowedAttributes: {
      a: ['href', 'rel', 'target'],
      span: ['dir', 'lang', 'class'],
      div: ['dir', 'lang', 'class'],
      p: ['dir', 'lang'],
    },
    allowedSchemes: ['http', 'https', 'mailto'],
  });
}

export function sanitizePlainText(value: string): string {
  return sanitizeHtml(value, { allowedTags: [], allowedAttributes: {} }).trim();
}

const MAX_RATE_LIMIT_KEYS = 5000;

export function createRateLimiter(bucket: string, maxRequests: number, windowMs: number) {
  if (!globalThis.__islamScriptRateLimits) {
    globalThis.__islamScriptRateLimits = new Map();
  }
  const store = globalThis.__islamScriptRateLimits;

  return (req: Request, res: Response, next: NextFunction): void => {
    const ip =
      (typeof req.headers['x-forwarded-for'] === 'string'
        ? req.headers['x-forwarded-for'].split(',')[0]?.trim()
        : undefined) ||
      req.ip ||
      'unknown';
    const key = `${bucket}:${ip}`;
    const now = Date.now();

    if (store.size > MAX_RATE_LIMIT_KEYS) {
      for (const [k, v] of store.entries()) {
        if (v.resetAt <= now) store.delete(k);
      }
      if (store.size > MAX_RATE_LIMIT_KEYS) {
        store.clear();
      }
    }

    const entry = store.get(key);
    if (!entry || entry.resetAt <= now) {
      store.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    if (entry.count >= maxRequests) {
      const retryAfter = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfter));
      res.status(429).json({
        error: `Too many requests. Please try again in ${retryAfter} seconds.`,
      });
      return;
    }

    entry.count += 1;
    next();
  };
}

export function verifyMutationOrigin(req: Request, res: Response, next: NextFunction): void {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    next();
    return;
  }

  // Bearer token auth is not ambient cookie auth
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    next();
    return;
  }

  // Check Origin when cookie is present
  const hasCookie = Boolean(req.cookies?.['islam_script_session']);
  if (!hasCookie) {
    next();
    return;
  }

  const origin = req.headers.origin;
  if (!origin) {
    // Allow X-Requested-With fallback for same-origin fetch when Origin header is stripped
    if (req.headers['x-requested-with'] === 'IslamScriptClient') {
      next();
      return;
    }
    res.status(403).json({ error: 'Forbidden: Missing Origin header.' });
    return;
  }

  const allowedOrigins = new Set<string>();
  const appUrl = process.env['APP_URL'];
  if (appUrl && appUrl !== 'MY_APP_URL') {
    try {
      allowedOrigins.add(new URL(appUrl).origin);
    } catch {
      // ignore invalid APP_URL
    }
  }
  const hostCandidates = new Set<string>();
  const forwardedHost = req.headers['x-forwarded-host'];
  if (typeof forwardedHost === 'string') {
    for (const part of forwardedHost.split(',')) {
      const h = part.trim();
      if (h) hostCandidates.add(h);
    }
  }
  if (typeof req.headers.host === 'string' && req.headers.host.trim()) {
    hostCandidates.add(req.headers.host.trim());
  }
  const proto =
    typeof req.headers['x-forwarded-proto'] === 'string'
      ? req.headers['x-forwarded-proto'].split(',')[0]?.trim()
      : req.protocol || 'https';
  for (const host of hostCandidates) {
    allowedOrigins.add(`${proto}://${host}`);
    allowedOrigins.add(`https://${host}`);
    allowedOrigins.add(`http://${host}`);
  }

  if (!allowedOrigins.has(origin)) {
    res.status(403).json({ error: 'Forbidden: Invalid request origin.' });
    return;
  }

  next();
}

export function detectImageMagicBytes(buf: Buffer): { ext: string; mime: string } | null {
  if (buf.length < 12) return null;

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { ext: 'png', mime: 'image/png' };
  }

  // GIF: GIF87a or GIF89a
  const gifHeader = buf.subarray(0, 6).toString('ascii');
  if (gifHeader === 'GIF87a' || gifHeader === 'GIF89a') {
    return { ext: 'gif', mime: 'image/gif' };
  }

  // WEBP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }

  return null;
}

export function validateSafeImageUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  // Allow safe root-relative app paths like /uploads/... or /src/assets/images/...
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    if (/[\s<>"'`\\]/.test(trimmed)) return null;
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

const YT_VIDEO_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
const YT_PLAYLIST_ID_RE = /^[a-zA-Z0-9_-]{10,64}$/;
const YT_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
  'www.youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);

export function parseYouTubeInput(
  raw: string,
): { kind: 'video' | 'playlist'; id: string; storedValue: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Raw YouTube playlist ID (e.g., PL..., UU..., OL...)
  if (/^(PL|UU|FL|RD|OL)[a-zA-Z0-9_-]{8,62}$/.test(trimmed)) {
    return { kind: 'playlist', id: trimmed, storedValue: trimmed };
  }

  // Raw 11-character YouTube video ID
  if (YT_VIDEO_ID_RE.test(trimmed)) {
    return { kind: 'video', id: trimmed, storedValue: `ytv:${trimmed}` };
  }

  // Full YouTube URL
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    if (!YT_HOSTS.has(url.hostname.toLowerCase())) return null;

    if (url.hostname.toLowerCase().endsWith('youtu.be')) {
      const seg = url.pathname.split('/').filter(Boolean)[0] || '';
      if (YT_VIDEO_ID_RE.test(seg)) {
        return { kind: 'video', id: seg, storedValue: `ytv:${seg}` };
      }
      return null;
    }

    const vParam = url.searchParams.get('v')?.trim() || '';
    const listParam = url.searchParams.get('list')?.trim() || '';

    if (url.pathname.startsWith('/playlist') && YT_PLAYLIST_ID_RE.test(listParam)) {
      return { kind: 'playlist', id: listParam, storedValue: listParam };
    }

    if (YT_VIDEO_ID_RE.test(vParam)) {
      return { kind: 'video', id: vParam, storedValue: `ytv:${vParam}` };
    }

    const parts = url.pathname.split('/').filter(Boolean);
    if (
      parts.length >= 2 &&
      (parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live') &&
      YT_VIDEO_ID_RE.test(parts[1] || '')
    ) {
      const vid = parts[1]!;
      return { kind: 'video', id: vid, storedValue: `ytv:${vid}` };
    }

    if (YT_PLAYLIST_ID_RE.test(listParam)) {
      return { kind: 'playlist', id: listParam, storedValue: listParam };
    }
  } catch {
    return null;
  }

  return null;
}
