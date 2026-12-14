import { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Headphones,
  Image as ImageIcon,
  Play,
  ShieldCheck,
  Video,
  X,
} from 'lucide-react';
import { Link, useRouter } from '../lib/router.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useAudio } from '../context/AudioContext.tsx';
import { apiFetch } from '../lib/firebase.ts';
import { buildWorkDetailFallback, fetchApiOrFallback } from '../lib/catalogFallback.ts';
import {
  formatDuration,
  getWorkYouTubeEmbed,
  isRealYouTubeId,
} from '../lib/format.ts';
import { MediaImage } from '../components/MediaImage.tsx';
import {
  CoverEditorModal,
  DEFAULT_BOOK_COVER,
  type CoverModalTarget,
} from '../components/CoverEditorModal.tsx';
import {
  YouTubeLinkEditorModal,
  type YouTubeModalTarget,
} from '../components/YouTubeLinkEditorModal.tsx';
import type { ChapterSummary, Work } from '../types/index.ts';

interface WorkDetailResponse {
  work: Work;
  chapters: ChapterSummary[];
  isSaved: boolean;
  progress: {
    chapterId: number;
    scrollPosition: number;
    audioPositionSeconds: number;
  } | null;
}

interface ActivePlayerState {
  embedUrl: string;
  title: string;
  subtitle?: string;
  chapterId?: number;
}

export function WorkDetailPage({ slug }: { slug: string }) {
  const { user } = useAuth();
  const { navigate } = useRouter();
  const { playTrack } = useAudio();
  const [data, setData] = useState<WorkDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [player, setPlayer] = useState<ActivePlayerState | null>(null);
  const [coverTarget, setCoverTarget] = useState<CoverModalTarget | null>(null);
  const [youtubeTarget, setYoutubeTarget] = useState<YouTubeModalTarget | null>(null);
  const [coverNotice, setCoverNotice] = useState<string | null>(null);
  const playerSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setPlayer(null);
    fetchApiOrFallback<WorkDetailResponse | null>(
      `/api/works/${encodeURIComponent(slug)}`,
      (catalog) => buildWorkDetailFallback(catalog, slug),
      { useAuth: true },
    )
      .then((json) => {
        if (!active) return;
        setData(json);
        if (json && window.location.search.includes('play=1')) {
          const yt = getWorkYouTubeEmbed(json.work.youtubePlaylistId);
          if (yt) {
            const sep = yt.embedUrl.includes('?') ? '&' : '?';
            setPlayer({
              embedUrl: `${yt.embedUrl}${sep}autoplay=1`,
              title: json.work.titleEn,
              subtitle:
                yt.kind === 'playlist'
                  ? 'Complete Series · Playing on Islam Script'
                  : 'Video Edition · Playing on Islam Script',
            });
          } else {
            const firstYtChapter = json.chapters.find((c) => isRealYouTubeId(c.youtubeVideoId));
            if (firstYtChapter) {
              setPlayer({
                embedUrl: `https://www.youtube.com/embed/${firstYtChapter.youtubeVideoId}?autoplay=1&rel=0`,
                title: firstYtChapter.titleEn,
                subtitle: `Chapter ${firstYtChapter.number} · ${json.work.titleEn}`,
                chapterId: firstYtChapter.id,
              });
            }
          }
        }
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
        Loading work details…
      </div>
    );
  }

  if (!data) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-display text-2xl text-[#1C1917]">Work Not Found</h1>
        <Link to="/library" className="text-sm text-[#14532D] underline">
          Return to Library
        </Link>
      </div>
    );
  }

  const { work, chapters, isSaved, progress } = data;
  const firstChapter = chapters[0];
  const resumeChapter =
    chapters.find((c) => c.id === progress?.chapterId) ?? firstChapter;

  const bookYoutube = getWorkYouTubeEmbed(work.youtubePlaylistId);
  const videoChapters = chapters.filter((c) => isRealYouTubeId(c.youtubeVideoId));
  const hasPlayableVideo = Boolean(bookYoutube || videoChapters.length > 0);

  const openChapterVideo = (ch: ChapterSummary) => {
    if (!isRealYouTubeId(ch.youtubeVideoId)) return;
    setPlayer({
      embedUrl: `https://www.youtube.com/embed/${ch.youtubeVideoId}?autoplay=1&rel=0`,
      title: ch.titleEn,
      subtitle: `Chapter ${ch.number} · ${work.titleEn}`,
      chapterId: ch.id,
    });
    setTimeout(() => {
      playerSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  };

  const openBookVideo = () => {
    if (bookYoutube) {
      const separator = bookYoutube.embedUrl.includes('?') ? '&' : '?';
      setPlayer({
        embedUrl: `${bookYoutube.embedUrl}${separator}autoplay=1`,
        title: work.titleEn,
        subtitle:
          bookYoutube.kind === 'playlist'
            ? 'Complete Series · Playing on Islam Script'
            : 'Video Edition · Playing on Islam Script',
      });
      setTimeout(() => {
        playerSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 60);
      return;
    }
    if (videoChapters[0]) {
      openChapterVideo(videoChapters[0]);
    }
  };

  const handleToggleSave = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    setSaving(true);
    try {
      const res = await apiFetch('/api/library/save', {
        method: 'POST',
        body: JSON.stringify({ kind: 'work', targetId: work.id }),
      });
      if (res.ok) {
        const json = (await res.json()) as { saved: boolean };
        setData((prev) => (prev ? { ...prev, isSaved: json.saved } : prev));
      }
    } finally {
      setSaving(false);
    }
  };

  const handleListen = (ch?: ChapterSummary) => {
    const target = ch ?? resumeChapter;
    if (!target) return;
    playTrack({
      workId: work.id,
      workSlug: work.slug,
      workTitleEn: work.titleEn,
      chapterId: target.id,
      chapterNumber: target.number,
      chapterTitleEn: target.titleEn,
      chapterTitleAr: target.titleAr,
      youtubeVideoId: target.youtubeVideoId,
      audioUrl: target.audioUrl,
      coverImage: work.coverImage,
      workYoutubePlaylistId: work.youtubePlaylistId,
      durationSeconds: target.durationSeconds,
      initialPositionSeconds:
        progress && progress.chapterId === target.id ? progress.audioPositionSeconds : 0,
      playlistChapters: chapters,
    });
  };

  const structuredData = {
    '@context': 'https://schema.org',
    '@type': work.hasAudio ? 'Audiobook' : 'Book',
    name: work.titleEn,
    author: work.author ? { '@type': 'Person', name: work.author } : undefined,
    inLanguage: work.language,
    description: work.description || undefined,
  };

  return (
    <div className="max-w-[1140px] mx-auto px-4 sm:px-6 py-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />

      <nav aria-label="Breadcrumb" className="mb-6 text-xs text-[#78716C] flex items-center gap-2">
        <Link to="/library" className="hover:text-[#14532D] transition-colors">
          Library
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-[#1C1917] font-medium">{work.category}</span>
      </nav>

      {coverNotice && (
        <div className="mb-6 p-3.5 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-sm text-[#065F46]">
          {coverNotice}
        </div>
      )}

      {/* Header Accession Split */}
      <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] gap-8 lg:gap-12 items-start pb-10 border-b border-[#E6E1D6]">
        <div className="w-full max-w-[260px] mx-auto md:mx-0">
          <button
            type="button"
            onClick={hasPlayableVideo ? openBookVideo : undefined}
            className={`group relative block w-full aspect-[3/4] rounded-xl overflow-hidden border border-[#E6E1D6] bg-white shadow-[0_12px_32px_-12px_rgba(28,25,23,0.18)] text-left ${
              hasPlayableVideo ? 'cursor-pointer' : 'cursor-default'
            }`}
            aria-label={hasPlayableVideo ? `Play ${work.titleEn} on website` : work.titleEn}
          >
            <MediaImage
              src={work.coverImage}
              alt={work.titleEn}
              fallbackTitle={work.titleEn}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            />
            {hasPlayableVideo && (
              <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 via-black/40 to-transparent flex items-center justify-between text-white">
                <span className="text-xs font-medium">Play Video Edition</span>
                <span className="w-8 h-8 rounded-full bg-white text-[#14532D] flex items-center justify-center shadow-sm">
                  <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                </span>
              </div>
            )}
          </button>
        </div>

        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#78716C]">
            <span className="text-[#14532D] font-semibold">{work.category}</span>
            <span aria-hidden="true">·</span>
            <span>{work.language}</span>
            {chapters.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {chapters.length} {chapters.length === 1 ? 'chapter' : 'chapters'}
                </span>
              </>
            )}
          </div>

          <div className="space-y-2">
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#1C1917] text-balance leading-tight">
              {work.titleEn}
            </h1>
            {work.titleAr && (
              <p dir="rtl" lang="ar" className="font-arabic text-2xl sm:text-3xl text-[#8A652A]">
                {work.titleAr}
              </p>
            )}
          </div>

          {(work.author || work.translator) && (
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-4 border-y border-[#E6E1D6] text-sm">
              {work.author && (
                <div>
                  <dt className="text-xs text-[#78716C]">Author</dt>
                  <dd className="text-[#1C1917] font-medium mt-0.5">
                    {work.author}
                    {work.authorAr && (
                      <span dir="rtl" lang="ar" className="font-arabic ml-2 text-[#8A652A] font-normal">
                        ({work.authorAr})
                      </span>
                    )}
                  </dd>
                </div>
              )}
              {work.translator && (
                <div>
                  <dt className="text-xs text-[#78716C]">Edition &amp; Translation</dt>
                  <dd className="text-[#1C1917] font-medium mt-0.5">{work.translator}</dd>
                </div>
              )}
            </dl>
          )}

          {work.description && (
            <p className="font-serif-book text-base text-[#44403C] leading-relaxed max-w-2xl">
              {work.description}
            </p>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            {resumeChapter && work.hasText && (
              <Link
                to={`/library/${work.slug}/read/${resumeChapter.number}`}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#14532D] text-white font-medium text-sm hover:bg-[#166534] transition-colors whitespace-nowrap"
              >
                <BookOpen className="w-4 h-4" />
                <span>
                  {progress ? `Continue Reading (Ch. ${resumeChapter.number})` : 'Start Reading'}
                </span>
              </Link>
            )}

            {hasPlayableVideo && (
              <button
                type="button"
                onClick={openBookVideo}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#1C1917] text-white font-medium text-sm hover:bg-[#292524] transition-colors whitespace-nowrap"
              >
                <Video className="w-4 h-4" />
                <span>{player ? 'Playing Video Below' : 'Watch Video'}</span>
              </button>
            )}

            {resumeChapter && work.hasAudio && (
              <button
                type="button"
                onClick={() => handleListen(resumeChapter)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-white border border-[#E6E1D6] text-sm font-medium text-[#1C1917] hover:border-[#B8B0A0] transition-colors whitespace-nowrap"
              >
                <Headphones className="w-4 h-4 text-[#14532D]" />
                <span>Listen Audio</span>
              </button>
            )}

            <button
              type="button"
              disabled={saving}
              onClick={handleToggleSave}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-md border text-sm font-medium transition-colors whitespace-nowrap ${
                isSaved
                  ? 'bg-[#14532D]/10 border-[#14532D]/30 text-[#14532D]'
                  : 'bg-white border-[#E6E1D6] text-[#44403C] hover:border-[#B8B0A0]'
              }`}
            >
              <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
              <span>{isSaved ? 'Saved to Library' : 'Save'}</span>
            </button>
          </div>

          {/* Rights & Admin Quick Link */}
          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 text-xs text-[#78716C]">
            <div className="flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-[#14532D] shrink-0 mt-0.5" />
              <span>
                <strong className="text-[#44403C]">Rights &amp; Source:</strong> {work.rightsNote}
              </span>
            </div>
            {user?.role === 'admin' && (
              <div className="flex flex-wrap items-center gap-2">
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
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded border border-[#14532D]/30 bg-white text-[#14532D] font-medium hover:border-[#14532D] transition-colors whitespace-nowrap"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Change Book Cover</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setYoutubeTarget({
                      mode: 'work',
                      id: work.id,
                      title: work.titleEn,
                      currentValue: work.youtubePlaylistId,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded border border-[#14532D] bg-[#14532D] text-white font-medium hover:bg-[#166534] transition-colors whitespace-nowrap"
                >
                  <Video className="w-3.5 h-3.5" />
                  <span>{bookYoutube ? 'Edit YouTube Link' : 'Add YouTube Link'}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* EMBEDDED ON-SITE VIDEO PLAYER */}
      {player && (
        <section
          ref={playerSectionRef}
          className="mt-8 bg-[#12110F] text-white rounded-xl overflow-hidden border border-[#2C2824] shadow-lg"
        >
          <div className="px-5 py-3.5 flex items-center justify-between gap-4 border-b border-white/10">
            <div className="min-w-0">
              <div className="text-xs text-[#D6CEBE] truncate">
                {player.subtitle || work.titleEn}
              </div>
              <h2 className="font-display text-base sm:text-lg font-semibold text-white truncate">
                {player.title}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setPlayer(null)}
              aria-label="Close video player"
              className="w-8 h-8 rounded-md bg-white/10 hover:bg-white/20 flex items-center justify-center text-white shrink-0 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="aspect-video w-full bg-black">
            <iframe
              key={player.embedUrl}
              src={player.embedUrl}
              title={player.title}
              className="w-full h-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>

          {(bookYoutube || videoChapters.length > 0) && (
            <div className="px-5 py-3 bg-[#1A1714] border-t border-white/10 flex flex-wrap items-center gap-2">
              {bookYoutube && (
                <button
                  type="button"
                  onClick={openBookVideo}
                  className={`px-3 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                    !player.chapterId
                      ? 'bg-[#14532D] text-white'
                      : 'bg-white/10 text-[#E6E1D6] hover:bg-white/15'
                  }`}
                >
                  Book Feature
                </button>
              )}
              {videoChapters.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => openChapterVideo(ch)}
                  className={`px-3 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                    player.chapterId === ch.id
                      ? 'bg-[#14532D] text-white'
                      : 'bg-white/10 text-[#E6E1D6] hover:bg-white/15'
                  }`}
                >
                  Ch. {ch.number}: {ch.titleEn}
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Table of Contents */}
      <section className="pt-10 space-y-5">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-2xl font-semibold text-[#1C1917]">
            Table of Contents
          </h2>
          {chapters.length > 0 && (
            <span className="text-xs text-[#78716C] tabular-nums">
              {chapters.length} {chapters.length === 1 ? 'section' : 'sections'}
            </span>
          )}
        </div>

        {chapters.length === 0 ? (
          <div className="p-6 rounded-lg bg-white border border-[#E6E1D6] text-sm text-[#78716C]">
            {hasPlayableVideo
              ? 'Watch the complete presentation above. Written chapter transcripts are being prepared.'
              : 'Chapters for this edition are currently being prepared by the Islam Script editorial team.'}
          </div>
        ) : (
          <div className="divide-y divide-[#E6E1D6] bg-white border border-[#E6E1D6] rounded-xl overflow-hidden">
            {chapters.map((ch) => {
              const hasYtChapter = isRealYouTubeId(ch.youtubeVideoId);
              return (
                <div
                  key={ch.id}
                  className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#FAF9F6] transition-colors"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs text-[#14532D] font-medium tabular-nums">
                      Chapter {ch.number}
                      {ch.durationSeconds > 0 && ` · ${formatDuration(ch.durationSeconds)}`}
                    </div>
                    <div className="font-display text-base font-semibold text-[#1C1917]">
                      {ch.titleEn}
                    </div>
                    {ch.titleAr && (
                      <div dir="rtl" lang="ar" className="font-arabic text-base text-[#8A652A]">
                        {ch.titleAr}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {ch.hasText && (
                      <Link
                        to={`/library/${work.slug}/read/${ch.number}`}
                        className="px-3.5 py-2 rounded-md border border-[#E6E1D6] bg-white text-xs font-medium text-[#1C1917] hover:border-[#14532D] hover:text-[#14532D] transition-colors whitespace-nowrap"
                      >
                        Read Chapter
                      </Link>
                    )}
                    {hasYtChapter && (
                      <button
                        type="button"
                        onClick={() => openChapterVideo(ch)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#14532D] text-white text-xs font-medium hover:bg-[#166534] transition-colors whitespace-nowrap"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Watch</span>
                      </button>
                    )}
                    {(work.hasAudio || hasYtChapter || ch.audioUrl) && (
                      <button
                        type="button"
                        onClick={() => handleListen(ch)}
                        className="px-3.5 py-2 rounded-md bg-[#FAF9F6] border border-[#E6E1D6] text-xs font-medium text-[#44403C] hover:border-[#B8B0A0] transition-colors whitespace-nowrap"
                      >
                        Listen
                      </button>
                    )}
                    {user?.role === 'admin' && (
                      <button
                        type="button"
                        onClick={() =>
                          setYoutubeTarget({
                            mode: 'chapter',
                            id: ch.id,
                            title: `Ch. ${ch.number}: ${ch.titleEn}`,
                            currentValue: ch.youtubeVideoId,
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-white border border-[#E6E1D6] text-xs font-medium text-[#14532D] hover:border-[#14532D] transition-colors whitespace-nowrap"
                      >
                        <Video className="w-3.5 h-3.5" />
                        <span>{hasYtChapter ? 'Edit Video Link' : 'Add Video Link'}</span>
                      </button>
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
          setData((prev) =>
            prev ? { ...prev, work: { ...prev.work, coverImage: newUrl } } : prev,
          );
          setCoverNotice(message);
        }}
      />
      <YouTubeLinkEditorModal
        target={youtubeTarget}
        onClose={() => setYoutubeTarget(null)}
        onSaved={(newStoredValue, message) => {
          if (youtubeTarget?.mode === 'work') {
            setData((prev) =>
              prev
                ? {
                    ...prev,
                    work: {
                      ...prev.work,
                      youtubePlaylistId: newStoredValue,
                      hasVideo: Boolean(newStoredValue) || prev.work.hasVideo,
                    },
                  }
                : prev,
            );
          } else if (youtubeTarget?.mode === 'chapter') {
            setData((prev) =>
              prev
                ? {
                    ...prev,
                    chapters: prev.chapters.map((c) =>
                      c.id === youtubeTarget.id ? { ...c, youtubeVideoId: newStoredValue } : c,
                    ),
                  }
                : prev,
            );
          }
          setCoverNotice(message);
        }}
      />
    </div>
  );
}
