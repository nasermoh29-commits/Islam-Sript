# Islam Script — Digital Library & Channel Hub

**Read. Listen. Reflect.**  
*Illuminating Hearts and Minds Through Knowledge*

A full-stack digital library and media platform for **Islam Script** (`https://www.youtube.com/@islamscript`), built with React, Vite, Express, TypeScript, Tailwind CSS, PostgreSQL + Drizzle ORM, and Firebase Authentication.

---

## Key Features

- **Home Shelves**: Hero with live YouTube Data API v3 subscriber/video/view counts, Continue Reading/Listening for signed-in users, Featured Works, Qur'an, Hadith, Messengers & Prophets, Latest Videos, Shorts, and all 19 Podcast Series.
- **Digital Library & Bilingual Reader**: Filterable catalog (`Qur'an`, `Tafsir`, `Hadith`, `History`, `Theology`, `Spirituality & Sufism`, `Philosophy`, `Scholars' Works`, `Science & Cosmos`), distraction-free reader with Dark / Sepia / Light themes, adjustable font size and line spacing, side-by-side Arabic (`RTL`) + English view, bookmarks, private study notes, and persistent audiobook mini-player.
- **YouTube Integration**: Syncs channel stats, playlists, videos, and Shorts from YouTube Data API v3, plus an Admin playlist-to-work importer.
- **Authentication & Security**: One-click Google Sign-In (auto-granting Admin role only when verified email matches `ADMIN_EMAIL`), email/password registration with `scrypt` password hashing, 24-hour verification link + 15-minute 6-digit code, HTTP-only `SameSite=None; Secure` session cookies, Origin CSRF verification, rate-limiting, and sanitized Markdown rendering.

---

## Setup Guide

### 1. Environment Variables (`.env` / AI Studio Secrets)

- `ADMIN_EMAIL` — Admin Google email (default: `mohammedalamrani@gmail.com`)
- `CONTACT_RECIPIENT_EMAIL` — Destination email for contact form messages
- `YOUTUBE_API_KEY` — YouTube Data API v3 key from Google Cloud Console
- `YOUTUBE_CHANNEL_HANDLE` — `islamscript`
- `EMAIL_SERVER_HOST`, `EMAIL_SERVER_PORT`, `EMAIL_SERVER_USER`, `EMAIL_SERVER_PASSWORD`, `EMAIL_FROM` — SMTP credentials (e.g. Resend SMTP `smtp.resend.com:587` or SendGrid)
- `CRON_SECRET` — Bearer token protecting `POST /api/cron/sync`
- `AUTH_SECRET` — Optional explicit session HMAC secret

### 2. Google OAuth / Firebase Auth

Firebase Authentication is provisioned via `firebase-applet-config.json`. Ensure your deployment domain is added to **Authorized Domains** in the Firebase Console (`Authentication -> Settings -> Authorized domains`) if deploying outside AI Studio.

### 3. YouTube Data API v3 Key

1. Open [Google Cloud Console](https://console.cloud.google.com/apis/library/youtube.googleapis.com) and enable **YouTube Data API v3**.
2. Create an API Key under **APIs & Services -> Credentials**.
3. Save it as `YOUTUBE_API_KEY` in Secrets, then open **Admin Studio** (`/admin`) and click **Sync YouTube Data API** (or trigger `POST /api/cron/sync` with `Authorization: Bearer <CRON_SECRET>`).

### 4. Local Run & Production Build

```bash
npm install
npm run dev      # Starts Express + Vite on port 3000
npm run build    # Builds Vite frontend bundle into dist/
npm run start    # Runs production Express server on port 3000
```
