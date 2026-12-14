import { useEffect, useState } from 'react';
import { Bookmark, BookOpen, Image as ImageIcon, LogOut, MessageSquare, Trash2, Shield } from 'lucide-react';
import { Link, useRouter } from '../lib/router.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useBranding } from '../context/BrandingContext.tsx';
import { apiFetch } from '../lib/firebase.ts';
import { PlaylistCard, VideoCard, WorkCard } from '../components/Cards.tsx';
import {
  CoverEditorModal,
  DEFAULT_BOOK_COVER,
  type CoverModalTarget,
} from '../components/CoverEditorModal.tsx';
import {
  YouTubeLinkEditorModal,
  type YouTubeModalTarget,
} from '../components/YouTubeLinkEditorModal.tsx';
import type {
  BookmarkItem,
  ContinueItem,
  NoteItem,
  PlaylistItem,
  VideoItem,
  Work,
} from '../types/index.ts';

interface DashboardData {
  savedWorks: Work[];
  savedPlaylists: PlaylistItem[];
  savedVideos: VideoItem[];
  continueReading: ContinueItem[];
  bookmarks: BookmarkItem[];
  notes: NoteItem[];
}

export function DashboardPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const { logoUrl, setLogoUrl } = useBranding();
  const { navigate } = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [coverTarget, setCoverTarget] = useState<CoverModalTarget | null>(null);
  const [ytTarget, setYtTarget] = useState<YouTubeModalTarget | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user || !user.emailVerified) {
      setLoading(false);
      return;
    }

    apiFetch('/api/dashboard')
      .then((res) => (res.ok ? res.json() : null))
      .then((json: DashboardData | null) => setData(json))
      .finally(() => setLoading(false));
  }, [authLoading, user]);

  if (authLoading || loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-20 text-center text-sm text-[#78716C]">
        Loading your personal library…
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#1C1917]">Sign In Required</h1>
        <p className="text-sm text-[#57534E]">
          Please log in to view your saved works, reading progress, bookmarks, and private notes.
        </p>
        <Link
          to="/login"
          className="inline-block px-6 py-2.5 rounded-md bg-[#14532D] text-white font-medium text-sm"
        >
          Log In / Sign Up
        </Link>
      </div>
    );
  }

  if (!user.emailVerified) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#1C1917]">Verify Your Email</h1>
        <p className="text-sm text-[#57534E]">
          Please verify your email address ({user.email}) before accessing your private library dashboard.
        </p>
        <Link
          to={`/verify-email?email=${encodeURIComponent(user.email)}`}
          className="inline-block px-6 py-2.5 rounded-md bg-[#14532D] text-white font-medium text-sm"
        >
          Enter Verification Code
        </Link>
      </div>
    );
  }

  const removeBookmark = async (id: number) => {
    const res = await apiFetch(`/api/bookmarks/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setData((prev) =>
        prev ? { ...prev, bookmarks: prev.bookmarks.filter((b) => b.id !== id) } : prev,
      );
    }
  };

  const removeNote = async (id: number) => {
    const res = await apiFetch(`/api/notes/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setData((prev) => (prev ? { ...prev, notes: prev.notes.filter((n) => n.id !== id) } : prev));
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 space-y-10">
      {/* Profile Header */}
      <div className="bg-white border border-[#E6E1D6] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {user.image ? (
            <img
              src={user.image}
              alt={user.name}
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-full object-cover border border-[#E6E1D6]"
            />
          ) : (
            <div className="w-14 h-14 rounded-full bg-[#F3EFE6] border border-[#E6E1D6] flex items-center justify-center font-display text-xl text-[#14532D]">
              {user.name.slice(0, 1).toUpperCase()}
            </div>
          )}
          <div>
            <h1 className="font-display text-2xl font-bold text-[#1C1917]">{user.name}</h1>
            <p className="text-xs text-[#78716C]">
              {user.email} · {user.role === 'admin' ? 'Administrator' : 'Member'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {user.role === 'admin' && (
            <>
              <button
                type="button"
                onClick={() =>
                  setCoverTarget({
                    mode: 'logo',
                    title: 'Site Logo (Header & Footer)',
                    currentUrl: logoUrl || '',
                  })
                }
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-[#E6E1D6] bg-[#FAF9F6] text-xs font-semibold text-[#14532D] hover:border-[#14532D]"
              >
                <ImageIcon className="w-4 h-4" />
                <span>Change Site Logo</span>
              </button>
              <Link
                to="/admin"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-[#14532D]/30 bg-[#14532D]/10 text-xs font-semibold text-[#14532D]"
              >
                <Shield className="w-4 h-4" />
                <span>Admin Studio</span>
              </Link>
            </>
          )}
          <button
            type="button"
            onClick={async () => {
              await logout();
              navigate('/');
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#FAF9F6] border border-[#E6E1D6] text-xs font-medium text-[#44403C] hover:border-[#B8B0A0]"
          >
            <LogOut className="w-4 h-4 text-[#78716C]" />
            <span>Log Out</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="p-3.5 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-sm text-[#065F46]">
          {notice}
        </div>
      )}

      {/* Continue Reading / Listening */}
      {data && data.continueReading.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-2xl font-semibold text-[#1C1917]">
            Continue Reading &amp; Listening
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.continueReading.map((c) => (
              <Link
                key={c.workId}
                to={`/library/${c.slug}/read/${c.chapterNumber}`}
                className="bg-white border border-[#E6E1D6] rounded-xl p-4 hover:border-[#B8B0A0] space-y-2"
              >
                <div className="text-xs text-[#14532D] font-medium tabular-nums">
                  Chapter {c.chapterNumber} · {c.scrollPosition}% read
                </div>
                <div className="font-display text-base font-semibold text-[#1C1917]">
                  {c.titleEn}
                </div>
                <div className="text-xs text-[#78716C]">{c.chapterTitleEn}</div>
                <div className="w-full h-1.5 bg-[#E6E1D6] rounded overflow-hidden">
                  <div
                    className="h-full bg-[#14532D]"
                    style={{ width: `${Math.max(8, c.scrollPosition)}%` }}
                  />
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* My Library (Saved Works) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-semibold text-[#1C1917]">My Library</h2>
          <Link to="/library" className="text-xs text-[#14532D] font-medium hover:underline">
            Browse more works
          </Link>
        </div>
        {!data || data.savedWorks.length === 0 ? (
          <div className="p-6 rounded-xl bg-white border border-[#E6E1D6] text-sm text-[#57534E] flex items-center gap-3">
            <BookOpen className="w-5 h-5 text-[#14532D]" />
            <span>No saved works yet. Visit any work page and click &ldquo;Save to My Library&rdquo;.</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {data.savedWorks.map((w) => (
              <WorkCard
                key={w.id}
                work={w}
                onEditCover={
                  user.role === 'admin'
                    ? (target) =>
                        setCoverTarget({
                          mode: 'single_work',
                          id: target.id,
                          title: target.titleEn,
                          currentUrl: target.coverImage || DEFAULT_BOOK_COVER,
                        })
                    : undefined
                }
                onEditYouTube={
                  user.role === 'admin'
                    ? (target) =>
                        setYtTarget({
                          mode: 'work',
                          id: target.id,
                          title: target.titleEn,
                          currentValue: target.youtubePlaylistId,
                        })
                    : undefined
                }
              />
            ))}
          </div>
        )}
      </section>

      {/* Bookmarks & Private Notes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 pt-6 border-t border-[#E6E1D6]">
        <section className="space-y-4">
          <h2 className="font-display text-xl font-semibold text-[#1C1917] flex items-center gap-2">
            <Bookmark className="w-5 h-5 text-[#14532D]" />
            <span>Bookmarks ({data?.bookmarks.length ?? 0})</span>
          </h2>
          {!data || data.bookmarks.length === 0 ? (
            <div className="p-5 rounded-xl bg-white border border-[#E6E1D6] text-sm text-[#78716C]">
              No bookmarks saved yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {data.bookmarks.map((b) => (
                <div
                  key={b.id}
                  className="p-4 rounded-xl bg-white border border-[#E6E1D6] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <Link
                      to={`/library/${b.workSlug}/read/${b.chapterNumber}`}
                      className="text-sm font-medium text-[#1C1917] hover:text-[#14532D] block truncate"
                    >
                      {b.label}
                    </Link>
                    <p className="text-xs text-[#78716C] truncate">
                      {b.workTitleEn} · Ch. {b.chapterNumber} ({b.position}%)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeBookmark(b.id)}
                    aria-label="Remove bookmark"
                    className="p-1.5 text-red-600 hover:text-red-500"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-4">
          <h2 className="font-display text-xl font-semibold text-[#1C1917] flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-[#14532D]" />
            <span>Private Study Notes ({data?.notes.length ?? 0})</span>
          </h2>
          {!data || data.notes.length === 0 ? (
            <div className="p-5 rounded-xl bg-white border border-[#E6E1D6] text-sm text-[#78716C]">
              No private notes saved yet.
            </div>
          ) : (
            <div className="space-y-3">
              {data.notes.map((n) => (
                <div
                  key={n.id}
                  className="p-4 rounded-xl bg-white border border-[#E6E1D6] space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      to={`/library/${n.workSlug}/read/${n.chapterNumber}`}
                      className="text-xs font-semibold text-[#14532D] hover:underline"
                    >
                      {n.workTitleEn} · Ch. {n.chapterNumber}
                    </Link>
                    <button
                      type="button"
                      onClick={() => removeNote(n.id)}
                      aria-label="Delete note"
                      className="text-red-600 hover:text-red-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  {n.selectedText && (
                    <p className="text-xs italic text-[#78716C]">“{n.selectedText}”</p>
                  )}
                  <p className="text-sm text-[#1C1917]">{n.noteText}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Saved Series & Videos */}
      {data && (data.savedPlaylists.length > 0 || data.savedVideos.length > 0) && (
        <section className="space-y-6 pt-6 border-t border-[#E6E1D6]">
          <h2 className="font-display text-2xl font-semibold text-[#1C1917]">
            Saved Podcast Series &amp; Videos
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {data.savedPlaylists.map((p) => (
              <PlaylistCard
                key={`pl-${p.id}`}
                playlist={p}
                onEditCover={
                  user.role === 'admin'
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
                  user.role === 'admin'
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
            {data.savedVideos.map((v) => (
              <VideoCard
                key={`vid-${v.id}`}
                video={v}
                onEditCover={
                  user.role === 'admin'
                    ? (target) =>
                        setCoverTarget({
                          mode: 'video',
                          id: target.id,
                          title: target.title,
                          currentUrl: target.thumbnail || DEFAULT_BOOK_COVER,
                        })
                    : undefined
                }
                onEditYouTube={
                  user.role === 'admin'
                    ? (target) =>
                        setYtTarget({
                          mode: 'video',
                          id: target.id,
                          title: target.title,
                          currentValue: target.youtubeVideoId,
                        })
                    : undefined
                }
              />
            ))}
          </div>
        </section>
      )}

      <CoverEditorModal
        target={coverTarget}
        onClose={() => setCoverTarget(null)}
        onSaved={(newUrl, message) => {
          setNotice(message);
          if (coverTarget?.mode === 'logo') {
            setLogoUrl(newUrl || null);
            return;
          }
          setData((prev) => {
            if (!prev) return prev;
            if (coverTarget?.mode === 'single_work' && coverTarget.id) {
              return {
                ...prev,
                savedWorks: prev.savedWorks.map((w) =>
                  w.id === coverTarget.id ? { ...w, coverImage: newUrl } : w,
                ),
              };
            }
            if (coverTarget?.mode === 'playlist' && coverTarget.id) {
              return {
                ...prev,
                savedPlaylists: prev.savedPlaylists.map((p) =>
                  p.id === coverTarget.id ? { ...p, coverImage: newUrl } : p,
                ),
              };
            }
            if (coverTarget?.mode === 'video' && coverTarget.id) {
              return {
                ...prev,
                savedVideos: prev.savedVideos.map((v) =>
                  v.id === coverTarget.id ? { ...v, thumbnail: newUrl } : v,
                ),
              };
            }
            return prev;
          });
        }}
      />

      <YouTubeLinkEditorModal
        target={ytTarget}
        onClose={() => setYtTarget(null)}
        onSaved={(newStoredValue, message) => {
          setNotice(message);
          if (!ytTarget) return;
          setData((prev) => {
            if (!prev) return prev;
            if (ytTarget.mode === 'work') {
              return {
                ...prev,
                savedWorks: prev.savedWorks.map((w) =>
                  w.id === ytTarget.id ? { ...w, youtubePlaylistId: newStoredValue } : w,
                ),
              };
            }
            if (ytTarget.mode === 'playlist') {
              return {
                ...prev,
                savedPlaylists: prev.savedPlaylists.map((p) =>
                  p.id === ytTarget.id ? { ...p, youtubePlaylistId: newStoredValue || '' } : p,
                ),
              };
            }
            if (ytTarget.mode === 'video') {
              return {
                ...prev,
                savedVideos: prev.savedVideos.map((v) =>
                  v.id === ytTarget.id ? { ...v, youtubeVideoId: newStoredValue || '' } : v,
                ),
              };
            }
            return prev;
          });
        }}
      />
    </div>
  );
}
