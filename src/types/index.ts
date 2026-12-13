export interface User {
  id: number;
  uid: string;
  name: string;
  email: string;
  image: string | null;
  provider: string;
  emailVerified: boolean;
  role: string;
}

export interface ChannelStats {
  id: number;
  channelHandle: string;
  channelId: string | null;
  channelTitle: string;
  subscriberCount: number;
  videoCount: number;
  viewCount: number;
  avatarUrl: string | null;
  bannerUrl: string | null;
  lastSyncedAt: string | null;
  syncSource: string;
}

export interface SectionItem {
  id: number;
  slug: string;
  titleEn: string;
  titleAr: string | null;
  sortOrder: number;
  kind: 'works' | 'videos' | 'shorts' | 'playlists' | 'podcasts';
  isVisibleOnHome: boolean;
}

export interface Work {
  id: number;
  slug: string;
  titleEn: string;
  titleAr: string | null;
  author: string | null;
  authorAr: string | null;
  translator: string | null;
  category: string;
  description: string | null;
  coverImage: string | null;
  language: string;
  hasText: boolean;
  hasAudio: boolean;
  hasVideo: boolean;
  youtubePlaylistId: string | null;
  rightsNote: string;
  isFeatured: boolean;
  isPublished: boolean;
  sortOrder: number;
}

export interface ChapterSummary {
  id: number;
  workId: number;
  number: number;
  titleEn: string;
  titleAr: string | null;
  youtubeVideoId: string | null;
  audioUrl: string | null;
  durationSeconds: number;
  hasText?: boolean;
}

export interface ChapterDetail extends ChapterSummary {
  contentMarkdown: string | null;
  contentArabic: string | null;
}

export interface PlaylistItem {
  id: number;
  youtubePlaylistId: string;
  sectionId: number | null;
  workId: number | null;
  slug: string;
  titleEn: string;
  titleAr: string | null;
  description: string | null;
  coverImage: string | null;
  category: string;
  videoCount: number;
  isPodcast: boolean;
  isCourse: boolean;
  lastUpdatedAt: string;
}

export interface VideoItem {
  id: number;
  youtubeVideoId: string;
  playlistId: number | null;
  chapterId: number | null;
  title: string;
  titleAr: string | null;
  description: string | null;
  thumbnail: string | null;
  type: 'video' | 'short' | 'podcast' | 'course';
  category: string;
  episodeNumber: number | null;
  durationSeconds: number;
  viewCount: number;
  publishedAt: string;
}

export interface ContinueItem {
  workId: number;
  slug: string;
  titleEn: string;
  titleAr: string | null;
  coverImage: string | null;
  chapterNumber: number;
  chapterTitleEn: string;
  scrollPosition: number;
  audioPositionSeconds: number;
  updatedAt: string;
}

export interface BookmarkItem {
  id: number;
  chapterId: number;
  position: number;
  label: string;
  createdAt: string;
  chapterTitleEn?: string;
  chapterNumber?: number;
  workSlug?: string;
  workTitleEn?: string;
}

export interface NoteItem {
  id: number;
  chapterId: number;
  selectedText: string | null;
  noteText: string;
  createdAt: string;
  chapterTitleEn?: string;
  chapterNumber?: number;
  workSlug?: string;
  workTitleEn?: string;
}

export interface AudioTrack {
  workId: number;
  workSlug: string;
  workTitleEn: string;
  chapterId: number;
  chapterNumber: number;
  chapterTitleEn: string;
  chapterTitleAr?: string | null;
  youtubeVideoId: string | null;
  audioUrl: string | null;
  coverImage: string | null;
  workYoutubePlaylistId?: string | null;
  durationSeconds: number;
  initialPositionSeconds?: number;
  playlistChapters?: ChapterSummary[];
}
