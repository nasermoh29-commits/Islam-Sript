import { apiFetch } from './firebase.ts';
import { resolveAssetUrl } from './format.ts';
import type {
  ChannelStats,
  ChapterDetail,
  ChapterSummary,
  PlaylistItem,
  SectionItem,
  VideoItem,
  Work,
} from '../types/index.ts';

export interface StaticCatalog {
  channelStats: ChannelStats | null;
  sections: SectionItem[];
  works: Work[];
  chapters: ChapterDetail[];
  playlists: PlaylistItem[];
  videos: VideoItem[];
}

let cachedCatalogPromise: Promise<StaticCatalog> | null = null;

export async function getStaticCatalog(): Promise<StaticCatalog> {
  if (!cachedCatalogPromise) {
    cachedCatalogPromise = fetch(resolveAssetUrl('/static-catalog.json'))
      .then((res) => {
        if (!res.ok) throw new Error('Static catalog unavailable');
        return res.json() as Promise<StaticCatalog>;
      })
      .catch(() => ({
        channelStats: null,
        sections: [],
        works: [],
        chapters: [],
        playlists: [],
        videos: [],
      }));
  }
  return cachedCatalogPromise;
}

export async function fetchApiOrFallback<T>(
  apiPath: string,
  fallbackBuilder: (catalog: StaticCatalog) => T,
  options?: { useAuth?: boolean },
): Promise<T> {
  try {
    const res = options?.useAuth
      ? await apiFetch(apiPath)
      : await fetch(apiPath, { credentials: 'include' });
    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.includes('application/json')) {
      return (await res.json()) as T;
    }
  } catch {
    // Fall back to bundled static catalog when API server is unavailable (e.g. GitHub Pages)
  }

  const catalog = await getStaticCatalog();
  return fallbackBuilder(catalog);
}

export function buildHomeFallback(catalog: StaticCatalog) {
  const featured = catalog.works.filter((w) => w.isFeatured);
  return {
    channelStats: catalog.channelStats,
    catalogStats: {
      totalWorks: catalog.works.length,
      totalSeries: catalog.playlists.length,
      totalAudioWorks: catalog.works.filter((w) => w.hasAudio).length,
    },
    sections: catalog.sections,
    featuredWorks: featured.length > 0 ? featured : catalog.works.slice(0, 6),
    playlistsBySection: {
      quran: catalog.playlists.filter((p) => !p.isPodcast && p.category === "Qur'an"),
      hadith: catalog.playlists.filter((p) => !p.isPodcast && p.category === 'Hadith'),
      prophets: catalog.playlists.filter(
        (p) => !p.isPodcast && p.category === 'Messengers & Prophets',
      ),
    },
    latestVideos: catalog.videos.filter((v) => v.type === 'video').slice(0, 12),
    latestShorts: catalog.videos.filter((v) => v.type === 'short').slice(0, 12),
    podcastSeries: catalog.playlists.filter((p) => p.isPodcast),
    continueItems: [],
  };
}

export function buildLibraryFallback(
  catalog: StaticCatalog,
  params: { category: string; author: string; format: string; q: string },
) {
  const qLower = params.q.trim().toLowerCase();
  const authors = Array.from(
    new Set(
      catalog.works
        .map((w) => w.author?.trim())
        .filter((a): a is string => Boolean(a)),
    ),
  ).sort();

  const filtered = catalog.works.filter((w) => {
    if (params.category !== 'All' && w.category !== params.category) return false;
    if (params.author !== 'All' && w.author !== params.author) return false;
    if (params.format === 'read' && !w.hasText) return false;
    if (params.format === 'listen' && !w.hasAudio) return false;
    if (params.format === 'watch' && !w.hasVideo && !w.youtubePlaylistId) return false;
    if (qLower) {
      const hay = `${w.titleEn} ${w.titleAr || ''} ${w.author || ''} ${w.description || ''}`.toLowerCase();
      if (!hay.includes(qLower)) return false;
    }
    return true;
  });

  return { works: filtered, authors };
}

export function buildWorkDetailFallback(catalog: StaticCatalog, slug: string) {
  const work = catalog.works.find((w) => w.slug === slug);
  if (!work) return null;
  const chapters: ChapterSummary[] = catalog.chapters
    .filter((c) => c.workId === work.id)
    .sort((a, b) => a.number - b.number)
    .map((c) => ({
      id: c.id,
      workId: c.workId,
      number: c.number,
      titleEn: c.titleEn,
      titleAr: c.titleAr,
      youtubeVideoId: c.youtubeVideoId,
      audioUrl: c.audioUrl,
      durationSeconds: c.durationSeconds,
      hasText: Boolean(c.contentMarkdown || c.contentArabic),
    }));
  return {
    work,
    chapters,
    isSaved: false,
    progress: null,
  };
}

export function buildReaderFallback(
  catalog: StaticCatalog,
  slug: string,
  chapterNumber: number,
) {
  const detail = buildWorkDetailFallback(catalog, slug);
  if (!detail) return null;
  const chapter = catalog.chapters.find(
    (c) => c.workId === detail.work.id && c.number === chapterNumber,
  );
  if (!chapter) return null;
  return {
    work: detail.work,
    chapter,
    chapters: detail.chapters,
    bookmarks: [],
    notes: [],
    progress: null,
  };
}

export function buildListenFallback(catalog: StaticCatalog) {
  const audioWorks = catalog.works
    .filter((w) => w.hasAudio)
    .map((w) => ({
      ...w,
      chapters: catalog.chapters
        .filter((c) => c.workId === w.id)
        .sort((a, b) => a.number - b.number)
        .map((c) => ({
          id: c.id,
          workId: c.workId,
          number: c.number,
          titleEn: c.titleEn,
          titleAr: c.titleAr,
          youtubeVideoId: c.youtubeVideoId,
          audioUrl: c.audioUrl,
          durationSeconds: c.durationSeconds,
          hasText: Boolean(c.contentMarkdown || c.contentArabic),
        })),
    }));
  const quranPlaylists = catalog.playlists.filter(
    (p) => p.category === "Qur'an" || p.category === "Qur'an & Tafsir",
  );
  return { audioWorks, quranPlaylists };
}

export function buildVideosFallback(
  catalog: StaticCatalog,
  params: { type: 'video' | 'short'; sort: 'latest' | 'popular' | 'oldest'; category?: string },
) {
  let list = catalog.videos.filter((v) => v.type === params.type);
  if (params.category && params.category !== 'All') {
    list = list.filter((v) => v.category === params.category);
  }
  list = [...list].sort((a, b) => {
    if (params.sort === 'popular') return b.viewCount - a.viewCount;
    const diff = new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
    return params.sort === 'oldest' ? -diff : diff;
  });
  return { videos: list, watchedVideoIds: [] as number[] };
}

export function buildVideoDetailFallback(catalog: StaticCatalog, idStr: string) {
  const id = Number(idStr);
  const video = catalog.videos.find((v) => v.id === id);
  if (!video) return null;
  const related = catalog.videos
    .filter((v) => v.id !== video.id && v.category === video.category)
    .slice(0, 6);
  return { video, related, isSaved: false, isWatched: false };
}

export function buildPodcastSeriesFallback(catalog: StaticCatalog, slug: string) {
  const series = catalog.playlists.find((p) => p.slug === slug);
  if (!series) return null;
  const episodes = catalog.videos.filter((v) => v.playlistId === series.id);
  return { series, episodes, isSaved: false, watchedVideoIds: [] as number[] };
}

export function buildSearchFallback(catalog: StaticCatalog, query: string) {
  const q = query.trim().toLowerCase();
  if (!q) {
    return { works: [], chapters: [], videos: [], playlists: [] };
  }
  const works = catalog.works
    .filter((w) =>
      `${w.titleEn} ${w.titleAr || ''} ${w.author || ''} ${w.category}`
        .toLowerCase()
        .includes(q),
    )
    .slice(0, 10);

  const workById = new Map(catalog.works.map((w) => [w.id, w]));
  const chapters = catalog.chapters
    .filter((c) =>
      `${c.titleEn} ${c.titleAr || ''} ${c.contentMarkdown || ''}`.toLowerCase().includes(q),
    )
    .slice(0, 10)
    .map((c) => {
      const parent = workById.get(c.workId);
      return {
        id: c.id,
        number: c.number,
        titleEn: c.titleEn,
        titleAr: c.titleAr,
        workSlug: parent?.slug || '',
        workTitleEn: parent?.titleEn || '',
      };
    })
    .filter((c) => Boolean(c.workSlug));

  const videos = catalog.videos
    .filter((v) => `${v.title} ${v.titleAr || ''} ${v.category}`.toLowerCase().includes(q))
    .slice(0, 10);

  const playlists = catalog.playlists
    .filter((p) => `${p.titleEn} ${p.titleAr || ''} ${p.category}`.toLowerCase().includes(q))
    .slice(0, 10);

  return { works, chapters, videos, playlists };
}
