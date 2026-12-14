import { useEffect, useState } from 'react';
import { ExternalLink, Image as ImageIcon, Play, Plus, Video } from 'lucide-react';
import { Link, useRouter } from '../lib/router.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { formatDuration, getWorkYouTubeEmbed } from '../lib/format.ts';
import { PlaylistCard } from '../components/Cards.tsx';
import { MediaImage } from '../components/MediaImage.tsx';
import { AddVideosModal, CreatePlaylistModal } from '../components/AdminCreateModals.tsx';
import { buildPodcastSeriesFallback, fetchApiOrFallback } from '../lib/catalogFallback.ts';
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

export function PlaylistsPage({ coursesOnly = false }: { coursesOnly?: boolean }) {
  const { user } = useAuth();
  const { search } = useRouter();
  const [items, setItems] = useState<PlaylistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [coverTarget, setCoverTarget] = useState<CoverModalTarget | null>(null);
  const [ytTarget, setYtTarget] = useState<YouTubeModalTarget | null>(null);
  const [createPlOpen, setCreatePlOpen] = useState(false);
  const [addVideosOpen, setAddVideosOpen] = useState(false);
  const [focusedEpisodes, setFocusedEpisodes] = useState<VideoItem[]>([]);
  const [coverNotice, setCoverNotice] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    fetchApiOrFallback<{ playlists: PlaylistItem[] }>(
      `/api/playlists?courses=${coursesOnly ? 'true' : 'false'}`,
      (catalog) => ({
        playlists: coursesOnly
          ? catalog.playlists.filter((p) => p.isCourse)
          : catalog.playlists,
      }),
    )
      .then((data) => setItems(data.playlists || []))
      .finally(() => setLoading(false));
  }, [coursesOnly]);

  const grouped = items.reduce<Record<string, PlaylistItem[]>>((acc, pl) => {
    const key = pl.category || 'General';
    if (!acc[key]) acc[key] = [];
    acc[key]!.push(pl);
    return acc;
  }, {});

  const isAdmin = user?.role === 'admin';
  const focusSlug = new URLSearchParams(search).get('focus');
  const focusedPlaylist = focusSlug ? items.find((p) => p.slug === focusSlug) || null : null;
  const focusedEmbed = focusedPlaylist
    ? getWorkYouTubeEmbed(focusedPlaylist.youtubePlaylistId)
    : null;

  useEffect(() => {
    if (!focusSlug) {
      setFocusedEpisodes([]);
      return;
    }
    let active = true;
    fetchApiOrFallback<{ episodes: VideoItem[] } | null>(
      `/api/podcasts/${encodeURIComponent(focusSlug)}`,
      (catalog) => buildPodcastSeriesFallback(catalog, focusSlug),
      { useAuth: true },
    ).then((json) => {
      if (active) setFocusedEpisodes(json?.episodes || []);
    });
    return () => {
      active = false;
    };
  }, [focusSlug]);

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[#E6E1D6]">
        <div className="space-y-2">
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#1C1917]">
            {coursesOnly ? 'Structured Courses' : 'Playlists'}
          </h1>
          <p className="text-sm sm:text-base text-[#57534E] max-w-2xl">
            {coursesOnly
              ? 'Structured multi-part study tracks in Qur’an, Tafsir, Hadith, and prophetic history synced from Islam Script.'
              : 'Complete collections organized across Qur’an, Hadith, Messengers & Prophets, Scholars, and History.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-sm font-medium text-[#57534E]">
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => setCreatePlOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#14532D] text-white text-xs font-medium hover:bg-[#166534] transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{coursesOnly ? 'New Course' : 'New Playlist'}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setCoverTarget({
                    mode: 'bulk_works',
                    title: 'All Books & Series',
                    currentUrl: items[0]?.coverImage || DEFAULT_BOOK_COVER,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-white border border-[#14532D]/30 text-xs font-medium text-[#14532D] hover:border-[#14532D] transition-colors"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>Apply Cover to All Books &amp; Series</span>
              </button>
            </>
          )}
          <Link
            to={coursesOnly ? '/playlists' : '/courses'}
            className="hover:text-[#14532D] transition-colors"
          >
            {coursesOnly ? 'All Playlists' : 'Structured Courses'}
          </Link>
        </div>
      </div>

      {coverNotice && (
        <div className="p-3.5 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-sm text-[#065F46]">
          {coverNotice}
        </div>
      )}

      {focusedPlaylist && (
        <section className="bg-white border border-[#E6E1D6] rounded-xl p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-6 items-start">
            <div className="aspect-[16/10] w-full rounded-lg overflow-hidden border border-[#E6E1D6] bg-[#F3EFE6]">
              <MediaImage
                src={focusedPlaylist.coverImage}
                alt={focusedPlaylist.titleEn}
                fallbackTitle={focusedPlaylist.titleEn}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#14532D]">
                {focusedPlaylist.category}
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917]">
                {focusedPlaylist.titleEn}
              </h2>
              {focusedPlaylist.titleAr && (
                <p dir="rtl" lang="ar" className="font-arabic text-xl text-[#8A652A]">
                  {focusedPlaylist.titleAr}
                </p>
              )}
              {focusedPlaylist.description && (
                <p className="text-sm text-[#44403C] leading-relaxed">
                  {focusedPlaylist.description}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                {focusedEmbed ? (
                  <a
                    href={focusedEmbed.watchUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-white border border-[#E6E1D6] text-xs font-medium text-[#1C1917] hover:border-[#B8B0A0]"
                  >
                    <span>Open on YouTube</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                ) : (
                  <a
                    href="https://www.youtube.com/@islamscript/playlists"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-white border border-[#E6E1D6] text-xs font-medium text-[#1C1917] hover:border-[#B8B0A0]"
                  >
                    <span>Browse on YouTube</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}

                {isAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setCoverTarget({
                          mode: 'playlist',
                          id: focusedPlaylist.id,
                          title: focusedPlaylist.titleEn,
                          currentUrl: focusedPlaylist.coverImage || DEFAULT_BOOK_COVER,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#FAF9F6] border border-[#E6E1D6] text-xs font-medium text-[#14532D] hover:border-[#14532D]"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>Change Cover</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setYtTarget({
                          mode: 'playlist',
                          id: focusedPlaylist.id,
                          title: focusedPlaylist.titleEn,
                          currentValue: focusedPlaylist.youtubePlaylistId,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#1C1917] text-white text-xs font-medium hover:bg-[#14532D]"
                    >
                      <Video className="w-3.5 h-3.5" />
                      <span>{focusedEmbed ? 'Edit YouTube Link' : 'Add YouTube Link'}</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {focusedEmbed && (
            <div className="aspect-video w-full rounded-xl overflow-hidden border border-[#E6E1D6] bg-black">
              <iframe
                src={focusedEmbed.embedUrl}
                title={focusedPlaylist.titleEn}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          )}

          {(focusedEpisodes.length > 0 || isAdmin) && (
            <div className="pt-2 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-lg font-semibold text-[#1C1917]">
                  Videos in this {focusedPlaylist.isCourse ? 'Course' : 'Playlist'} ({focusedEpisodes.length})
                </h3>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setAddVideosOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#14532D] text-white text-xs font-medium hover:bg-[#166534]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Video(s) to Playlist</span>
                  </button>
                )}
              </div>

              {focusedEpisodes.length > 0 && (
                <div className="divide-y divide-[#E6E1D6] border border-[#E6E1D6] rounded-lg overflow-hidden">
                  {focusedEpisodes.map((ep, idx) => (
                    <div
                      key={ep.id}
                      className="p-3 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#FAF9F6]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="text-xs font-semibold tabular-nums text-[#14532D]">
                          #{ep.episodeNumber ?? idx + 1}
                        </span>
                        <Link
                          to={`/videos/${ep.id}`}
                          className="text-sm font-medium text-[#1C1917] hover:text-[#14532D] truncate"
                        >
                          {ep.title}
                        </Link>
                        {ep.durationSeconds > 0 && (
                          <span className="text-xs text-[#78716C] tabular-nums shrink-0">
                            {formatDuration(ep.durationSeconds)}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Link
                          to={`/videos/${ep.id}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white border border-[#E6E1D6] text-xs font-medium text-[#1C1917] hover:border-[#14532D]"
                        >
                          <Play className="w-3 h-3 text-[#14532D]" />
                          <span>Play</span>
                        </Link>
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
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white border border-[#E6E1D6] text-xs font-medium text-[#14532D]"
                            >
                              <ImageIcon className="w-3 h-3" />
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
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#1C1917] text-white text-xs font-medium"
                            >
                              <Video className="w-3 h-3" />
                              <span>YouTube Link</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {loading ? (
        <div className="py-16 text-center text-sm text-[#78716C]">Loading collections…</div>
      ) : (
        <div className="space-y-10">
          {Object.entries(grouped).map(([category, groupItems]) => (
            <section key={category} className="space-y-4">
              <div className="flex items-baseline justify-between border-b border-[#E6E1D6] pb-2">
                <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#1C1917]">
                  {category}
                </h2>
                <span className="text-xs text-[#78716C] tabular-nums">
                  {groupItems.length} {groupItems.length === 1 ? 'collection' : 'collections'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                {groupItems.map((pl) => (
                  <PlaylistCard
                    key={pl.id}
                    playlist={pl}
                    onEditCover={
                      isAdmin
                        ? (target) =>
                            setCoverTarget({
                              mode: 'playlist',
                              id: target.id,
                              title: target.titleEn,
                              currentUrl: target.coverImage || DEFAULT_BOOK_COVER,
                            })
                        : undefined
                    }
                    onEditYouTube={
                      isAdmin
                        ? (target) =>
                            setYtTarget({
                              mode: 'playlist',
                              id: target.id,
                              title: target.titleEn,
                              currentValue: target.youtubePlaylistId,
                            })
                        : undefined
                    }
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <CoverEditorModal
        target={coverTarget}
        onClose={() => setCoverTarget(null)}
        onSaved={(newUrl, message) => {
          if (coverTarget?.mode === 'bulk_works') {
            setItems((prev) => prev.map((item) => ({ ...item, coverImage: newUrl })));
          } else if (coverTarget?.mode === 'playlist' && coverTarget.id) {
            const targetId = coverTarget.id;
            setItems((prev) =>
              prev.map((item) => (item.id === targetId ? { ...item, coverImage: newUrl } : item)),
            );
          } else if (coverTarget?.mode === 'video' && coverTarget.id) {
            const targetId = coverTarget.id;
            setFocusedEpisodes((prev) =>
              prev.map((ep) => (ep.id === targetId ? { ...ep, thumbnail: newUrl } : ep)),
            );
          }
          setCoverNotice(message);
        }}
      />

      <YouTubeLinkEditorModal
        target={ytTarget}
        onClose={() => setYtTarget(null)}
        onSaved={(newStoredValue, message) => {
          if (ytTarget?.mode === 'video' && ytTarget.id) {
            const targetId = ytTarget.id;
            setFocusedEpisodes((prev) =>
              prev.map((ep) =>
                ep.id === targetId ? { ...ep, youtubeVideoId: newStoredValue || '' } : ep,
              ),
            );
          } else if (ytTarget?.id) {
            const targetId = ytTarget.id;
            setItems((prev) =>
              prev.map((item) =>
                item.id === targetId ? { ...item, youtubePlaylistId: newStoredValue || '' } : item,
              ),
            );
          }
          setCoverNotice(message);
        }}
      />

      <CreatePlaylistModal
        open={createPlOpen}
        defaultKind={coursesOnly ? 'course' : 'playlist'}
        onClose={() => setCreatePlOpen(false)}
        onCreated={(playlist, message) => {
          setCoverNotice(message);
          if (!coursesOnly || playlist.isCourse) {
            setItems((prev) => [playlist, ...prev]);
          }
        }}
      />

      {focusedPlaylist && (
        <AddVideosModal
          open={addVideosOpen}
          defaultType={focusedPlaylist.isCourse ? 'course' : 'video'}
          defaultCategory={focusedPlaylist.category}
          defaultPlaylistId={focusedPlaylist.id}
          defaultPlaylistTitle={focusedPlaylist.titleEn}
          onClose={() => setAddVideosOpen(false)}
          onAdded={(added, message) => {
            setCoverNotice(message);
            if (added.length > 0) {
              setFocusedEpisodes((prev) => [...prev, ...added]);
              setItems((prev) =>
                prev.map((item) =>
                  item.id === focusedPlaylist.id
                    ? { ...item, videoCount: item.videoCount + added.length }
                    : item,
                ),
              );
            }
          }}
        />
      )}
    </div>
  );
}
