import {
  bigint,
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash'),
  image: text('image'),
  provider: text('provider').notNull().default('credentials'),
  googleId: text('google_id').unique(),
  emailVerified: boolean('email_verified').notNull().default(false),
  role: text('role').notNull().default('user'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const verificationTokens = pgTable('verification_tokens', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  tokenHash: text('token_hash').notNull(),
  codeHash: text('code_hash'),
  type: text('type').notNull(), // 'email_verification' | 'password_reset'
  expiresAt: timestamp('expires_at').notNull(),
  codeExpiresAt: timestamp('code_expires_at'),
  usedAt: timestamp('used_at'),
  attempts: integer('attempts').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const sessions = pgTable('sessions', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  rememberMe: boolean('remember_me').notNull().default(false),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const channelStats = pgTable('channel_stats', {
  id: serial('id').primaryKey(),
  channelHandle: text('channel_handle').notNull().unique(),
  channelId: text('channel_id'),
  channelTitle: text('channel_title').notNull().default('Islam Script'),
  subscriberCount: integer('subscriber_count').notNull().default(0),
  videoCount: integer('video_count').notNull().default(0),
  viewCount: bigint('view_count', { mode: 'number' }).notNull().default(0),
  avatarUrl: text('avatar_url'),
  bannerUrl: text('banner_url'),
  lastSyncedAt: timestamp('last_synced_at'),
  syncSource: text('sync_source').notNull().default('seed'),
});

export const sections = pgTable('sections', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  titleEn: text('title_en').notNull(),
  titleAr: text('title_ar'),
  sortOrder: integer('sort_order').notNull().default(0),
  kind: text('kind').notNull(), // 'works' | 'videos' | 'shorts' | 'playlists' | 'podcasts'
  isVisibleOnHome: boolean('is_visible_on_home').notNull().default(true),
});

export const works = pgTable('works', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  titleEn: text('title_en').notNull(),
  titleAr: text('title_ar'),
  author: text('author'),
  authorAr: text('author_ar'),
  translator: text('translator'),
  category: text('category').notNull(),
  description: text('description'),
  coverImage: text('cover_image'),
  language: text('language').notNull().default('English / Arabic'),
  hasText: boolean('has_text').notNull().default(true),
  hasAudio: boolean('has_audio').notNull().default(false),
  hasVideo: boolean('has_video').notNull().default(false),
  youtubePlaylistId: text('youtube_playlist_id'),
  rightsNote: text('rights_note').notNull().default('Original educational presentation by Islam Script'),
  isFeatured: boolean('is_featured').notNull().default(false),
  isPublished: boolean('is_published').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const chapters = pgTable('chapters', {
  id: serial('id').primaryKey(),
  workId: integer('work_id')
    .references(() => works.id, { onDelete: 'cascade' })
    .notNull(),
  number: integer('number').notNull(),
  titleEn: text('title_en').notNull(),
  titleAr: text('title_ar'),
  contentMarkdown: text('content_markdown'),
  contentArabic: text('content_arabic'),
  youtubeVideoId: text('youtube_video_id'),
  audioUrl: text('audio_url'),
  durationSeconds: integer('duration_seconds').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const playlists = pgTable('playlists', {
  id: serial('id').primaryKey(),
  youtubePlaylistId: text('youtube_playlist_id').notNull().unique(),
  sectionId: integer('section_id').references(() => sections.id, { onDelete: 'set null' }),
  workId: integer('work_id').references(() => works.id, { onDelete: 'set null' }),
  slug: text('slug').notNull().unique(),
  titleEn: text('title_en').notNull(),
  titleAr: text('title_ar'),
  description: text('description'),
  coverImage: text('cover_image'),
  category: text('category').notNull(),
  videoCount: integer('video_count').notNull().default(0),
  isPodcast: boolean('is_podcast').notNull().default(false),
  isCourse: boolean('is_course').notNull().default(false),
  lastUpdatedAt: timestamp('last_updated_at').defaultNow().notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const videos = pgTable('videos', {
  id: serial('id').primaryKey(),
  youtubeVideoId: text('youtube_video_id').notNull().unique(),
  playlistId: integer('playlist_id').references(() => playlists.id, { onDelete: 'set null' }),
  chapterId: integer('chapter_id').references(() => chapters.id, { onDelete: 'set null' }),
  title: text('title').notNull(),
  titleAr: text('title_ar'),
  description: text('description'),
  thumbnail: text('thumbnail'),
  type: text('type').notNull().default('video'), // 'video' | 'short' | 'podcast' | 'course'
  category: text('category').notNull().default('General'),
  episodeNumber: integer('episode_number'),
  durationSeconds: integer('duration_seconds').notNull().default(0),
  viewCount: integer('view_count').notNull().default(0),
  publishedAt: timestamp('published_at').defaultNow().notNull(),
});

export const savedWorks = pgTable(
  'saved_works',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    workId: integer('work_id')
      .references(() => works.id, { onDelete: 'cascade' })
      .notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('saved_works_user_work_idx').on(t.userId, t.workId)],
);

export const savedPlaylists = pgTable(
  'saved_playlists',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    playlistId: integer('playlist_id')
      .references(() => playlists.id, { onDelete: 'cascade' })
      .notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('saved_playlists_user_playlist_idx').on(t.userId, t.playlistId)],
);

export const savedVideos = pgTable(
  'saved_videos',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    videoId: integer('video_id')
      .references(() => videos.id, { onDelete: 'cascade' })
      .notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('saved_videos_user_video_idx').on(t.userId, t.videoId)],
);

export const readingProgress = pgTable(
  'reading_progress',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    workId: integer('work_id')
      .references(() => works.id, { onDelete: 'cascade' })
      .notNull(),
    chapterId: integer('chapter_id')
      .references(() => chapters.id, { onDelete: 'cascade' })
      .notNull(),
    scrollPosition: integer('scroll_position').notNull().default(0),
    audioPositionSeconds: integer('audio_position_seconds').notNull().default(0),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('reading_progress_user_work_idx').on(t.userId, t.workId)],
);

export const bookmarks = pgTable('bookmarks', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  chapterId: integer('chapter_id')
    .references(() => chapters.id, { onDelete: 'cascade' })
    .notNull(),
  position: integer('position').notNull().default(0),
  label: text('label').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notes = pgTable('notes', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  chapterId: integer('chapter_id')
    .references(() => chapters.id, { onDelete: 'cascade' })
    .notNull(),
  selectedText: text('selected_text'),
  noteText: text('note_text').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const watchProgress = pgTable(
  'watch_progress',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    videoId: integer('video_id')
      .references(() => videos.id, { onDelete: 'cascade' })
      .notNull(),
    watched: boolean('watched').notNull().default(true),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('watch_progress_user_video_idx').on(t.userId, t.videoId)],
);

export const contactMessages = pgTable('contact_messages', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  subject: text('subject'),
  message: text('message').notNull(),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const newsletterSubscribers = pgTable('newsletter_subscribers', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
