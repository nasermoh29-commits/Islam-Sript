import React, { useEffect, useMemo, useRef, useState } from 'react';
import DOMPurify from 'dompurify';
import { marked } from 'marked';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Headphones,
  Image as ImageIcon,
  MessageSquarePlus,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { Link, useRouter } from '../lib/router.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useAudio } from '../context/AudioContext.tsx';
import { apiFetch } from '../lib/firebase.ts';
import { buildReaderFallback, fetchApiOrFallback } from '../lib/catalogFallback.ts';
import { getWorkYouTubeEmbed, isRealYouTubeId } from '../lib/format.ts';
import {
  CoverEditorModal,
  DEFAULT_BOOK_COVER,
  type CoverModalTarget,
} from '../components/CoverEditorModal.tsx';
import {
  YouTubeLinkEditorModal,
  type YouTubeModalTarget,
} from '../components/YouTubeLinkEditorModal.tsx';
import type { BookmarkItem, ChapterDetail, ChapterSummary, NoteItem, Work } from '../types/index.ts';

type ReaderTheme = 'light' | 'sepia' | 'dark';

interface ReaderResponse {
  work: Work;
  chapter: ChapterDetail;
  chapters: ChapterSummary[];
  bookmarks: BookmarkItem[];
  notes: NoteItem[];
  progress: {
    chapterId: number;
    scrollPosition: number;
    audioPositionSeconds: number;
  } | null;
}

const THEME_STYLES: Record<ReaderTheme, { page: string; card: string; text: string; muted: string; border: string; accent: string }> = {
  light: {
    page: 'bg-[#FAF9F6] text-[#1C1917]',
    card: 'bg-white border-[#E6E1D6]',
    text: 'text-[#1C1917]',
    muted: 'text-[#57534E]',
    border: 'border-[#E6E1D6]',
    accent: 'text-[#14532D]',
  },
  sepia: {
    page: 'bg-[#F4ECD8] text-[#2C2218]',
    card: 'bg-[#ECE0C6] border-[#9C7D46]/35',
    text: 'text-[#2C2218]',
    muted: 'text-[#6A563C]',
    border: 'border-[#9C7D46]/30',
    accent: 'text-[#78350F]',
  },
  dark: {
    page: 'bg-[#12110F] text-[#F5ECD7]',
    card: 'bg-[#1A1714] border-[#3B332A]',
    text: 'text-[#EFE4CC]',
    muted: 'text-[#A8987A]',
    border: 'border-[#3B332A]',
    accent: 'text-[#E3B85A]',
  },
};

export function ReaderPage({ slug, chapterNumber }: { slug: string; chapterNumber: number }) {
  const { user } = useAuth();
  const { navigate } = useRouter();
  const { playTrack } = useAudio();

  const [data, setData] = useState<ReaderResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [theme, setTheme] = useState<ReaderTheme>('light');
  const [fontSize, setFontSize] = useState<number>(19);
  const [lineHeight, setLineHeight] = useState<number>(1.8);
  const [bilingual, setBilingual] = useState<boolean>(true);
  const [scrollPct, setScrollPct] = useState<number>(0);

  const [bookmarkLabel, setBookmarkLabel] = useState('');
  const [selectedQuote, setSelectedQuote] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showVideo, setShowVideo] = useState(false);
  const [coverTarget, setCoverTarget] = useState<CoverModalTarget | null>(null);
  const [ytTarget, setYtTarget] = useState<YouTubeModalTarget | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchApiOrFallback<ReaderResponse | null>(
      `/api/works/${encodeURIComponent(slug)}/chapters/${chapterNumber}`,
      (catalog) => buildReaderFallback(catalog, slug, chapterNumber),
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
  }, [slug, chapterNumber, user?.id]);

  // Track scroll depth and save reading progress
  useEffect(() => {
    if (!data) return;
    let saveTimeout: ReturnType<typeof setTimeout> | null = null;

    const onScroll = () => {
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const pct = docHeight > 0 ? Math.min(100, Math.max(0, Math.round((window.scrollY / docHeight) * 100))) : 0;
      setScrollPct(pct);

      if (user?.emailVerified) {
        if (saveTimeout) clearTimeout(saveTimeout);
        saveTimeout = setTimeout(() => {
          void apiFetch('/api/progress/reading', {
            method: 'POST',
            body: JSON.stringify({
              workId: data.work.id,
              chapterId: data.chapter.id,
              scrollPosition: pct,
            }),
          });
        }, 1200);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (saveTimeout) clearTimeout(saveTimeout);
    };
  }, [data, user?.emailVerified]);

  const sanitizedEnHtml = useMemo(() => {
    if (!data?.chapter.contentMarkdown) return '';
    const rawHtml = marked.parse(data.chapter.contentMarkdown, { async: false }) as string;
    return DOMPurify.sanitize(rawHtml);
  }, [data?.chapter.contentMarkdown]);

  const sanitizedArHtml = useMemo(() => {
    if (!data?.chapter.contentArabic) return '';
    const rawHtml = marked.parse(data.chapter.contentArabic, { async: false }) as string;
    return DOMPurify.sanitize(rawHtml);
  }, [data?.chapter.contentArabic]);

  const captureTextSelection = () => {
    const sel = window.getSelection()?.toString().trim();
    if (sel && sel.length > 3) {
      setSelectedQuote(sel.slice(0, 600));
    }
  };

  const handleAddBookmark = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.emailVerified || !data) {
      navigate('/login');
      return;
    }
    const label = bookmarkLabel.trim() || `${data.chapter.titleEn} (${scrollPct}%)`;
    const res = await apiFetch('/api/bookmarks', {
      method: 'POST',
      body: JSON.stringify({
        chapterId: data.chapter.id,
        position: scrollPct,
        label,
      }),
    });
    if (res.ok) {
      const json = (await res.json()) as { bookmark: BookmarkItem };
      setData((prev) => (prev ? { ...prev, bookmarks: [json.bookmark, ...prev.bookmarks] } : prev));
      setBookmarkLabel('');
      setFeedback('Bookmark saved.');
    }
  };

  const handleDeleteBookmark = async (id: number) => {
    const res = await apiFetch(`/api/bookmarks/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setData((prev) =>
        prev ? { ...prev, bookmarks: prev.bookmarks.filter((b) => b.id !== id) } : prev,
      );
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.emailVerified || !data) {
      navigate('/login');
      return;
    }
    if (!noteInput.trim()) return;
    const res = await apiFetch('/api/notes', {
      method: 'POST',
      body: JSON.stringify({
        chapterId: data.chapter.id,
        selectedText: selectedQuote || undefined,
        noteText: noteInput.trim(),
      }),
    });
    if (res.ok) {
      const json = (await res.json()) as { note: NoteItem };
      setData((prev) => (prev ? { ...prev, notes: [json.note, ...prev.notes] } : prev));
      setNoteInput('');
      setSelectedQuote('');
      setFeedback('Private note saved.');
    }
  };

  const handleDeleteNote = async (id: number) => {
    const res = await apiFetch(`/api/notes/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setData((prev) => (prev ? { ...prev, notes: prev.notes.filter((n) => n.id !== id) } : prev));
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center text-sm text-[#78716C]">
        Opening reading edition…
      </div>
    );
  }

  if (!data) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center space-y-3">
        <h1 className="font-display text-2xl text-[#1C1917]">Chapter Not Found</h1>
        <Link to={`/library/${slug}`} className="text-sm text-[#14532D] underline">
          Return to Table of Contents
        </Link>
      </div>
    );
  }

  const { work, chapter, chapters } = data;
  const idx = chapters.findIndex((c) => c.number === chapter.number);
  const prevChapter = idx > 0 ? chapters[idx - 1] : null;
  const nextChapter = idx >= 0 && idx < chapters.length - 1 ? chapters[idx + 1] : null;
  const st = THEME_STYLES[theme];

  const chapterYtId = isRealYouTubeId(chapter.youtubeVideoId) ? chapter.youtubeVideoId : null;
  const bookYt = getWorkYouTubeEmbed(work.youtubePlaylistId);
  const inlineEmbedUrl = chapterYtId
    ? `https://www.youtube.com/embed/${chapterYtId}?rel=0`
    : bookYt?.embedUrl ?? null;

  return (
    <div className={`min-h-screen transition-colors duration-200 ${st.page}`}>
      {/* Reading Progress Hairline */}
      <div className="sticky top-16 z-30 h-1 bg-black/5">
        <div
          className="h-full bg-[#14532D] transition-all duration-150"
          style={{ width: `${scrollPct}%` }}
        />
      </div>

      {/* Reader Toolbar */}
      <div className={`border-b ${st.border} ${st.card}`}>
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              to={`/library/${work.slug}`}
              className={`text-xs sm:text-sm font-medium ${st.accent} hover:underline whitespace-nowrap`}
            >
              ← {work.titleEn}
            </Link>
            <span className={`text-xs ${st.muted} hidden sm:inline tabular-nums`}>
              · Chapter {chapter.number} ({scrollPct}%)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Theme Switcher */}
            <div className={`inline-flex rounded-md border ${st.border} overflow-hidden text-xs`}>
              {(['light', 'sepia', 'dark'] as ReaderTheme[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTheme(t)}
                  className={`px-2.5 py-1.5 capitalize font-medium ${
                    theme === t ? 'bg-[#14532D] text-white' : st.muted
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            {/* Font Size */}
            <div className={`inline-flex items-center rounded-md border ${st.border} text-xs`}>
              <button
                type="button"
                onClick={() => setFontSize((s) => Math.max(15, s - 2))}
                aria-label="Decrease font size"
                className="px-2.5 py-1.5"
              >
                A-
              </button>
              <span className={`px-1.5 tabular-nums ${st.muted}`}>{fontSize}px</span>
              <button
                type="button"
                onClick={() => setFontSize((s) => Math.min(26, s + 2))}
                aria-label="Increase font size"
                className="px-2.5 py-1.5"
              >
                A+
              </button>
            </div>

            {/* Line Spacing */}
            <button
              type="button"
              onClick={() => setLineHeight((lh) => (lh === 1.6 ? 1.85 : lh === 1.85 ? 2.1 : 1.6))}
              className={`px-2.5 py-1.5 rounded-md border ${st.border} text-xs tabular-nums`}
            >
              Spacing {lineHeight}
            </button>

            {/* Side-by-side Arabic */}
            {Boolean(chapter.contentArabic) && (
              <button
                type="button"
                onClick={() => setBilingual((b) => !b)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border ${st.border} text-xs font-medium ${
                  bilingual ? st.accent : st.muted
                }`}
              >
                <Columns2 className="w-3.5 h-3.5" />
                <span>Arabic + English</span>
              </button>
            )}

            {inlineEmbedUrl && (
              <button
                type="button"
                onClick={() => setShowVideo((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-medium ${
                  showVideo
                    ? 'bg-[#1C1917] border-[#1C1917] text-white'
                    : `${st.border} ${st.accent}`
                }`}
              >
                <Video className="w-3.5 h-3.5" />
                <span>{showVideo ? 'Hide Video' : 'Watch Video'}</span>
              </button>
            )}

            {/* Listen button */}
            {(work.hasAudio || chapter.youtubeVideoId || chapter.audioUrl || bookYt) && (
              <button
                type="button"
                onClick={() =>
                  playTrack({
                    workId: work.id,
                    workSlug: work.slug,
                    workTitleEn: work.titleEn,
                    chapterId: chapter.id,
                    chapterNumber: chapter.number,
                    chapterTitleEn: chapter.titleEn,
                    chapterTitleAr: chapter.titleAr,
                    youtubeVideoId: chapter.youtubeVideoId,
                    audioUrl: chapter.audioUrl,
                    coverImage: work.coverImage,
                    workYoutubePlaylistId: work.youtubePlaylistId,
                    durationSeconds: chapter.durationSeconds,
                    playlistChapters: chapters,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#14532D] text-white text-xs font-medium hover:bg-[#166534]"
              >
                <Headphones className="w-3.5 h-3.5" />
                <span>Listen</span>
              </button>
            )}

            {user?.role === 'admin' && (
              <>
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
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border ${st.border} text-xs font-medium ${st.accent}`}
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Book Cover</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setYtTarget({
                      mode: 'chapter',
                      id: chapter.id,
                      title: `${work.titleEn} — Ch. ${chapter.number}: ${chapter.titleEn}`,
                      currentValue: chapter.youtubeVideoId,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#1C1917] text-white text-xs font-medium hover:bg-[#14532D]"
                >
                  <Video className="w-3.5 h-3.5" />
                  <span>{chapterYtId ? 'Edit Chapter Video' : 'Add Chapter Video'}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Main Reader Grid: Prose + Private Study Margin */}
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-10 items-start">
        <article
          ref={contentRef}
          onMouseUp={captureTextSelection}
          className="space-y-8"
        >
          <header className={`pb-6 border-b ${st.border} space-y-2`}>
            <div className={`text-xs font-semibold uppercase tracking-widest ${st.accent}`}>
              Chapter {chapter.number}
            </div>
            <h1 className="font-display text-2xl sm:text-4xl font-bold leading-tight">
              {chapter.titleEn}
            </h1>
            {chapter.titleAr && (
              <p dir="rtl" lang="ar" className="font-arabic text-2xl text-[#8A652A]">
                {chapter.titleAr}
              </p>
            )}
          </header>

          {showVideo && inlineEmbedUrl && (
            <div className="rounded-xl overflow-hidden border border-[#2C2824] bg-black shadow-md">
              <div className="flex items-center justify-between px-4 py-2 bg-[#1C1917] text-xs text-[#E6E1D6]">
                <span>Playing on Islam Script · {chapter.titleEn}</span>
                <button
                  type="button"
                  onClick={() => setShowVideo(false)}
                  aria-label="Hide inline video"
                  className="p-1 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="aspect-video w-full">
                <iframe
                  src={`${inlineEmbedUrl}${inlineEmbedUrl.includes('?') ? '&' : '?'}autoplay=1`}
                  title={chapter.titleEn}
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            </div>
          )}

          <div
            className={
              bilingual && chapter.contentArabic
                ? 'grid grid-cols-1 md:grid-cols-2 gap-8 items-start'
                : 'max-w-prose'
            }
          >
            {/* English Reading Column */}
            <div
              className={`font-serif-book space-y-4 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:mt-6 [&_h3]:font-display [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:mt-4 [&_blockquote]:italic [&_blockquote]:opacity-90 [&_blockquote]:py-2 [&_blockquote]:px-4 [&_blockquote]:border-y [&_blockquote]:border-[#E6E1D6] [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6 ${st.text}`}
              style={{ fontSize: `${fontSize}px`, lineHeight }}
              dangerouslySetInnerHTML={{
                __html: sanitizedEnHtml || '<p>No English text has been published for this chapter yet.</p>',
              }}
            />

            {/* Optional Arabic Column */}
            {bilingual && chapter.contentArabic && (
              <div
                dir="rtl"
                lang="ar"
                className={`font-arabic space-y-4 [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:mt-5 [&_h3]:text-xl [&_h3]:font-bold [&_blockquote]:py-2 [&_blockquote]:px-4 [&_blockquote]:border-y [&_blockquote]:border-[#E6E1D6] [&_ul]:list-disc [&_ul]:pr-6 ${st.text}`}
                style={{ fontSize: `${fontSize + 2}px`, lineHeight: Math.max(1.9, lineHeight) }}
                dangerouslySetInnerHTML={{ __html: sanitizedArHtml }}
              />
            )}
          </div>

          {/* Prev / Next Chapter */}
          <nav
            aria-label="Chapter navigation"
            className={`pt-8 border-t ${st.border} flex items-center justify-between gap-4`}
          >
            {prevChapter ? (
              <Link
                to={`/library/${work.slug}/read/${prevChapter.number}`}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-md border ${st.border} text-sm font-medium`}
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous: Ch. {prevChapter.number}</span>
              </Link>
            ) : (
              <div />
            )}
            {nextChapter && (
              <Link
                to={`/library/${work.slug}/read/${nextChapter.number}`}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#14532D] text-white text-sm font-medium hover:bg-[#166534]"
              >
                <span>Next: Ch. {nextChapter.number}</span>
                <ChevronRight className="w-4 h-4" />
              </Link>
            )}
          </nav>
        </article>

        {/* Study Margin: Bookmarks & Private Notes */}
        <aside className={`rounded-xl border p-5 space-y-6 ${st.card}`}>
          <div className="space-y-1">
            <h2 className={`font-display text-base font-semibold ${st.accent}`}>
              Study Margin
            </h2>
            <p className={`text-xs ${st.muted}`}>
              Bookmarks and notes are private to your account. Highlight any passage to quote it.
            </p>
          </div>

          {feedback && (
            <div className={`text-xs ${st.accent} font-medium`} role="status">
              {feedback}
            </div>
          )}

          {!user ? (
            <div className={`p-4 rounded-lg border ${st.border} space-y-3 text-xs`}>
              <p className={st.muted}>Sign in to save bookmarks, highlights, and private notes.</p>
              <Link
                to="/login"
                className="inline-block px-4 py-2 rounded-md bg-[#14532D] text-white font-medium"
              >
                Log In / Sign Up
              </Link>
            </div>
          ) : (
            <>
              {/* Add Bookmark */}
              <form onSubmit={handleAddBookmark} className="space-y-2">
                <label className={`text-xs font-semibold uppercase tracking-wider ${st.accent} flex items-center gap-1.5`}>
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>Bookmarks ({data.bookmarks.length})</span>
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={bookmarkLabel}
                    onChange={(e) => setBookmarkLabel(e.target.value)}
                    placeholder={`Bookmark at ${scrollPct}%`}
                    className={`flex-1 px-3 py-1.5 rounded border ${st.border} bg-transparent text-xs focus:outline-none focus:border-[#14532D]`}
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded bg-[#14532D] text-white text-xs font-medium"
                  >
                    Save
                  </button>
                </div>
                <ul className="space-y-1.5 pt-1">
                  {data.bookmarks.map((b) => (
                    <li
                      key={b.id}
                      className={`flex items-center justify-between gap-2 text-xs p-2 rounded border ${st.border}`}
                    >
                      <span className="truncate">
                        {b.label} ({b.position}%)
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteBookmark(b.id)}
                        aria-label="Delete bookmark"
                        className="text-red-600 hover:text-red-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              </form>

              {/* Add Private Note */}
              <form onSubmit={handleAddNote} className={`space-y-2.5 pt-4 border-t ${st.border}`}>
                <label className={`text-xs font-semibold uppercase tracking-wider ${st.accent} flex items-center gap-1.5`}>
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  <span>Private Notes ({data.notes.length})</span>
                </label>

                {selectedQuote && (
                  <div className={`p-2.5 rounded border ${st.border} text-xs italic ${st.muted}`}>
                    “{selectedQuote}”
                    <button
                      type="button"
                      onClick={() => setSelectedQuote('')}
                      className={`ml-2 underline ${st.accent}`}
                    >
                      clear
                    </button>
                  </div>
                )}

                <textarea
                  rows={3}
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Write a private reflection or study note..."
                  className={`w-full px-3 py-2 rounded border ${st.border} bg-transparent text-xs focus:outline-none focus:border-[#14532D]`}
                />
                <button
                  type="submit"
                  className="w-full py-2 rounded-md bg-[#14532D] text-white text-xs font-medium"
                >
                  Save Private Note
                </button>

                <div className="space-y-2 pt-2">
                  {data.notes.map((n) => (
                    <div key={n.id} className={`p-3 rounded-lg border ${st.border} space-y-1.5 text-xs`}>
                      {n.selectedText && (
                        <p className={`italic ${st.muted} line-clamp-3`}>“{n.selectedText}”</p>
                      )}
                      <p className="leading-relaxed">{n.noteText}</p>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => handleDeleteNote(n.id)}
                          aria-label="Delete note"
                          className="text-red-600 hover:text-red-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </form>
            </>
          )}
        </aside>
      </div>

      <CoverEditorModal
        target={coverTarget}
        onClose={() => setCoverTarget(null)}
        onSaved={(newUrl, message) => {
          setFeedback(message);
          setData((prev) =>
            prev ? { ...prev, work: { ...prev.work, coverImage: newUrl } } : prev,
          );
        }}
      />

      <YouTubeLinkEditorModal
        target={ytTarget}
        onClose={() => setYtTarget(null)}
        onSaved={(newStoredValue, message) => {
          setFeedback(message);
          setData((prev) =>
            prev
              ? {
                  ...prev,
                  chapter: { ...prev.chapter, youtubeVideoId: newStoredValue },
                  chapters: prev.chapters.map((ch) =>
                    ch.id === prev.chapter.id ? { ...ch, youtubeVideoId: newStoredValue } : ch,
                  ),
                }
              : prev,
          );
          if (newStoredValue) {
            setShowVideo(true);
          }
        }}
      />
    </div>
  );
}
