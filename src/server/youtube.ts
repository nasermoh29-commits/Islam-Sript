import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { channelStats, chapters, playlists, videos, works } from '../db/schema.ts';

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
}

export function parseIso8601Duration(iso: string | undefined): number {
  if (!iso) return 0;
  const match = iso.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!match) return 0;
  const hours = Number(match[1] || 0);
  const minutes = Number(match[2] || 0);
  const seconds = Number(match[3] || 0);
  return hours * 3600 + minutes * 60 + seconds;
}

function classifyVideoCategory(title: string, description: string): string {
  const hay = `${title} ${description}`.toLowerCase();
  if (/badr|uhud|khandaq|trench|baghdad|mongol|battle|yarmouk|qadisiyyah|andalus|spain/.test(hay)) {
    return 'Battles & History';
  }
  if (/sykes|picot|map|border|treaty|geopolitic/.test(hay)) {
    return 'Geopolitics';
  }
  if (/qur'?an|surah|ayah|tafsir|exegesis|tabari|razi|qutb/.test(hay)) {
    return "Qur'an";
  }
  if (/hadith|bukhari|muslim|nawawi|muwatta|qudsi|sunan/.test(hay)) {
    return 'Hadith';
  }
  if (/philosophy|logic|human nature|kalam/.test(hay)) {
    return 'Philosophy';
  }
  if (/space|cosmos|star|universe|science|creation/.test(hay)) {
    return 'Science';
  }
  return 'Scholars';
}

export interface SyncResult {
  synced: boolean;
  reason?: string;
  subscriberCount?: number;
  videoCount?: number;
  viewCount?: number;
  playlistsSynced?: number;
  videosSynced?: number;
}

export async function syncYouTubeChannel(): Promise<SyncResult> {
  const apiKey = process.env['YOUTUBE_API_KEY'];
  const handle = (process.env['YOUTUBE_CHANNEL_HANDLE'] || 'islamscript').replace(/^@/, '');

  if (!apiKey || apiKey === 'MY_YOUTUBE_API_KEY') {
    return { synced: false, reason: 'YOUTUBE_API_KEY is not configured; using cached database records.' };
  }

  try {
    // 1. Fetch channel statistics and uploads playlist
    const chUrl = new URL('https://www.googleapis.com/youtube/v3/channels');
    chUrl.searchParams.set('part', 'snippet,statistics,contentDetails');
    chUrl.searchParams.set('forHandle', handle);
    chUrl.searchParams.set('key', apiKey);

    const chRes = await fetch(chUrl.toString());
    if (!chRes.ok) {
      const text = await chRes.text();
      console.error('YouTube channel fetch failed:', chRes.status, text);
      return { synced: false, reason: `YouTube API returned HTTP ${chRes.status}; using cached data.` };
    }
    const chJson = (await chRes.json()) as {
      items?: Array<{
        id: string;
        snippet?: { title?: string; thumbnails?: { high?: { url?: string }; default?: { url?: string } } };
        statistics?: { subscriberCount?: string; videoCount?: string; viewCount?: string };
        contentDetails?: { relatedPlaylists?: { uploads?: string } };
      }>;
    };

    const channel = chJson.items?.[0];
    if (!channel) {
      return { synced: false, reason: `Channel @${handle} not found via YouTube Data API.` };
    }

    const subscriberCount = Number(channel.statistics?.subscriberCount || 0);
    const videoCount = Number(channel.statistics?.videoCount || 0);
    const viewCount = Number(channel.statistics?.viewCount || 0);
    const avatarUrl =
      channel.snippet?.thumbnails?.high?.url || channel.snippet?.thumbnails?.default?.url || null;

    await db
      .insert(channelStats)
      .values({
        channelHandle: handle,
        channelId: channel.id,
        channelTitle: channel.snippet?.title || 'Islam Script',
        subscriberCount,
        videoCount,
        viewCount,
        avatarUrl,
        lastSyncedAt: new Date(),
        syncSource: 'youtube_api',
      })
      .onConflictDoUpdate({
        target: channelStats.channelHandle,
        set: {
          channelId: channel.id,
          channelTitle: channel.snippet?.title || 'Islam Script',
          subscriberCount,
          videoCount,
          viewCount,
          avatarUrl,
          lastSyncedAt: new Date(),
          syncSource: 'youtube_api',
        },
      });

    // 2. Sync channel playlists
    let playlistsSynced = 0;
    const plUrl = new URL('https://www.googleapis.com/youtube/v3/playlists');
    plUrl.searchParams.set('part', 'snippet,contentDetails');
    plUrl.searchParams.set('channelId', channel.id);
    plUrl.searchParams.set('maxResults', '50');
    plUrl.searchParams.set('key', apiKey);

    const plRes = await fetch(plUrl.toString());
    if (plRes.ok) {
      const plJson = (await plRes.json()) as {
        items?: Array<{
          id: string;
          snippet?: {
            title?: string;
            description?: string;
            publishedAt?: string;
            thumbnails?: { high?: { url?: string }; medium?: { url?: string } };
          };
          contentDetails?: { itemCount?: number };
        }>;
      };

      const existingPlaylists = await db.select().from(playlists);

      for (const item of plJson.items ?? []) {
        const title = item.snippet?.title?.trim() || 'Untitled Playlist';
        const thumb =
          item.snippet?.thumbnails?.high?.url || item.snippet?.thumbnails?.medium?.url || null;
        const count = item.contentDetails?.itemCount ?? 0;
        const normalizedTitle = title.toLowerCase();

        // Match existing seeded playlist by youtubePlaylistId or normalized English title
        const matched = existingPlaylists.find(
          (p) =>
            p.youtubePlaylistId === item.id ||
            normalizedTitle.includes(p.titleEn.toLowerCase().split('(')[0]!.trim()),
        );

        if (matched) {
          await db
            .update(playlists)
            .set({
              youtubePlaylistId: item.id,
              videoCount: count,
              coverImage: thumb || matched.coverImage,
              description: item.snippet?.description || matched.description,
              lastUpdatedAt: item.snippet?.publishedAt
                ? new Date(item.snippet.publishedAt)
                : new Date(),
            })
            .where(eq(playlists.id, matched.id));
        } else {
          const slug = `${slugify(title)}-${item.id.slice(-6).toLowerCase()}`;
          await db
            .insert(playlists)
            .values({
              youtubePlaylistId: item.id,
              slug,
              titleEn: title,
              description: item.snippet?.description || '',
              coverImage: thumb,
              category: classifyVideoCategory(title, item.snippet?.description || ''),
              videoCount: count,
              isPodcast: false,
              isCourse: count >= 5,
              lastUpdatedAt: item.snippet?.publishedAt
                ? new Date(item.snippet.publishedAt)
                : new Date(),
            })
            .onConflictDoNothing();
        }
        playlistsSynced += 1;
      }
    }

    // 3. Sync recent uploads from uploads playlist
    let videosSynced = 0;
    const uploadsPlaylistId = channel.contentDetails?.relatedPlaylists?.uploads;
    if (uploadsPlaylistId) {
      const itemsUrl = new URL('https://www.googleapis.com/youtube/v3/playlistItems');
      itemsUrl.searchParams.set('part', 'snippet,contentDetails');
      itemsUrl.searchParams.set('playlistId', uploadsPlaylistId);
      itemsUrl.searchParams.set('maxResults', '50');
      itemsUrl.searchParams.set('key', apiKey);

      const itemsRes = await fetch(itemsUrl.toString());
      if (itemsRes.ok) {
        const itemsJson = (await itemsRes.json()) as {
          items?: Array<{
            contentDetails?: { videoId?: string; videoPublishedAt?: string };
          }>;
        };

        const videoIds = (itemsJson.items ?? [])
          .map((it) => it.contentDetails?.videoId)
          .filter((v): v is string => Boolean(v));

        if (videoIds.length > 0) {
          const vUrl = new URL('https://www.googleapis.com/youtube/v3/videos');
          vUrl.searchParams.set('part', 'snippet,contentDetails,statistics');
          vUrl.searchParams.set('id', videoIds.join(','));
          vUrl.searchParams.set('key', apiKey);

          const vRes = await fetch(vUrl.toString());
          if (vRes.ok) {
            const vJson = (await vRes.json()) as {
              items?: Array<{
                id: string;
                snippet?: {
                  title?: string;
                  description?: string;
                  publishedAt?: string;
                  thumbnails?: { maxres?: { url?: string }; high?: { url?: string }; medium?: { url?: string } };
                };
                contentDetails?: { duration?: string };
                statistics?: { viewCount?: string };
              }>;
            };

            for (const v of vJson.items ?? []) {
              const title = v.snippet?.title || 'Untitled';
              const desc = v.snippet?.description || '';
              const durationSeconds = parseIso8601Duration(v.contentDetails?.duration);
              const isShort =
                durationSeconds > 0 && durationSeconds <= 65 && /#shorts|\bshort\b/i.test(`${title} ${desc}`)
                  ? true
                  : durationSeconds > 0 && durationSeconds <= 60;
              const thumb =
                v.snippet?.thumbnails?.maxres?.url ||
                v.snippet?.thumbnails?.high?.url ||
                v.snippet?.thumbnails?.medium?.url ||
                null;

              await db
                .insert(videos)
                .values({
                  youtubeVideoId: v.id,
                  title,
                  description: desc,
                  thumbnail: thumb,
                  type: isShort ? 'short' : 'video',
                  category: classifyVideoCategory(title, desc),
                  durationSeconds,
                  viewCount: Number(v.statistics?.viewCount || 0),
                  publishedAt: v.snippet?.publishedAt ? new Date(v.snippet.publishedAt) : new Date(),
                })
                .onConflictDoUpdate({
                  target: videos.youtubeVideoId,
                  set: {
                    title,
                    description: desc,
                    thumbnail: thumb,
                    type: isShort ? 'short' : 'video',
                    category: classifyVideoCategory(title, desc),
                    durationSeconds,
                    viewCount: Number(v.statistics?.viewCount || 0),
                  },
                });
              videosSynced += 1;
            }
          }
        }
      }
    }

    return {
      synced: true,
      subscriberCount,
      videoCount,
      viewCount,
      playlistsSynced,
      videosSynced,
    };
  } catch (error) {
    console.error('YouTube sync error:', error);
    return { synced: false, reason: 'YouTube sync encountered a network error; using cached data.' };
  }
}

export function extractYouTubePlaylistId(input: string): string {
  const trimmed = input.trim();
  if (trimmed.includes('list=')) {
    try {
      const url = new URL(trimmed);
      const listId = url.searchParams.get('list');
      if (listId) return listId;
    } catch {
      const m = trimmed.match(/[?&]list=([a-zA-Z0-9_-]+)/);
      if (m?.[1]) return m[1];
    }
  }
  return trimmed;
}

export async function importYoutubePlaylistAsWork(params: {
  playlistInput: string;
  category: string;
  author?: string;
  rightsNote?: string;
}): Promise<{ workId: number; slug: string; chaptersCreated: number }> {
  const apiKey = process.env['YOUTUBE_API_KEY'];
  const playlistId = extractYouTubePlaylistId(params.playlistInput);

  if (!apiKey || apiKey === 'MY_YOUTUBE_API_KEY') {
    throw new Error('YOUTUBE_API_KEY must be configured in Secrets to import live playlists.');
  }

  // Fetch playlist info
  const plUrl = new URL('https://www.googleapis.com/youtube/v3/playlists');
  plUrl.searchParams.set('part', 'snippet');
  plUrl.searchParams.set('id', playlistId);
  plUrl.searchParams.set('key', apiKey);

  const plRes = await fetch(plUrl.toString());
  if (!plRes.ok) {
    throw new Error(`Unable to fetch YouTube playlist (HTTP ${plRes.status}).`);
  }
  const plJson = (await plRes.json()) as {
    items?: Array<{
      snippet?: {
        title?: string;
        description?: string;
        thumbnails?: { high?: { url?: string }; medium?: { url?: string } };
      };
    }>;
  };
  const plInfo = plJson.items?.[0];
  if (!plInfo) {
    throw new Error('YouTube playlist not found.');
  }

  const titleEn = plInfo.snippet?.title || `Imported Series (${playlistId})`;
  const slug = `${slugify(titleEn)}-${playlistId.slice(-5).toLowerCase()}`;
  const coverImage =
    plInfo.snippet?.thumbnails?.high?.url ||
    plInfo.snippet?.thumbnails?.medium?.url ||
    '/src/assets/images/cover_quran_illumination_1797118773707.jpg';

  const createdWorks = await db
    .insert(works)
    .values({
      slug,
      titleEn,
      author: params.author || '',
      category: params.category || "Scholars' Works",
      description: plInfo.snippet?.description || '',
      coverImage,
      hasText: false,
      hasAudio: true,
      hasVideo: true,
      youtubePlaylistId: playlistId,
      rightsNote: params.rightsNote || 'YouTube series presentation by Islam Script',
      isPublished: true,
    })
    .returning();

  const work = createdWorks[0]!;

  // Fetch playlist items
  const itemsUrl = new URL('https://www.googleapis.com/youtube/v3/playlistItems');
  itemsUrl.searchParams.set('part', 'snippet,contentDetails');
  itemsUrl.searchParams.set('playlistId', playlistId);
  itemsUrl.searchParams.set('maxResults', '50');
  itemsUrl.searchParams.set('key', apiKey);

  const itemsRes = await fetch(itemsUrl.toString());
  let chaptersCreated = 0;
  if (itemsRes.ok) {
    const itemsJson = (await itemsRes.json()) as {
      items?: Array<{
        snippet?: { title?: string; position?: number };
        contentDetails?: { videoId?: string };
      }>;
    };

    const items = itemsJson.items ?? [];
    for (let idx = 0; idx < items.length; idx++) {
      const item = items[idx]!;
      const videoId = item.contentDetails?.videoId;
      if (!videoId) continue;
      await db.insert(chapters).values({
        workId: work.id,
        number: idx + 1,
        titleEn: item.snippet?.title || `Part ${idx + 1}`,
        youtubeVideoId: videoId,
        durationSeconds: 0,
      });
      chaptersCreated += 1;
    }
  }

  return { workId: work.id, slug: work.slug, chaptersCreated };
}
