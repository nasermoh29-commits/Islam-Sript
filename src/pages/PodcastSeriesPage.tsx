import { useEffect, useState } from 'react';
import { Bookmark, CheckCircle2, ExternalLink, Image as ImageIcon, Play, Plus, Video } from 'lucide-react';
import { Link, useRouter } from '../lib/router.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { apiFetch } from '../lib/firebase.ts';
import { buildPodcastSeriesFallback, fetchApiOrFallback } from '../lib/catalogFallback.ts';
import { formatDuration, formatRelativeDays, getWorkYouTubeEmbed } from '../lib/format.ts';
import { MediaImage } from '../components/MediaImage.tsx';
import { AddVideosModal } from '../components/AdminCreateModals.tsx';
import {
  CoverEditorModal,
  DEFAULT_BOOK_COVER,
  type CoverModalTarget,
} from '../components/CoverEditorModal.tsx';
import {
  YouTubeLinkEditorModal,
  type YouTubeModalTarget,
} from '../components/YouTubeLinkEditorModal.tsx';
import type { PlaylistItem, VideoItem } from '../types/index.ts';

interface PodcastDetailResponse {
  series: PlaylistItem;
  episodes: VideoItem[];
  isSaved: boolean;
  watchedVideoIds: number[];
}

export function PodcastSeriesPage({ slug }: { slug: string }) {
  const { user } = useAuth();
  const { navigate } = useRouter();
  const [data, setData] = useState<PodcastDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [coverTarget, setCoverTarget] = useState<CoverModalTarget | null>(null);
  const [ytTarget, setYtTarget] = useState<YouTubeModalTarget | null>(null);
  const [addEpOpen, setAddEpOpen] = useState(false);
  const [coverNotice, setCoverNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchApiOrFallback<PodcastDetailResponse | null>(
      `/api/podcasts/${encodeURIComponent(slug)}`,
      (catalog) => buildPodcastSeriesFallback(catalog, slug),
      { useAuth: true },
    )
      .then((json) => {
        if (active) setData(json);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug, user?.id]);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-20 text-center text-sm text-[#78716C]">
        Loading podcast series…
      </div>
    );
  }

  if (!data) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-20 text-center space-y-3">
        <h1 className="font-display text-2xl text-[#1C1917]">Series Not Found</h1>
        <Link to="/podcasts" className="text-sm text-[#14532D] underline">
          Back to Podcasts
        </Link>
      </div>
    );
  }

  const { series, episodes, isSaved, watchedVideoIds } = data;
  const seriesEmbed = getWorkYouTubeEmbed(series.youtubePlaylistId);
  const isAdmin = user?.role === 'admin';

  const toggleSaveSeries = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    const res = await apiFetch('/api/library/save', {
      method: 'POST',
      body: JSON.stringify({ kind: 'playlist', targetId: series.id }),
    });
    if (res.ok) {
      const json = (await res.json()) as { saved: boolean };
      setData((prev) => (prev ? { ...prev, isSaved: json.saved } : prev));
    }
  };

  const toggleEpisodeWatched = async (videoId: number) => {
    if (!user) {
      navigate('/login');
      return;
    }
    const res = await apiFetch('/api/progress/watch', {
      method: 'POST',
      body: JSON.stringify({ videoId }),
    });
    if (res.ok) {
      const json = (await res.json()) as { watched: boolean };
      setData((prev) => {
        if (!prev) return prev;
        const nextIds = json.watched
          ? Array.from(new Set([...prev.watchedVideoIds, videoId]))
          : prev.watchedVideoIds.filter((id) => id !== videoId);
        return { ...prev, watchedVideoIds: nextIds };
      });
    }
  };

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'PodcastSeries',
    name: series.titleEn,
    description: series.description || series.category,
  };

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {coverNotice && (
        <div className="p-3.5 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-sm text-[#065F46]">
          {coverNotice}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-8 items-start pb-8 border-b border-[#E6E1D6]">
        <div className="aspect-[16/10] md:aspect-square w-full rounded-xl overflow-hidden border border-[#E6E1D6] bg-[#F3EFE6]">
          <MediaImage
            src={series.coverImage}
            alt={series.titleEn}
            fallbackTitle={series.titleEn}
            className="w-full h-full object-cover"
          />
        </div>

        <div className="space-y-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#14532D]">
            {series.category} · Updated {formatRelativeDays(series.lastUpdatedAt)}
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#1C1917]">
            {series.titleEn}
          </h1>
          {series.titleAr && (
            <p dir="rtl" lang="ar" className="font-arabic text-2xl text-[#8A652A]">
              {series.titleAr}
            </p>
          )}
          <p className="text-sm text-[#78716C] tabular-nums">
            {series.videoCount > 0 ? `${series.videoCount} episodes` : 'Series catalog'}
          </p>
          {series.description && (
            <p className="text-sm sm:text-base text-[#44403C] leading-relaxed">{series.description}</p>
          )}

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              onClick={toggleSaveSeries}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-md border text-xs font-medium ${
                isSaved
                  ? 'bg-[#14532D]/10 border-[#14532D]/30 text-[#14532D]'
                  : 'bg-[#14532D] border-[#14532D] text-white'
              }`}
            >
              <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
              <span>{isSaved ? 'Saved Series' : 'Save Series'}</span>
            </button>

            <a
              href={seriesEmbed ? seriesEmbed.watchUrl : 'https://www.youtube.com/@islamscript/podcasts'}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-white border border-[#E6E1D6] text-xs font-medium text-[#1C1917] hover:border-[#B8B0A0]"
            >
              <span>Open on YouTube</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>

            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setCoverTarget({
                      mode: 'playlist',
                      id: series.id,
                      title: series.titleEn,
                      currentUrl: series.coverImage || DEFAULT_BOOK_COVER,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-md bg-white border border-[#14532D]/30 text-xs font-medium text-[#14532D] hover:border-[#14532D]"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Change Cover</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setYtTarget({
                      mode: 'playlist',
                      id: series.id,
                      title: series.titleEn,
                      currentValue: series.youtubePlaylistId,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-md bg-[#1C1917] text-white text-xs font-medium hover:bg-[#14532D]"
                >
                  <Video className="w-3.5 h-3.5" />
                  <span>{seriesEmbed ? 'Edit YouTube Link' : 'Add YouTube Link'}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Embedded YouTube Player */}
      {seriesEmbed && (
        <div className="aspect-video w-full rounded-xl overflow-hidden border border-[#E6E1D6] bg-black">
          <iframe
            src={seriesEmbed.embedUrl}
            title={series.titleEn}
            className="w-full h-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      )}

      {/* Episode List */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-semibold text-[#1C1917]">Episodes</h2>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setAddEpOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#14532D] text-white text-xs font-medium hover:bg-[#166534]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Episode Video(s)</span>
            </button>
          )}
        </div>
        {episodes.length === 0 ? (
          <div className="p-6 rounded-xl bg-white border border-[#E6E1D6] text-sm text-[#57534E]">
            Listen to all episodes of this series on{' '}
            <a
              href="https://www.youtube.com/@islamscript/podcasts"
              target="_blank"
              rel="noreferrer"
              className="text-[#14532D] underline font-medium"
            >
              @islamscript/podcasts
            </a>
            .
          </div>
        ) : (
          <div className="divide-y divide-[#E6E1D6] bg-white border border-[#E6E1D6] rounded-xl overflow-hidden">
            {episodes.map((ep, idx) => {
              const watched = watchedVideoIds.includes(ep.id);
              return (
                <div
                  key={ep.id}
                  className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FAF9F6]"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="text-xs font-semibold tabular-nums text-[#14532D] mt-1">
                      #{ep.episodeNumber ?? idx + 1}
                    </span>
                    <div className="min-w-0">
                      <Link
                        to={`/videos/${ep.id}`}
                        className="font-display text-base font-medium text-[#1C1917] hover:text-[#14532D] block"
                      >
                        {ep.title}
                      </Link>
                      {ep.titleAr && (
                        <p dir="rtl" lang="ar" className="font-arabic text-sm text-[#8A652A]">
                          {ep.titleAr}
                        </p>
                      )}
                      {ep.durationSeconds > 0 && (
                        <span className="text-xs text-[#78716C] tabular-nums">
                          {formatDuration(ep.durationSeconds)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Link
                      to={`/videos/${ep.id}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-white border border-[#E6E1D6] text-xs font-medium text-[#1C1917] hover:border-[#14532D]"
                    >
                      <Play className="w-3.5 h-3.5 text-[#14532D]" />
                      <span>Play</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => toggleEpisodeWatched(ep.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded border text-xs ${
                        watched
                          ? 'bg-[#14532D] border-[#14532D] text-white'
                          : 'bg-[#FAF9F6] border-[#E6E1D6] text-[#57534E]'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{watched ? 'Watched' : 'Mark as watched'}</span>
                    </button>
                    {isAdmin && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setCoverTarget({
                              mode: 'video',
                              id: ep.id,
                              title: ep.title,
                              currentUrl: ep.thumbnail || DEFAULT_BOOK_COVER,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-white border border-[#E6E1D6] text-xs font-medium text-[#14532D] hover:border-[#14532D]"
                        >
                          <ImageIcon className="w-3.5 h-3.5" />
                          <span>Photo</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setYtTarget({
                              mode: 'video',
                              id: ep.id,
                              title: ep.title,
                              currentValue: ep.youtubeVideoId,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#1C1917] text-white text-xs font-medium hover:bg-[#14532D]"
                        >
                          <Video className="w-3.5 h-3.5" />
                          <span>YouTube Link</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <CoverEditorModal
        target={coverTarget}
        onClose={() => setCoverTarget(null)}
        onSaved={(newUrl, message) => {
          if (coverTarget?.mode === 'playlist') {
            setData((prev) =>
              prev ? { ...prev, series: { ...prev.series, coverImage: newUrl } } : prev,
            );
          } else if (coverTarget?.mode === 'video' && coverTarget.id) {
            const targetId = coverTarget.id;
            setData((prev) =>
              prev
                ? {
                    ...prev,
                    episodes: prev.episodes.map((ep) =>
                      ep.id === targetId ? { ...ep, thumbnail: newUrl } : ep,
                    ),
                  }
                : prev,
            );
          }
          setCoverNotice(message);
        }}
      />

      <YouTubeLinkEditorModal
        target={ytTarget}
        onClose={() => setYtTarget(null)}
        onSaved={(newStoredValue, message) => {
          if (ytTarget?.mode === 'playlist') {
            setData((prev) =>
              prev
                ? {
                    ...prev,
                    series: { ...prev.series, youtubePlaylistId: newStoredValue || '' },
                  }
                : prev,
            );
          } else if (ytTarget?.mode === 'video' && ytTarget.id) {
            const targetId = ytTarget.id;
            setData((prev) =>
              prev
                ? {
                    ...prev,
                    episodes: prev.episodes.map((ep) =>
                      ep.id === targetId
                        ? { ...ep, youtubeVideoId: newStoredValue || '' }
                        : ep,
                    ),
                  }
                : prev,
            );
          }
          setCoverNotice(message);
        }}
      />

      <AddVideosModal
        open={addEpOpen}
        defaultType="podcast"
        defaultCategory={series.category}
        defaultPlaylistId={series.id}
        defaultPlaylistTitle={series.titleEn}
        onClose={() => setAddEpOpen(false)}
        onAdded={(added, message) => {
          setCoverNotice(message);
          if (added.length > 0) {
            setData((prev) =>
              prev
                ? {
                    ...prev,
                    series: {
                      ...prev.series,
                      videoCount: prev.series.videoCount + added.length,
                    },
                    episodes: [...prev.episodes, ...added],
                  }
                : prev,
            );
          }
        }}
      />
    </div>
  );
}
