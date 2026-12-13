import { useEffect, useState } from 'react';
import { ExternalLink, Headphones, Image as ImageIcon, Play } from 'lucide-react';
import { Link } from '../lib/router.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useAudio } from '../context/AudioContext.tsx';
import { formatDuration } from '../lib/format.ts';
import { MediaImage } from '../components/MediaImage.tsx';
import { PlaylistCard } from '../components/Cards.tsx';
import {
  CoverEditorModal,
  DEFAULT_BOOK_COVER,
  type CoverModalTarget,
} from '../components/CoverEditorModal.tsx';
import type { ChapterSummary, PlaylistItem, Work } from '../types/index.ts';

interface AudioWorkWithChapters extends Work {
  chapters: ChapterSummary[];
}

export function ListenPage() {
  const { user } = useAuth();
  const { playTrack } = useAudio();
  const [audioWorks, setAudioWorks] = useState<AudioWorkWithChapters[]>([]);
  const [quranPlaylists, setQuranPlaylists] = useState<PlaylistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [coverTarget, setCoverTarget] = useState<CoverModalTarget | null>(null);
  const [coverNotice, setCoverNotice] = useState<string | null>(null);
  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    fetch('/api/listen')
      .then((res) => res.json())
      .then((data: { audioWorks: AudioWorkWithChapters[]; quranPlaylists: PlaylistItem[] }) => {
        setAudioWorks(data.audioWorks || []);
        setQuranPlaylists(data.quranPlaylists || []);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[#E6E1D6]">
        <div className="space-y-2">
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#1C1917]">
            Listen — Audiobooks &amp; Qur&apos;an Audio
          </h1>
          <p className="text-sm sm:text-base text-[#57534E] max-w-2xl">
            Listen to complete audiobooks, classical treatises, and Qur&apos;an recitations in English and Arabic with chapter navigation and resume support.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() =>
              setCoverTarget({
                mode: 'bulk_works',
                title: 'All Books & Series',
                currentUrl: audioWorks[0]?.coverImage || DEFAULT_BOOK_COVER,
              })
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-white border border-[#14532D]/30 text-xs font-medium text-[#14532D] hover:border-[#14532D] transition-colors"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>Apply Cover to All Books</span>
          </button>
        )}
      </div>

      {coverNotice && (
        <div className="p-3.5 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-sm text-[#065F46]">
          {coverNotice}
        </div>
      )}

      {/* Qur'an Audio Section */}
      {quranPlaylists.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-display text-2xl font-semibold text-[#1C1917]">
              Qur&apos;an Audio (English &amp; Arabic)
            </h2>
            <a
              href="https://www.youtube.com/@islamscript/playlists"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#14532D] hover:underline"
            >
              <span>YouTube Playlists</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {quranPlaylists.map((pl) => (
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
              />
            ))}
          </div>
        </section>
      )}

      {/* Audiobook Works with Chapter Lists */}
      <section className="space-y-6">
        <h2 className="font-display text-2xl font-semibold text-[#1C1917]">
          Classical Audiobooks &amp; Series
        </h2>

        {loading ? (
          <div className="py-12 text-center text-sm text-[#78716C]">Loading audiobooks…</div>
        ) : (
          <div className="space-y-6">
            {audioWorks.map((work) => (
              <div
                key={work.id}
                className="bg-white border border-[#E6E1D6] rounded-xl p-5 sm:p-6 grid grid-cols-1 md:grid-cols-[150px_1fr] gap-6"
              >
                <div className="space-y-2 shrink-0">
                  <div className="aspect-[3/4] w-36 rounded-lg overflow-hidden border border-[#E6E1D6] bg-[#F3EFE6]">
                    <MediaImage
                      src={work.coverImage}
                      alt={work.titleEn}
                      fallbackTitle={work.titleEn}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() =>
                        setCoverTarget({
                          mode: 'single_work',
                          id: work.id,
                          title: work.titleEn,
                          currentUrl: work.coverImage || DEFAULT_BOOK_COVER,
                        })
                      }
                      className="w-36 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#FAF9F6] border border-[#E6E1D6] text-xs font-medium text-[#14532D] hover:border-[#14532D]"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>Change Cover</span>
                    </button>
                  )}
                </div>

                <div className="space-y-4 min-w-0">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="text-xs text-[#14532D] uppercase tracking-wider font-medium">
                        {work.category} · {work.language}
                      </div>
                      <Link
                        to={`/library/${work.slug}`}
                        className="font-display text-xl sm:text-2xl font-semibold text-[#1C1917] hover:text-[#14532D] block mt-1"
                      >
                        {work.titleEn}
                      </Link>
                      {work.titleAr && (
                        <p dir="rtl" lang="ar" className="font-arabic text-lg text-[#8A652A]">
                          {work.titleAr}
                        </p>
                      )}
                      {work.author && <p className="text-xs text-[#78716C] mt-1">{work.author}</p>}
                    </div>

                    {work.chapters[0] && (
                      <button
                        type="button"
                        onClick={() =>
                          playTrack({
                            workId: work.id,
                            workSlug: work.slug,
                            workTitleEn: work.titleEn,
                            chapterId: work.chapters[0]!.id,
                            chapterNumber: work.chapters[0]!.number,
                            chapterTitleEn: work.chapters[0]!.titleEn,
                            chapterTitleAr: work.chapters[0]!.titleAr,
                            youtubeVideoId: work.chapters[0]!.youtubeVideoId,
                            audioUrl: work.chapters[0]!.audioUrl,
                            coverImage: work.coverImage,
                            workYoutubePlaylistId: work.youtubePlaylistId,
                            durationSeconds: work.chapters[0]!.durationSeconds,
                            playlistChapters: work.chapters,
                          })
                        }
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#14532D] text-white text-xs font-medium hover:bg-[#166534] shrink-0"
                      >
                        <Headphones className="w-4 h-4" />
                        <span>Play Audiobook</span>
                      </button>
                    )}
                  </div>

                  {work.chapters.length > 0 ? (
                    <div className="divide-y divide-[#E6E1D6] border border-[#E6E1D6] rounded-lg overflow-hidden bg-[#FAF9F6]">
                      {work.chapters.map((ch) => (
                        <button
                          key={ch.id}
                          type="button"
                          onClick={() =>
                            playTrack({
                              workId: work.id,
                              workSlug: work.slug,
                              workTitleEn: work.titleEn,
                              chapterId: ch.id,
                              chapterNumber: ch.number,
                              chapterTitleEn: ch.titleEn,
                              chapterTitleAr: ch.titleAr,
                              youtubeVideoId: ch.youtubeVideoId,
                              audioUrl: ch.audioUrl,
                              coverImage: work.coverImage,
                              workYoutubePlaylistId: work.youtubePlaylistId,
                              durationSeconds: ch.durationSeconds,
                              playlistChapters: work.chapters,
                            })
                          }
                          className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-white transition-colors"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Play className="w-3.5 h-3.5 text-[#14532D] shrink-0" />
                            <span className="text-xs sm:text-sm text-[#1C1917] truncate">
                              {ch.number}. {ch.titleEn}
                            </span>
                          </div>
                          {ch.durationSeconds > 0 && (
                            <span className="text-xs tabular-nums text-[#78716C] shrink-0">
                              {formatDuration(ch.durationSeconds)}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="text-xs text-[#78716C]">
                      Audio chapters linked on{' '}
                      <Link to={`/library/${work.slug}`} className="text-[#14532D] underline">
                        work page
                      </Link>
                      .
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <CoverEditorModal
        target={coverTarget}
        onClose={() => setCoverTarget(null)}
        onSaved={(newUrl, message) => {
          if (coverTarget?.mode === 'bulk_works') {
            setAudioWorks((prev) => prev.map((w) => ({ ...w, coverImage: newUrl })));
            setQuranPlaylists((prev) => prev.map((p) => ({ ...p, coverImage: newUrl })));
          } else if (coverTarget?.mode === 'single_work' && coverTarget.id) {
            const targetId = coverTarget.id;
            setAudioWorks((prev) =>
              prev.map((w) => (w.id === targetId ? { ...w, coverImage: newUrl } : w)),
            );
          } else if (coverTarget?.mode === 'playlist' && coverTarget.id) {
            const targetId = coverTarget.id;
            setQuranPlaylists((prev) =>
              prev.map((p) => (p.id === targetId ? { ...p, coverImage: newUrl } : p)),
            );
          }
          setCoverNotice(message);
        }}
      />
    </div>
  );
}
