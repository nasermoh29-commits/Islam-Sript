import React, { useEffect, useState } from 'react';
import {
  RefreshCw,
  Plus,
  Trash2,
  Download,
  MailOpen,
  Image as ImageIcon,
  Upload,
  RotateCcw,
  Video,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiFetch } from '../lib/firebase.ts';
import { Link } from '../lib/router.tsx';
import { formatYouTubeInputValue, getWorkYouTubeEmbed, isRealYouTubeId } from '../lib/format.ts';
import { MediaImage } from '../components/MediaImage.tsx';
import {
  CoverEditorModal,
  CURATED_PHOTOS,
  DEFAULT_BOOK_COVER,
  DEFAULT_HERO_IMAGE,
  uploadPhotoFile,
  type CoverModalTarget,
} from '../components/CoverEditorModal.tsx';
import type {
  ChannelStats,
  ChapterSummary,
  PlaylistItem,
  SectionItem,
  User,
  VideoItem,
  Work,
} from '../types/index.ts';

interface ContactMsg {
  id: number;
  name: string;
  email: string;
  subject: string | null;
  message: string;
  isRead: boolean;
  createdAt: string;
}

interface AdminOverview {
  works: Work[];
  chapters: ChapterSummary[];
  sections: SectionItem[];
  playlists: PlaylistItem[];
  videos: VideoItem[];
  messages: ContactMsg[];
  channelStats: ChannelStats | null;
  newsletterCount: number;
}

type PhotoTab = 'books' | 'hero' | 'playlists' | 'videos';

export function AdminPage() {
  const { user, loading: authLoading, setUserDirect } = useAuth();
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // First-run claim / passcode state
  const [bootstrap, setBootstrap] = useState<{ canClaim: boolean; requiresPasscode: boolean } | null>(
    null,
  );
  const [claimName, setClaimName] = useState('Muhammad Al-Amrani');
  const [claimEmail, setClaimEmail] = useState('');
  const [claimPassword, setClaimPassword] = useState('');
  const [claimConfirm, setClaimConfirm] = useState('');
  const [passcodeInput, setPasscodeInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // Photo Manager state
  const [photoTab, setPhotoTab] = useState<PhotoTab>('books');
  const [heroUrlInput, setHeroUrlInput] = useState('');
  const [heroBusy, setHeroBusy] = useState(false);
  const [coverModalTarget, setCoverModalTarget] = useState<CoverModalTarget | null>(null);

  // Book YouTube Links & Chapters state
  const [editingWorkYtId, setEditingWorkYtId] = useState<number | null>(null);
  const [workYtInput, setWorkYtInput] = useState('');
  const [expandedWorkChaptersId, setExpandedWorkChaptersId] = useState<number | null>(null);
  const [chapterLinksDraft, setChapterLinksDraft] = useState<Record<number, string>>({});
  const [ytBusy, setYtBusy] = useState(false);

  // Create Work state
  const [workTitleEn, setWorkTitleEn] = useState('');
  const [workTitleAr, setWorkTitleAr] = useState('');
  const [workSlug, setWorkSlug] = useState('');
  const [workAuthor, setWorkAuthor] = useState('');
  const [workCategory, setWorkCategory] = useState("Qur'an");
  const [workRights, setWorkRights] = useState('Original educational presentation by Islam Script');
  const [workCoverImage, setWorkCoverImage] = useState(DEFAULT_BOOK_COVER);
  const [workCoverUploading, setWorkCoverUploading] = useState(false);
  const [workYoutubeLink, setWorkYoutubeLink] = useState('');
  const [workDesc, setWorkDesc] = useState('');

  // Add Chapter state
  const [chapterWorkId, setChapterWorkId] = useState<number>(0);
  const [chapterNum, setChapterNum] = useState<number>(1);
  const [chapterTitleEn, setChapterTitleEn] = useState('');
  const [chapterTitleAr, setChapterTitleAr] = useState('');
  const [chapterMd, setChapterMd] = useState('');
  const [chapterAr, setChapterAr] = useState('');
  const [chapterYtId, setChapterYtId] = useState('');

  // Import YouTube Playlist state
  const [playlistInput, setPlaylistInput] = useState('');
  const [importCategory, setImportCategory] = useState("Scholars' Works");
  const [importAuthor, setImportAuthor] = useState('');

  const loadOverview = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/admin/overview');
      if (res.ok) {
        const json = (await res.json()) as AdminOverview;
        setData(json);
        setHeroUrlInput(json.channelStats?.bannerUrl || '');
        const drafts: Record<number, string> = {};
        for (const ch of json.chapters || []) {
          drafts[ch.id] = isRealYouTubeId(ch.youtubeVideoId)
            ? `https://www.youtube.com/watch?v=${ch.youtubeVideoId}`
            : '';
        }
        setChapterLinksDraft(drafts);
        if (json.works[0] && !chapterWorkId) {
          setChapterWorkId(json.works[0].id);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authLoading) return;
    if (user?.role === 'admin') {
      void loadOverview();
    } else {
      fetch('/api/admin/bootstrap-status')
        .then((r) => (r.ok ? r.json() : null))
        .then((b: { canClaim: boolean; requiresPasscode: boolean } | null) => setBootstrap(b))
        .finally(() => setLoading(false));
    }
  }, [authLoading, user?.role]);

  const clearFeedback = () => {
    setStatusMsg(null);
    setErrorMsg(null);
  };

  const handlePasscodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      const res = await apiFetch('/api/admin/passcode-login', {
        method: 'POST',
        body: JSON.stringify({ passcode: passcodeInput }),
      });
      const json = (await res.json()) as { user?: User; error?: string };
      if (res.ok && json.user) {
        setUserDirect(json.user);
      } else {
        setAuthError(json.error || 'Invalid passcode.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleClaimWithCurrent = async () => {
    setAuthError('');
    setAuthBusy(true);
    try {
      const res = await apiFetch('/api/admin/claim', {
        method: 'POST',
        body: JSON.stringify({ useCurrentAccount: true }),
      });
      const json = (await res.json()) as { user?: User; error?: string };
      if (res.ok && json.user) {
        setUserDirect(json.user);
      } else {
        setAuthError(json.error || 'Unable to claim admin access.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleClaimForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      const res = await apiFetch('/api/admin/claim', {
        method: 'POST',
        body: JSON.stringify({
          name: claimName,
          email: claimEmail,
          password: claimPassword,
          confirmPassword: claimConfirm,
        }),
      });
      const json = (await res.json()) as { user?: User; error?: string };
      if (res.ok && json.user) {
        setUserDirect(json.user);
      } else {
        setAuthError(json.error || 'Unable to complete admin setup.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-20 text-center text-sm text-[#78716C]">
        Loading Admin Studio…
      </div>
    );
  }

  if (!user || user.role !== 'admin') {
    return (
      <div className="max-w-md mx-auto px-4 py-14">
        <div className="bg-white border border-[#E6E1D6] rounded-xl p-6 sm:p-8 space-y-5">
          {bootstrap?.requiresPasscode ? (
            <>
              <div className="space-y-1 text-center">
                <h1 className="font-display text-2xl font-bold text-[#1C1917]">
                  Admin Studio Sign In
                </h1>
                <p className="text-xs text-[#78716C]">
                  Enter your configured admin passcode or log in with the admin Google account.
                </p>
              </div>
              <form onSubmit={handlePasscodeSubmit} className="space-y-4">
                <input
                  type="password"
                  required
                  value={passcodeInput}
                  onChange={(e) => setPasscodeInput(e.target.value)}
                  placeholder="Admin Passcode"
                  className="w-full px-3.5 py-2.5 rounded-md bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917]"
                />
                {authError && <p className="text-xs text-[#991B1B]">{authError}</p>}
                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full py-2.5 rounded-md bg-[#14532D] text-white text-sm font-medium hover:bg-[#166534]"
                >
                  {authBusy ? 'Verifying…' : 'Enter Admin Studio'}
                </button>
              </form>
            </>
          ) : bootstrap?.canClaim ? (
            <>
              <div className="space-y-1 text-center">
                <h1 className="font-display text-2xl font-bold text-[#1C1917]">
                  First-Run Admin Setup
                </h1>
                <p className="text-xs text-[#57534E]">
                  No administrator has claimed this studio yet. Set up your admin credentials below (one-time setup).
                </p>
              </div>

              {user && user.emailVerified && (
                <div className="p-4 rounded-lg bg-[#FAF9F6] border border-[#E6E1D6] space-y-3 text-center">
                  <p className="text-xs text-[#44403C]">
                    Signed in as <strong className="text-[#1C1917]">{user.email}</strong>
                  </p>
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={handleClaimWithCurrent}
                    className="w-full py-2.5 rounded-md bg-[#14532D] text-white text-xs font-medium hover:bg-[#166534]"
                  >
                    Claim Admin Studio with This Account
                  </button>
                </div>
              )}

              <form onSubmit={handleClaimForm} className="space-y-3">
                <input
                  type="text"
                  required
                  minLength={2}
                  value={claimName}
                  onChange={(e) => setClaimName(e.target.value)}
                  placeholder="Admin Name"
                  className="w-full px-3.5 py-2.5 rounded-md bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917]"
                />
                <input
                  type="email"
                  required
                  value={claimEmail}
                  onChange={(e) => setClaimEmail(e.target.value)}
                  placeholder="Admin Email (e.g., your email)"
                  className="w-full px-3.5 py-2.5 rounded-md bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917]"
                />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={claimPassword}
                  onChange={(e) => setClaimPassword(e.target.value)}
                  placeholder="Choose Password (min 8 chars, letter + number)"
                  className="w-full px-3.5 py-2.5 rounded-md bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917]"
                />
                <input
                  type="password"
                  required
                  value={claimConfirm}
                  onChange={(e) => setClaimConfirm(e.target.value)}
                  placeholder="Confirm Password"
                  className="w-full px-3.5 py-2.5 rounded-md bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917]"
                />
                {authError && <p className="text-xs text-[#991B1B]">{authError}</p>}
                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full py-2.5 rounded-md bg-[#14532D] text-white text-sm font-medium hover:bg-[#166534]"
                >
                  {authBusy ? 'Claiming Admin…' : 'Create Admin Account & Enter'}
                </button>
              </form>
            </>
          ) : (
            <div className="text-center space-y-4">
              <h1 className="font-display text-2xl font-bold text-[#1C1917]">
                Admin Access Required
              </h1>
              <p className="text-sm text-[#57534E]">
                Please log in with your administrator email/password or Google account to access Admin Studio.
              </p>
              <Link
                to="/login"
                className="inline-block px-6 py-2.5 rounded-md bg-[#14532D] text-white text-sm font-medium"
              >
                Go to Log In
              </Link>
            </div>
          )}
        </div>
      </div>
    );
  }

  const handleSyncYoutube = async () => {
    clearFeedback();
    setStatusMsg('Syncing with YouTube Data API v3…');
    const res = await apiFetch('/api/admin/sync-youtube', { method: 'POST' });
    const json = (await res.json()) as { synced?: boolean; reason?: string; videosSynced?: number };
    setStatusMsg(
      json.synced
        ? `Synced channel stats and ${json.videosSynced ?? 0} videos from YouTube.`
        : json.reason || 'Sync skipped.',
    );
    await loadOverview();
  };

  const handleHeroUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    clearFeedback();
    setHeroBusy(true);
    try {
      const uploadedUrl = await uploadPhotoFile(file);
      setHeroUrlInput(uploadedUrl);
      const res = await apiFetch('/api/admin/site-photos', {
        method: 'PUT',
        body: JSON.stringify({ heroImage: uploadedUrl }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(json.error || 'Could not update homepage hero photo.');
      } else {
        setStatusMsg('Homepage hero photo uploaded and saved.');
        await loadOverview();
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Photo upload failed.');
    } finally {
      setHeroBusy(false);
    }
  };

  const handleSaveHeroUrl = async (customUrl?: string) => {
    clearFeedback();
    setHeroBusy(true);
    const targetUrl = customUrl !== undefined ? customUrl : heroUrlInput;
    try {
      const res = await apiFetch('/api/admin/site-photos', {
        method: 'PUT',
        body: JSON.stringify({ heroImage: targetUrl }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(json.error || 'Could not update homepage hero photo.');
      } else {
        setHeroUrlInput(targetUrl);
        setStatusMsg(
          targetUrl.trim() === ''
            ? 'Homepage hero photo reset to default.'
            : 'Homepage hero photo updated.',
        );
        await loadOverview();
      }
    } finally {
      setHeroBusy(false);
    }
  };

  const openCoverModal = (target: CoverModalTarget) => {
    clearFeedback();
    setCoverModalTarget(target);
  };

  const handleSaveWorkYoutubeLink = async (work: Work, clear = false) => {
    clearFeedback();
    setYtBusy(true);
    try {
      const linkValue = clear ? '' : workYtInput.trim();
      const res = await apiFetch(`/api/admin/works/${work.id}`, {
        method: 'PUT',
        body: JSON.stringify({ youtubeLink: linkValue }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(json.error || 'Could not update YouTube link.');
      } else {
        setStatusMsg(
          clear
            ? `Removed YouTube link from "${work.titleEn}".`
            : `Saved on-site YouTube player link for "${work.titleEn}".`,
        );
        setEditingWorkYtId(null);
        await loadOverview();
      }
    } finally {
      setYtBusy(false);
    }
  };

  const handleSaveChapterYoutubeLink = async (ch: ChapterSummary, clear = false) => {
    clearFeedback();
    setYtBusy(true);
    try {
      const linkValue = clear ? '' : (chapterLinksDraft[ch.id] || '').trim();
      const res = await apiFetch(`/api/admin/chapters/${ch.id}`, {
        method: 'PUT',
        body: JSON.stringify({ youtubeLink: linkValue }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(json.error || 'Could not update chapter YouTube link.');
      } else {
        setStatusMsg(
          clear
            ? `Cleared YouTube link for Ch. ${ch.number}: "${ch.titleEn}".`
            : `Saved YouTube video for Ch. ${ch.number}: "${ch.titleEn}" (plays on site).`,
        );
        await loadOverview();
      }
    } finally {
      setYtBusy(false);
    }
  };

  const handleNewWorkCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    clearFeedback();
    setWorkCoverUploading(true);
    try {
      const url = await uploadPhotoFile(file);
      setWorkCoverImage(url);
      setStatusMsg('New book cover image uploaded.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not upload cover image.');
    } finally {
      setWorkCoverUploading(false);
    }
  };

  const handleCreateWork = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    const res = await apiFetch('/api/admin/works', {
      method: 'POST',
      body: JSON.stringify({
        slug:
          workSlug.trim() ||
          workTitleEn
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, ''),
        titleEn: workTitleEn,
        titleAr: workTitleAr || undefined,
        author: workAuthor || undefined,
        category: workCategory,
        coverImage: workCoverImage.trim() || DEFAULT_BOOK_COVER,
        youtubeLink: workYoutubeLink.trim() || undefined,
        description: workDesc || undefined,
        rightsNote: workRights,
      }),
    });
    const json = (await res.json()) as { error?: string };
    if (res.ok) {
      setStatusMsg(`Created work "${workTitleEn}".`);
      setWorkTitleEn('');
      setWorkTitleAr('');
      setWorkSlug('');
      setWorkAuthor('');
      setWorkCoverImage(DEFAULT_BOOK_COVER);
      setWorkYoutubeLink('');
      setWorkDesc('');
      await loadOverview();
    } else {
      setErrorMsg(json.error || 'Could not create work.');
    }
  };

  const handleAddChapter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chapterWorkId) return;
    clearFeedback();
    const res = await apiFetch(`/api/admin/works/${chapterWorkId}/chapters`, {
      method: 'POST',
      body: JSON.stringify({
        number: Number(chapterNum),
        titleEn: chapterTitleEn,
        titleAr: chapterTitleAr || undefined,
        contentMarkdown: chapterMd || undefined,
        contentArabic: chapterAr || undefined,
        youtubeVideoId: chapterYtId.trim() || undefined,
      }),
    });
    const json = (await res.json()) as { error?: string };
    if (res.ok) {
      setStatusMsg(`Added chapter ${chapterNum}: "${chapterTitleEn}".`);
      setChapterNum((n) => n + 1);
      setChapterTitleEn('');
      setChapterTitleAr('');
      setChapterMd('');
      setChapterAr('');
      setChapterYtId('');
      await loadOverview();
    } else {
      setErrorMsg(json.error || 'Could not add chapter.');
    }
  };

  const handleImportPlaylist = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    setStatusMsg('Importing playlist…');
    const res = await apiFetch('/api/admin/import-playlist', {
      method: 'POST',
      body: JSON.stringify({
        playlistInput: playlistInput,
        category: importCategory,
        author: importAuthor || undefined,
      }),
    });
    const json = (await res.json()) as { imported?: boolean; reason?: string; error?: string; work?: Work };
    if (res.ok && json.imported) {
      setStatusMsg(`Imported "${json.work?.titleEn}" as a Library Work.`);
      setPlaylistInput('');
      await loadOverview();
    } else {
      setErrorMsg(json.reason || json.error || 'Playlist import skipped.');
    }
  };

  const toggleSectionVisibility = async (sec: SectionItem) => {
    await apiFetch(`/api/admin/sections/${sec.id}`, {
      method: 'PUT',
      body: JSON.stringify({ isVisibleOnHome: !sec.isVisibleOnHome }),
    });
    await loadOverview();
  };

  const toggleWorkFeatured = async (work: Work) => {
    await apiFetch(`/api/admin/works/${work.id}`, {
      method: 'PUT',
      body: JSON.stringify({ isFeatured: !work.isFeatured }),
    });
    await loadOverview();
  };

  const deleteWork = async (id: number) => {
    await apiFetch(`/api/admin/works/${id}`, { method: 'DELETE' });
    await loadOverview();
  };

  const markMessageRead = async (id: number) => {
    await apiFetch(`/api/admin/messages/${id}`, { method: 'PATCH' });
    await loadOverview();
  };

  const currentHeroPreview = heroUrlInput.trim() || data?.channelStats?.bannerUrl || DEFAULT_HERO_IMAGE;

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E6E1D6] pb-5">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#1C1917]">
            Islam Script Admin Studio
          </h1>
          <p className="text-xs text-[#78716C] mt-1">
            Manage book &amp; site photos, YouTube links that play on the website, chapters, shelves, and inbox messages.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSyncYoutube}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#14532D] text-white text-xs font-medium hover:bg-[#166534]"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Sync YouTube Data API</span>
        </button>
      </div>

      {statusMsg && (
        <div className="p-3.5 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-sm text-[#065F46]">
          {statusMsg}
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B]">
          {errorMsg}
        </div>
      )}

      {/* BOOK YOUTUBE LINKS & ON-SITE VIDEO PLAYER SETTINGS */}
      <section className="bg-white border border-[#E6E1D6] rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#1C1917] flex items-center gap-2">
              <Video className="w-5 h-5 text-[#14532D]" />
              <span>Books &amp; Embedded YouTube Links</span>
            </h2>
            <p className="text-xs text-[#78716C] mt-1">
              Change book covers individually or across all books, and attach YouTube video or playlist URLs that play directly on Islam Script.
            </p>
          </div>
          {data && data.works.length > 0 && (
            <button
              type="button"
              onClick={() =>
                openCoverModal({
                  mode: 'bulk_works',
                  title: `All Books (${data.works.length})`,
                  currentUrl: data.works[0]?.coverImage || DEFAULT_BOOK_COVER,
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#FAF9F6] border border-[#14532D]/30 text-xs font-medium text-[#14532D] hover:border-[#14532D]"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Apply Cover to All Books</span>
            </button>
          )}
        </div>

        <div className="divide-y divide-[#E6E1D6] border border-[#E6E1D6] rounded-lg overflow-hidden">
          {data?.works.map((w) => {
            const bookYt = getWorkYouTubeEmbed(w.youtubePlaylistId);
            const workChapters = (data.chapters || []).filter((c) => c.workId === w.id);
            const chaptersWithYt = workChapters.filter((c) => isRealYouTubeId(c.youtubeVideoId)).length;
            const isEditingYt = editingWorkYtId === w.id;
            const isChaptersOpen = expandedWorkChaptersId === w.id;

            return (
              <div key={w.id} className="p-4 bg-white space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-12 shrink-0 rounded overflow-hidden border border-[#E6E1D6] bg-[#FAF9F6]">
                      <MediaImage
                        src={w.coverImage}
                        alt={w.titleEn}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <Link
                        to={`/library/${w.slug}`}
                        className="text-sm font-semibold text-[#1C1917] hover:text-[#14532D] truncate block"
                      >
                        {w.titleEn}
                      </Link>
                      <div className="text-xs text-[#78716C] flex flex-wrap items-center gap-1.5">
                        <span>{w.category}</span>
                        <span>·</span>
                        <span className={bookYt || chaptersWithYt > 0 ? 'text-[#14532D] font-medium' : ''}>
                          {bookYt
                            ? bookYt.kind === 'playlist'
                              ? 'Book YouTube playlist linked'
                              : 'Book YouTube video linked'
                            : chaptersWithYt > 0
                              ? `${chaptersWithYt} chapter video${chaptersWithYt === 1 ? '' : 's'} linked`
                              : 'No YouTube link yet'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        openCoverModal({
                          mode: 'single_work',
                          id: w.id,
                          title: w.titleEn,
                          currentUrl: w.coverImage || DEFAULT_BOOK_COVER,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white border border-[#E6E1D6] text-xs font-medium text-[#14532D] hover:border-[#14532D]"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>Change Cover</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        clearFeedback();
                        if (isEditingYt) {
                          setEditingWorkYtId(null);
                        } else {
                          setEditingWorkYtId(w.id);
                          setWorkYtInput(formatYouTubeInputValue(w.youtubePlaylistId));
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#14532D] text-white text-xs font-medium hover:bg-[#166534]"
                    >
                      <Video className="w-3.5 h-3.5" />
                      <span>{bookYt ? 'Edit YouTube Link' : 'Add YouTube Link'}</span>
                    </button>

                    {workChapters.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedWorkChaptersId(isChaptersOpen ? null : w.id)
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-[#FAF9F6] border border-[#E6E1D6] text-xs font-medium text-[#44403C] hover:border-[#B8B0A0]"
                      >
                        <span>Chapters ({workChapters.length})</span>
                        {isChaptersOpen ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => toggleWorkFeatured(w)}
                      className={`px-2.5 py-1.5 rounded-md text-xs ${
                        w.isFeatured
                          ? 'bg-[#14532D]/10 text-[#14532D] border border-[#14532D]/30 font-medium'
                          : 'bg-[#FAF9F6] text-[#78716C] border border-[#E6E1D6]'
                      }`}
                    >
                      {w.isFeatured ? 'Featured' : 'Feature'}
                    </button>

                    <button
                      type="button"
                      onClick={() => deleteWork(w.id)}
                      aria-label={`Delete ${w.titleEn}`}
                      className="p-1.5 text-red-600 hover:text-red-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {isEditingYt && (
                  <div className="p-3.5 rounded-lg bg-[#FAF9F6] border border-[#E6E1D6] space-y-2.5">
                    <label className="block text-xs font-medium text-[#1C1917]">
                      YouTube Video or Playlist Link (plays directly inside Islam Script)
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={workYtInput}
                        onChange={(e) => setWorkYtInput(e.target.value)}
                        placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/... or playlist URL"
                        className="flex-1 px-3 py-2 rounded-md bg-white border border-[#E6E1D6] text-sm text-[#1C1917]"
                      />
                      <button
                        type="button"
                        disabled={ytBusy}
                        onClick={() => handleSaveWorkYoutubeLink(w, false)}
                        className="px-4 py-2 rounded-md bg-[#14532D] text-white text-xs font-medium hover:bg-[#166534] whitespace-nowrap"
                      >
                        Save Link
                      </button>
                      {bookYt && (
                        <button
                          type="button"
                          disabled={ytBusy}
                          onClick={() => handleSaveWorkYoutubeLink(w, true)}
                          className="px-3 py-2 rounded-md bg-white border border-[#E6E1D6] text-xs text-[#991B1B] hover:border-[#FECACA] whitespace-nowrap"
                        >
                          Remove
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setEditingWorkYtId(null)}
                        className="px-3 py-2 rounded-md bg-white border border-[#E6E1D6] text-xs text-[#57534E]"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {isChaptersOpen && workChapters.length > 0 && (
                  <div className="p-3.5 rounded-lg bg-[#FAF9F6] border border-[#E6E1D6] space-y-2.5">
                    <div className="text-xs font-semibold text-[#1C1917]">
                      Chapter Video Links for {w.titleEn}
                    </div>
                    <div className="space-y-2">
                      {workChapters.map((ch) => (
                        <div
                          key={ch.id}
                          className="flex flex-col sm:flex-row sm:items-center gap-2 bg-white p-2.5 rounded border border-[#E6E1D6]"
                        >
                          <div className="sm:w-56 text-xs font-medium text-[#1C1917] truncate shrink-0">
                            {ch.number}. {ch.titleEn}
                          </div>
                          <input
                            type="text"
                            value={chapterLinksDraft[ch.id] ?? ''}
                            onChange={(e) =>
                              setChapterLinksDraft((prev) => ({ ...prev, [ch.id]: e.target.value }))
                            }
                            placeholder="Paste YouTube video link (youtube.com/watch?v=... or youtu.be/...)"
                            className="flex-1 px-2.5 py-1.5 rounded bg-[#FAF9F6] border border-[#E6E1D6] text-xs text-[#1C1917]"
                          />
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={ytBusy}
                              onClick={() => handleSaveChapterYoutubeLink(ch, false)}
                              className="px-3 py-1.5 rounded bg-[#14532D] text-white text-xs font-medium hover:bg-[#166534]"
                            >
                              Save
                            </button>
                            {isRealYouTubeId(ch.youtubeVideoId) && (
                              <button
                                type="button"
                                disabled={ytBusy}
                                onClick={() => handleSaveChapterYoutubeLink(ch, true)}
                                className="px-2.5 py-1.5 rounded border border-[#E6E1D6] text-xs text-[#991B1B]"
                              >
                                Clear
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* SITE & BOOK PHOTOS MANAGER */}
      <section className="bg-white border border-[#E6E1D6] rounded-xl p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#1C1917] flex items-center gap-2">
              <ImageIcon className="w-5 h-5 text-[#14532D]" />
              <span>Site &amp; Book Photos</span>
            </h2>
            <p className="text-xs text-[#78716C] mt-1">
              Upload an image from your device (JPG, PNG, WebP, GIF up to 5 MB), paste an image URL, or pick a built-in cover.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                { key: 'books', label: `Books (${data?.works.length ?? 0})` },
                { key: 'hero', label: 'Homepage Hero' },
                { key: 'playlists', label: `Playlists & Podcasts (${data?.playlists.length ?? 0})` },
                { key: 'videos', label: `Videos & Shorts (${data?.videos.length ?? 0})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setPhotoTab(tab.key)}
                className={`px-3.5 py-2 rounded-md text-xs font-medium transition-colors ${
                  photoTab === tab.key
                    ? 'bg-[#14532D] text-white'
                    : 'bg-[#FAF9F6] border border-[#E6E1D6] text-[#44403C] hover:border-[#B8B0A0]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* BOOKS TAB */}
        {photoTab === 'books' && (
          <div className="space-y-4">
            {data && data.works.length > 0 && (
              <div className="p-4 rounded-lg bg-[#FAF9F6] border border-[#E6E1D6] flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-[#44403C]">
                  Update one book cover below or apply one cover image across{' '}
                  <strong className="text-[#1C1917]">all {data.works.length} books</strong> in the library at once.
                </div>
                <button
                  type="button"
                  onClick={() =>
                    openCoverModal({
                      mode: 'bulk_works',
                      title: `All Books (${data.works.length})`,
                      currentUrl: data.works[0]?.coverImage || DEFAULT_BOOK_COVER,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#14532D] text-white text-xs font-medium hover:bg-[#166534]"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Apply Cover to All Books</span>
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {data?.works.map((w) => (
                <div
                  key={w.id}
                  className="flex items-center gap-3.5 p-3 rounded-lg border border-[#E6E1D6] bg-[#FAF9F6]"
                >
                  <div className="w-16 h-20 shrink-0 rounded overflow-hidden border border-[#E6E1D6] bg-white">
                    <MediaImage
                      src={w.coverImage}
                      alt={w.titleEn}
                      fallbackTitle={w.titleEn}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="text-sm font-medium text-[#1C1917] line-clamp-1">
                      {w.titleEn}
                    </div>
                    <div className="text-xs text-[#78716C] truncate">{w.category}</div>
                    <button
                      type="button"
                      onClick={() =>
                        openCoverModal({
                          mode: 'single_work',
                          id: w.id,
                          title: w.titleEn,
                          currentUrl: w.coverImage || DEFAULT_BOOK_COVER,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-white border border-[#E6E1D6] text-xs font-medium text-[#14532D] hover:border-[#14532D]"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>Change Cover</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* HOMEPAGE HERO TAB */}
        {photoTab === 'hero' && (
          <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] gap-6 items-start p-4 rounded-lg border border-[#E6E1D6] bg-[#FAF9F6]">
            <div className="aspect-[16/10] w-full rounded-md overflow-hidden border border-[#E6E1D6] bg-white">
              <MediaImage
                src={currentHeroPreview}
                alt="Homepage Hero Preview"
                fallbackTitle="Homepage Hero"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="space-y-3">
              <h3 className="font-display text-base font-semibold text-[#1C1917]">
                Homepage Hero Banner Photo
              </h3>
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-white border border-[#E6E1D6] text-xs font-medium text-[#1C1917] hover:border-[#14532D] cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-[#14532D]" />
                  <span>{heroBusy ? 'Uploading…' : 'Upload New Hero Photo'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleHeroUpload}
                    disabled={heroBusy}
                    className="sr-only"
                  />
                </label>
                <button
                  type="button"
                  disabled={heroBusy}
                  onClick={() => handleSaveHeroUrl('')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-white border border-[#E6E1D6] text-xs text-[#44403C] hover:border-[#B8B0A0]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset to Default</span>
                </button>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={heroUrlInput}
                  onChange={(e) => setHeroUrlInput(e.target.value)}
                  placeholder="Or paste image URL (https://... or /uploads/...)"
                  className="flex-1 px-3.5 py-2 rounded-md bg-white border border-[#E6E1D6] text-sm text-[#1C1917]"
                />
                <button
                  type="button"
                  disabled={heroBusy}
                  onClick={() => handleSaveHeroUrl()}
                  className="px-4 py-2 rounded-md bg-[#14532D] text-white text-xs font-medium hover:bg-[#166534] whitespace-nowrap"
                >
                  Save Hero Photo
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-[#78716C]">Presets:</span>
                {CURATED_PHOTOS.map((preset) => (
                  <button
                    key={preset.url}
                    type="button"
                    onClick={() => setHeroUrlInput(preset.url)}
                    className="px-2.5 py-1 rounded text-xs bg-white text-[#44403C] border border-[#E6E1D6] hover:border-[#B8B0A0]"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* PLAYLISTS & PODCASTS TAB */}
        {photoTab === 'playlists' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {data?.playlists.map((p) => (
              <div
                key={p.id}
                className="flex items-center gap-3.5 p-3 rounded-lg border border-[#E6E1D6] bg-[#FAF9F6]"
              >
                <div className="w-20 h-14 shrink-0 rounded overflow-hidden border border-[#E6E1D6] bg-white">
                  <MediaImage
                    src={p.coverImage}
                    alt={p.titleEn}
                    fallbackTitle={p.titleEn}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="text-sm font-medium text-[#1C1917] line-clamp-1">
                    {p.titleEn}
                  </div>
                  <div className="text-xs text-[#78716C] truncate">
                    {p.isPodcast ? 'Podcast' : p.isCourse ? 'Course' : 'Playlist'} · {p.category}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      openCoverModal({
                        mode: 'playlist',
                        id: p.id,
                        title: p.titleEn,
                        currentUrl: p.coverImage || DEFAULT_BOOK_COVER,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-white border border-[#E6E1D6] text-xs font-medium text-[#14532D] hover:border-[#14532D]"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>Change Photo</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* VIDEOS & SHORTS TAB */}
        {photoTab === 'videos' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {data?.videos.map((v) => (
              <div
                key={v.id}
                className="flex items-center gap-3.5 p-3 rounded-lg border border-[#E6E1D6] bg-[#FAF9F6]"
              >
                <div className="w-20 h-14 shrink-0 rounded overflow-hidden border border-[#E6E1D6] bg-white">
                  <MediaImage
                    src={v.thumbnail}
                    alt={v.title}
                    fallbackTitle={v.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="text-sm font-medium text-[#1C1917] line-clamp-1">
                    {v.title}
                  </div>
                  <div className="text-xs text-[#78716C] truncate uppercase">
                    {v.type} · {v.category}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      openCoverModal({
                        mode: 'video',
                        id: v.id,
                        title: v.title,
                        currentUrl: v.thumbnail || DEFAULT_BOOK_COVER,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-white border border-[#E6E1D6] text-xs font-medium text-[#14532D] hover:border-[#14532D]"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>Change Thumbnail</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Forms Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Create Work */}
        <form
          onSubmit={handleCreateWork}
          className="bg-white border border-[#E6E1D6] rounded-xl p-6 space-y-4"
        >
          <h2 className="font-display text-xl font-semibold text-[#1C1917] flex items-center gap-2">
            <Plus className="w-4 h-4 text-[#14532D]" />
            <span>Add New Book / Work</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              placeholder="English Title"
              value={workTitleEn}
              onChange={(e) => setWorkTitleEn(e.target.value)}
              className="px-3 py-2 rounded bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917]"
            />
            <input
              type="text"
              dir="rtl"
              placeholder="العنوان بالعربية"
              value={workTitleAr}
              onChange={(e) => setWorkTitleAr(e.target.value)}
              className="px-3 py-2 rounded bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917] font-arabic"
            />
            <input
              type="text"
              placeholder="URL slug (optional)"
              value={workSlug}
              onChange={(e) => setWorkSlug(e.target.value)}
              className="px-3 py-2 rounded bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917]"
            />
            <input
              type="text"
              placeholder="Author (leave blank if unknown)"
              value={workAuthor}
              onChange={(e) => setWorkAuthor(e.target.value)}
              className="px-3 py-2 rounded bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917]"
            />
            <select
              value={workCategory}
              onChange={(e) => setWorkCategory(e.target.value)}
              className="px-3 py-2 rounded bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917]"
            >
              {[
                "Qur'an",
                'Tafsir',
                'Hadith',
                'History',
                'Theology',
                'Spirituality & Sufism',
                'Philosophy',
                "Scholars' Works",
                'Science & Cosmos',
              ].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              placeholder="Rights Note"
              value={workRights}
              onChange={(e) => setWorkRights(e.target.value)}
              className="px-3 py-2 rounded bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917]"
            />
          </div>

          <input
            type="text"
            placeholder="YouTube Video or Playlist Link (optional — plays directly on site)"
            value={workYoutubeLink}
            onChange={(e) => setWorkYoutubeLink(e.target.value)}
            className="w-full px-3 py-2 rounded bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917]"
          />

          {/* Book Cover Picker in Create Work */}
          <div className="p-3 rounded-lg bg-[#FAF9F6] border border-[#E6E1D6] space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#44403C]">Book Cover Image</span>
              <label className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-white border border-[#E6E1D6] text-xs font-medium text-[#14532D] hover:border-[#14532D] cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{workCoverUploading ? 'Uploading…' : 'Upload Cover'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleNewWorkCoverUpload}
                  disabled={workCoverUploading}
                  className="sr-only"
                />
              </label>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-10 h-14 shrink-0 rounded overflow-hidden border border-[#E6E1D6] bg-white">
                <MediaImage
                  src={workCoverImage}
                  alt="Cover preview"
                  className="w-full h-full object-cover"
                />
              </div>
              <input
                type="text"
                placeholder="Cover URL or upload above"
                value={workCoverImage}
                onChange={(e) => setWorkCoverImage(e.target.value)}
                className="flex-1 px-3 py-2 rounded bg-white border border-[#E6E1D6] text-xs text-[#1C1917]"
              />
            </div>
          </div>

          <textarea
            rows={2}
            placeholder="Description"
            value={workDesc}
            onChange={(e) => setWorkDesc(e.target.value)}
            className="w-full px-3 py-2 rounded bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917]"
          />
          <button
            type="submit"
            className="px-5 py-2 rounded-md bg-[#14532D] text-white text-xs font-medium hover:bg-[#166534]"
          >
            Create Work
          </button>
        </form>

        {/* Import YouTube Playlist as Work */}
        <form
          onSubmit={handleImportPlaylist}
          className="bg-white border border-[#E6E1D6] rounded-xl p-6 space-y-4"
        >
          <h2 className="font-display text-xl font-semibold text-[#1C1917] flex items-center gap-2">
            <Download className="w-4 h-4 text-[#14532D]" />
            <span>Import YouTube Playlist as Work</span>
          </h2>
          <p className="text-xs text-[#78716C]">
            Paste a YouTube playlist URL or ID to automatically create a Library Work and chapters from its videos.
          </p>
          <input
            type="text"
            required
            placeholder="YouTube Playlist URL or ID (e.g., PL...)"
            value={playlistInput}
            onChange={(e) => setPlaylistInput(e.target.value)}
            className="w-full px-3 py-2 rounded bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917]"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Category (e.g., Tafsir, Hadith)"
              value={importCategory}
              onChange={(e) => setImportCategory(e.target.value)}
              className="px-3 py-2 rounded bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917]"
            />
            <input
              type="text"
              placeholder="Author (optional)"
              value={importAuthor}
              onChange={(e) => setImportAuthor(e.target.value)}
              className="px-3 py-2 rounded bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917]"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2 rounded-md bg-[#14532D] text-white text-xs font-medium hover:bg-[#166534]"
          >
            Import Playlist
          </button>
        </form>
      </div>

      {/* Add Bilingual Chapter */}
      <form
        onSubmit={handleAddChapter}
        className="bg-white border border-[#E6E1D6] rounded-xl p-6 space-y-4"
      >
        <h2 className="font-display text-xl font-semibold text-[#1C1917]">
          Add Bilingual Chapter (English Markdown + Arabic RTL + YouTube Link)
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <select
            value={chapterWorkId}
            onChange={(e) => setChapterWorkId(Number(e.target.value))}
            className="sm:col-span-2 px-3 py-2 rounded bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917]"
          >
            {data?.works.map((w) => (
              <option key={w.id} value={w.id}>
                {w.titleEn}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={1}
            value={chapterNum}
            onChange={(e) => setChapterNum(Number(e.target.value))}
            placeholder="Chapter #"
            className="px-3 py-2 rounded bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917]"
          />
          <input
            type="text"
            value={chapterYtId}
            onChange={(e) => setChapterYtId(e.target.value)}
            placeholder="YouTube Video Link or ID (optional)"
            className="px-3 py-2 rounded bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="text"
            required
            placeholder="Chapter Title (English)"
            value={chapterTitleEn}
            onChange={(e) => setChapterTitleEn(e.target.value)}
            className="px-3 py-2 rounded bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917]"
          />
          <input
            type="text"
            dir="rtl"
            placeholder="عنوان الفصل بالعربية"
            value={chapterTitleAr}
            onChange={(e) => setChapterTitleAr(e.target.value)}
            className="px-3 py-2 rounded bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917] font-arabic"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <textarea
            rows={5}
            placeholder="English Markdown content..."
            value={chapterMd}
            onChange={(e) => setChapterMd(e.target.value)}
            className="px-3 py-2 rounded bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917]"
          />
          <textarea
            rows={5}
            dir="rtl"
            placeholder="النص العربي (RTL)..."
            value={chapterAr}
            onChange={(e) => setChapterAr(e.target.value)}
            className="px-3 py-2 rounded bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917] font-arabic"
          />
        </div>

        <button
          type="submit"
          className="px-5 py-2 rounded-md bg-[#14532D] text-white text-xs font-medium hover:bg-[#166534]"
        >
          Save Chapter
        </button>
      </form>

      {/* Home Shelves Configuration */}
      <section className="bg-white border border-[#E6E1D6] rounded-xl p-6 space-y-4">
        <h2 className="font-display text-xl font-semibold text-[#1C1917]">
          Home Shelves Configuration
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data?.sections.map((sec) => (
            <div
              key={sec.id}
              className="p-3.5 rounded-lg border border-[#E6E1D6] bg-[#FAF9F6] flex items-center justify-between gap-3"
            >
              <div>
                <div className="text-sm font-medium text-[#1C1917]">
                  {sec.sortOrder}. {sec.titleEn}
                </div>
                <div className="text-xs text-[#78716C]">{sec.kind}</div>
              </div>
              <button
                type="button"
                onClick={() => toggleSectionVisibility(sec)}
                className={`px-3 py-1.5 rounded text-xs font-medium ${
                  sec.isVisibleOnHome
                    ? 'bg-[#14532D] text-white'
                    : 'bg-white border border-[#E6E1D6] text-[#78716C]'
                }`}
              >
                {sec.isVisibleOnHome ? 'Visible on Home' : 'Hidden'}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Contact Messages Inbox */}
      <section className="bg-white border border-[#E6E1D6] rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold text-[#1C1917]">
            Contact Messages ({data?.messages.length ?? 0})
          </h2>
          <span className="text-xs text-[#78716C] tabular-nums">
            Newsletter Subscribers: {data?.newsletterCount ?? 0}
          </span>
        </div>

        {!data || data.messages.length === 0 ? (
          <p className="text-sm text-[#78716C]">No contact inquiries yet.</p>
        ) : (
          <div className="divide-y divide-[#E6E1D6]">
            {data.messages.map((m) => (
              <div key={m.id} className="py-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm font-semibold text-[#1C1917]">
                    {m.name} <span className="text-xs font-normal text-[#78716C]">({m.email})</span>
                  </div>
                  {!m.isRead && (
                    <button
                      type="button"
                      onClick={() => markMessageRead(m.id)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#14532D] text-xs text-white"
                    >
                      <MailOpen className="w-3.5 h-3.5" />
                      <span>Mark Read</span>
                    </button>
                  )}
                </div>
                {m.subject && <div className="text-xs text-[#57534E]">Subject: {m.subject}</div>}
                <p className="text-sm text-[#44403C] whitespace-pre-line">{m.message}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      <CoverEditorModal
        target={coverModalTarget}
        onClose={() => setCoverModalTarget(null)}
        onSaved={(_newUrl, message) => {
          setStatusMsg(message);
          void loadOverview();
        }}
      />
    </div>
  );
}
