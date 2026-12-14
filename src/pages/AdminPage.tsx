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
import { useBranding } from '../context/BrandingContext.tsx';
import { apiFetch } from '../lib/firebase.ts';
import { Link } from '../lib/router.tsx';
import { formatYouTubeInputValue, getWorkYouTubeEmbed, isRealYouTubeId } from '../lib/format.ts';
import { IslamScriptEmblem } from '../components/GeometricDivider.tsx';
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

type PhotoTab = 'books' | 'hero' | 'logo' | 'playlists' | 'videos';

export function AdminPage() {
  const { user, loading: authLoading, setUserDirect } = useAuth();
  const { setLogoUrl } = useBranding();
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
  const [logoUrlInput, setLogoUrlInput] = useState('');
  const [logoBusy, setLogoBusy] = useState(false);
  const [coverModalTarget, setCoverModalTarget] = useState<CoverModalTarget | null>(null);

  // Book & Video YouTube Links & Chapters state
  const [editingWorkYtId, setEditingWorkYtId] = useState<number | null>(null);
  const [workYtInput, setWorkYtInput] = useState('');
  const [expandedWorkChaptersId, setExpandedWorkChaptersId] = useState<number | null>(null);
  const [chapterLinksDraft, setChapterLinksDraft] = useState<Record<number, string>>({});
  const [playlistLinksDraft, setPlaylistLinksDraft] = useState<Record<number, string>>({});
  const [videoLinksDraft, setVideoLinksDraft] = useState<Record<number, string>>({});
  const [ytBusy, setYtBusy] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);

  // Add Video / Short state
  const [newVideoTitle, setNewVideoTitle] = useState('');
  const [newVideoTitleAr, setNewVideoTitleAr] = useState('');
  const [newVideoYtLink, setNewVideoYtLink] = useState('');
  const [newVideoType, setNewVideoType] = useState<'video' | 'short' | 'podcast' | 'course'>('video');
  const [newVideoCategory, setNewVideoCategory] = useState('Battles & History');
  const [newVideoPlaylistId, setNewVideoPlaylistId] = useState<string>('');
  const [newVideoThumbnail, setNewVideoThumbnail] = useState('');
  const [newVideoThumbUploading, setNewVideoThumbUploading] = useState(false);
  const [newVideoDesc, setNewVideoDesc] = useState('');

  // Bulk Video Links state
  const [bulkVideoLines, setBulkVideoLines] = useState('');
  const [bulkVideoType, setBulkVideoType] = useState<'video' | 'short' | 'podcast' | 'course'>('video');
  const [bulkVideoCategory, setBulkVideoCategory] = useState('Battles & History');
  const [bulkVideoPlaylistId, setBulkVideoPlaylistId] = useState<string>('');

  // Create Playlist / Series state
  const [newPlTitleEn, setNewPlTitleEn] = useState('');
  const [newPlTitleAr, setNewPlTitleAr] = useState('');
  const [newPlKind, setNewPlKind] = useState<'playlist' | 'course' | 'podcast'>('playlist');
  const [newPlCategory, setNewPlCategory] = useState("Qur'an");
  const [newPlYtLink, setNewPlYtLink] = useState('');
  const [newPlCoverImage, setNewPlCoverImage] = useState(DEFAULT_BOOK_COVER);
  const [newPlCoverUploading, setNewPlCoverUploading] = useState(false);
  const [newPlDesc, setNewPlDesc] = useState('');
  const [newPlVideoLines, setNewPlVideoLines] = useState('');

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

  const loadOverview = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await apiFetch('/api/admin/overview');
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const json = (await res.json()) as AdminOverview;
        setData(json);
        setHeroUrlInput(json.channelStats?.bannerUrl || '');
        const fetchedLogo = json.channelStats?.avatarUrl || '';
        setLogoUrlInput(fetchedLogo);
        setLogoUrl(fetchedLogo || null);
        const chDrafts: Record<number, string> = {};
        for (const ch of json.chapters || []) {
          chDrafts[ch.id] = isRealYouTubeId(ch.youtubeVideoId)
            ? `https://www.youtube.com/watch?v=${ch.youtubeVideoId}`
            : '';
        }
        setChapterLinksDraft(chDrafts);

        const plDrafts: Record<number, string> = {};
        for (const pl of json.playlists || []) {
          plDrafts[pl.id] = formatYouTubeInputValue(pl.youtubePlaylistId);
        }
        setPlaylistLinksDraft(plDrafts);

        const vidDrafts: Record<number, string> = {};
        for (const v of json.videos || []) {
          vidDrafts[v.id] = isRealYouTubeId(v.youtubeVideoId)
            ? `https://www.youtube.com/watch?v=${v.youtubeVideoId}`
            : '';
        }
        setVideoLinksDraft(vidDrafts);

        if (json.works[0] && !chapterWorkId) {
          setChapterWorkId(json.works[0].id);
        }
      } else {
        const errJson = contentType.includes('application/json')
          ? ((await res.json()) as { error?: string })
          : null;
        setErrorMsg(errJson?.error || 'Could not load admin studio data.');
      }
    } catch {
      setErrorMsg('Unable to connect to admin studio API.');
    } finally {
      if (!silent) setLoading(false);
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
    try {
      const res = await apiFetch('/api/admin/sync-youtube', { method: 'POST' });
      const json = (await res.json()) as { synced?: boolean; reason?: string; videosSynced?: number };
      setStatusMsg(
        json.synced
          ? `Synced channel stats and ${json.videosSynced ?? 0} videos from YouTube.`
          : json.reason || 'Sync skipped.',
      );
      await loadOverview(true);
    } catch {
      setErrorMsg('Could not reach YouTube sync endpoint.');
    }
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
        await loadOverview(true);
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
        await loadOverview(true);
      }
    } catch {
      setErrorMsg('Could not update homepage hero photo.');
    } finally {
      setHeroBusy(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    clearFeedback();
    setLogoBusy(true);
    try {
      const uploadedUrl = await uploadPhotoFile(file);
      setLogoUrlInput(uploadedUrl);
      const res = await apiFetch('/api/admin/site-photos', {
        method: 'PUT',
        body: JSON.stringify({ logoImage: uploadedUrl }),
      });
      const json = (await res.json()) as {
        error?: string;
        channelStats?: { avatarUrl?: string | null };
      };
      if (!res.ok) {
        setErrorMsg(json.error || 'Could not update site logo.');
      } else {
        setLogoUrl(json.channelStats?.avatarUrl ?? uploadedUrl);
        setStatusMsg('Site logo uploaded and saved.');
        await loadOverview(true);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Logo upload failed.');
    } finally {
      setLogoBusy(false);
    }
  };

  const handleSaveLogoUrl = async (customUrl?: string) => {
    clearFeedback();
    const targetUrl = customUrl !== undefined ? customUrl : logoUrlInput.trim();
    if (customUrl === undefined && !targetUrl) {
      setErrorMsg('Please upload a logo image or paste a valid logo URL.');
      return;
    }
    setLogoBusy(true);
    try {
      const res = await apiFetch('/api/admin/site-photos', {
        method: 'PUT',
        body: JSON.stringify({ logoImage: targetUrl }),
      });
      const json = (await res.json()) as {
        error?: string;
        channelStats?: { avatarUrl?: string | null };
      };
      if (!res.ok) {
        setErrorMsg(json.error || 'Could not update site logo.');
      } else {
        const savedLogo = json.channelStats?.avatarUrl ?? (targetUrl || null);
        setLogoUrlInput(savedLogo || '');
        setLogoUrl(savedLogo);
        setStatusMsg(
          targetUrl.trim() === ''
            ? 'Site logo reset to default emblem.'
            : 'Site logo updated.',
        );
        await loadOverview(true);
      }
    } catch {
      setErrorMsg('Could not update site logo.');
    } finally {
      setLogoBusy(false);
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
        await loadOverview(true);
      }
    } catch {
      setErrorMsg('Could not update YouTube link.');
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
        await loadOverview(true);
      }
    } catch {
      setErrorMsg('Could not update chapter YouTube link.');
    } finally {
      setYtBusy(false);
    }
  };

  const handleSaveVideoYoutubeLink = async (v: VideoItem, clear = false) => {
    clearFeedback();
    setYtBusy(true);
    try {
      const linkValue = clear ? '' : (videoLinksDraft[v.id] || '').trim();
      if (!clear && !linkValue) {
        setErrorMsg('Please paste a YouTube video or Shorts URL first.');
        return;
      }
      const res = await apiFetch(`/api/admin/videos/${v.id}`, {
        method: 'PUT',
        body: JSON.stringify({ youtubeLink: linkValue }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(json.error || 'Could not update video YouTube link.');
      } else {
        setStatusMsg(
          clear
            ? `Removed YouTube link from "${v.title}".`
            : `Saved YouTube link for "${v.title}" — now plays on the website.`,
        );
        await loadOverview(true);
      }
    } catch {
      setErrorMsg('Could not update video YouTube link.');
    } finally {
      setYtBusy(false);
    }
  };

  const handleSaveAllVideoLinks = async () => {
    if (!data?.videos.length) return;
    clearFeedback();
    const changed = data.videos.filter((v) => {
      const current = isRealYouTubeId(v.youtubeVideoId)
        ? `https://www.youtube.com/watch?v=${v.youtubeVideoId}`
        : '';
      const draft = (videoLinksDraft[v.id] ?? '').trim();
      return draft !== current;
    });
    if (changed.length === 0) {
      setStatusMsg('No unsaved YouTube link changes in Videos & Shorts.');
      return;
    }

    setYtBusy(true);
    let savedCount = 0;
    const failed: string[] = [];
    try {
      for (const v of changed) {
        const draft = (videoLinksDraft[v.id] ?? '').trim();
        const res = await apiFetch(`/api/admin/videos/${v.id}`, {
          method: 'PUT',
          body: JSON.stringify({ youtubeLink: draft }),
        });
        if (res.ok) {
          savedCount++;
        } else {
          const json = (await res.json().catch(() => null)) as { error?: string } | null;
          failed.push(`${v.title}: ${json?.error || 'Invalid URL'}`);
        }
      }
      await loadOverview(true);
      if (failed.length > 0) {
        setErrorMsg(`Saved ${savedCount} video link(s). Failed: ${failed[0]}`);
      } else {
        setStatusMsg(`Saved YouTube links for ${savedCount} video${savedCount === 1 ? '' : 's'}.`);
      }
    } finally {
      setYtBusy(false);
    }
  };

  const handleSavePlaylistYoutubeLink = async (p: PlaylistItem, clear = false) => {
    clearFeedback();
    setYtBusy(true);
    try {
      const linkValue = clear ? '' : (playlistLinksDraft[p.id] || '').trim();
      if (!clear && !linkValue) {
        setErrorMsg('Please paste a YouTube video or playlist URL first.');
        return;
      }
      const res = await apiFetch(`/api/admin/playlists/${p.id}`, {
        method: 'PUT',
        body: JSON.stringify({ youtubeLink: linkValue }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(json.error || 'Could not update playlist YouTube link.');
      } else {
        setStatusMsg(
          clear
            ? `Removed YouTube link from "${p.titleEn}".`
            : `Saved YouTube link for "${p.titleEn}" — now plays on the website.`,
        );
        await loadOverview(true);
      }
    } catch {
      setErrorMsg('Could not update playlist YouTube link.');
    } finally {
      setYtBusy(false);
    }
  };

  const handleSaveAllPlaylistLinks = async () => {
    if (!data?.playlists.length) return;
    clearFeedback();
    const changed = data.playlists.filter((p) => {
      const current = formatYouTubeInputValue(p.youtubePlaylistId).trim();
      const draft = (playlistLinksDraft[p.id] ?? '').trim();
      return draft !== current;
    });
    if (changed.length === 0) {
      setStatusMsg('No unsaved YouTube link changes in Playlists & Podcasts.');
      return;
    }

    setYtBusy(true);
    let savedCount = 0;
    const failed: string[] = [];
    try {
      for (const p of changed) {
        const draft = (playlistLinksDraft[p.id] ?? '').trim();
        const res = await apiFetch(`/api/admin/playlists/${p.id}`, {
          method: 'PUT',
          body: JSON.stringify({ youtubeLink: draft }),
        });
        if (res.ok) {
          savedCount++;
        } else {
          const json = (await res.json().catch(() => null)) as { error?: string } | null;
          failed.push(`${p.titleEn}: ${json?.error || 'Invalid URL'}`);
        }
      }
      await loadOverview(true);
      if (failed.length > 0) {
        setErrorMsg(`Saved ${savedCount} playlist link(s). Failed: ${failed[0]}`);
      } else {
        setStatusMsg(`Saved YouTube links for ${savedCount} playlist${savedCount === 1 ? '' : 's'}.`);
      }
    } finally {
      setYtBusy(false);
    }
  };

  const handleNewVideoThumbUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    clearFeedback();
    setNewVideoThumbUploading(true);
    try {
      const url = await uploadPhotoFile(file);
      setNewVideoThumbnail(url);
      setStatusMsg('Uploaded thumbnail photo for the new video.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not upload thumbnail image.');
    } finally {
      setNewVideoThumbUploading(false);
    }
  };

  const handleNewPlaylistCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    clearFeedback();
    setNewPlCoverUploading(true);
    try {
      const url = await uploadPhotoFile(file);
      setNewPlCoverImage(url);
      setStatusMsg('Uploaded cover photo for the new playlist.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not upload playlist cover.');
    } finally {
      setNewPlCoverUploading(false);
    }
  };

  const parseMultiLineVideos = (raw: string) => {
    return raw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const pipeIdx = line.indexOf('|');
        if (pipeIdx > 0) {
          const title = line.slice(0, pipeIdx).trim();
          const youtubeLink = line.slice(pipeIdx + 1).trim();
          return { title, youtubeLink };
        }
        return { title: '', youtubeLink: line };
      });
  };

  const handleCreatePlaylist = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    setYtBusy(true);
    try {
      const videoLinks = parseMultiLineVideos(newPlVideoLines);
      const res = await apiFetch('/api/admin/playlists', {
        method: 'POST',
        body: JSON.stringify({
          titleEn: newPlTitleEn,
          titleAr: newPlTitleAr || undefined,
          kind: newPlKind,
          category: newPlCategory,
          coverImage: newPlCoverImage.trim() || undefined,
          youtubeLink: newPlYtLink.trim() || undefined,
          description: newPlDesc || undefined,
          videoLinks,
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        playlist?: PlaylistItem;
        addedVideosCount?: number;
      };
      if (res.ok && json.playlist) {
        const epNote =
          json.addedVideosCount && json.addedVideosCount > 0
            ? ` with ${json.addedVideosCount} video${json.addedVideosCount === 1 ? '' : 's'}`
            : '';
        setStatusMsg(`Created ${newPlKind} "${json.playlist.titleEn}"${epNote}.`);
        setNewPlTitleEn('');
        setNewPlTitleAr('');
        setNewPlYtLink('');
        setNewPlCoverImage(DEFAULT_BOOK_COVER);
        setNewPlDesc('');
        setNewPlVideoLines('');
        await loadOverview(true);
      } else {
        setErrorMsg(json.error || 'Could not create playlist.');
      }
    } catch {
      setErrorMsg('Could not create playlist right now.');
    } finally {
      setYtBusy(false);
    }
  };

  const handleDeletePlaylist = async (p: PlaylistItem) => {
    clearFeedback();
    try {
      const res = await apiFetch(`/api/admin/playlists/${p.id}`, { method: 'DELETE' });
      if (res.ok) {
        setStatusMsg(`Deleted playlist "${p.titleEn}".`);
        await loadOverview(true);
      } else {
        setErrorMsg('Could not delete playlist.');
      }
    } catch {
      setErrorMsg('Could not delete playlist.');
    }
  };

  const handleCreateVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    setYtBusy(true);
    try {
      const res = await apiFetch('/api/admin/videos', {
        method: 'POST',
        body: JSON.stringify({
          title: newVideoTitle,
          titleAr: newVideoTitleAr || undefined,
          youtubeLink: newVideoYtLink,
          type: newVideoType,
          category: newVideoCategory,
          playlistId: newVideoPlaylistId ? Number(newVideoPlaylistId) : undefined,
          thumbnail: newVideoThumbnail.trim() || undefined,
          description: newVideoDesc || undefined,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (res.ok) {
        setStatusMsg(`Added ${newVideoType} "${newVideoTitle}" with on-site YouTube player.`);
        setNewVideoTitle('');
        setNewVideoTitleAr('');
        setNewVideoYtLink('');
        setNewVideoThumbnail('');
        setNewVideoDesc('');
        await loadOverview(true);
      } else {
        setErrorMsg(json.error || 'Could not add video.');
      }
    } catch {
      setErrorMsg('Could not add video right now.');
    } finally {
      setYtBusy(false);
    }
  };

  const handleBulkAddVideos = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    const parsedLines = parseMultiLineVideos(bulkVideoLines);
    if (parsedLines.length === 0) {
      setErrorMsg('Paste at least one YouTube video or Shorts URL.');
      return;
    }

    setYtBusy(true);
    try {
      const pid = bulkVideoPlaylistId ? Number(bulkVideoPlaylistId) : undefined;
      const res = await apiFetch('/api/admin/videos/bulk', {
        method: 'POST',
        body: JSON.stringify({
          items: parsedLines.map((entry) => ({
            youtubeLink: entry.youtubeLink,
            title: entry.title || undefined,
            type: bulkVideoType,
            category: bulkVideoCategory,
            playlistId: pid,
          })),
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        addedCount?: number;
        skippedCount?: number;
      };
      if (res.ok) {
        const added = json.addedCount ?? 0;
        const skipped = json.skippedCount ?? 0;
        setStatusMsg(
          `Added ${added} new video link${added === 1 ? '' : 's'}${skipped > 0 ? ` (${skipped} duplicate or skipped)` : ''}.`,
        );
        if (added > 0) setBulkVideoLines('');
        await loadOverview(true);
      } else {
        setErrorMsg(json.error || 'Could not import YouTube video links.');
      }
    } catch {
      setErrorMsg('Could not import video links right now.');
    } finally {
      setYtBusy(false);
    }
  };

  const handleDeleteVideo = async (v: VideoItem) => {
    clearFeedback();
    try {
      const res = await apiFetch(`/api/admin/videos/${v.id}`, { method: 'DELETE' });
      if (res.ok) {
        setStatusMsg(`Deleted "${v.title}".`);
        await loadOverview(true);
      } else {
        setErrorMsg('Could not delete video.');
      }
    } catch {
      setErrorMsg('Could not delete video.');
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
      await loadOverview(true);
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
      await loadOverview(true);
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
      await loadOverview(true);
    } else {
      setErrorMsg(json.reason || json.error || 'Playlist import skipped.');
    }
  };

  const toggleSectionVisibility = async (sec: SectionItem) => {
    await apiFetch(`/api/admin/sections/${sec.id}`, {
      method: 'PUT',
      body: JSON.stringify({ isVisibleOnHome: !sec.isVisibleOnHome }),
    });
    await loadOverview(true);
  };

  const toggleWorkFeatured = async (work: Work) => {
    await apiFetch(`/api/admin/works/${work.id}`, {
      method: 'PUT',
      body: JSON.stringify({ isFeatured: !work.isFeatured }),
    });
    await loadOverview(true);
  };

  const deleteWork = async (id: number) => {
    await apiFetch(`/api/admin/works/${id}`, { method: 'DELETE' });
    await loadOverview(true);
  };

  const markMessageRead = async (id: number) => {
    await apiFetch(`/api/admin/messages/${id}`, { method: 'PATCH' });
    await loadOverview(true);
  };

  const handleDownloadFullBackup = async () => {
    clearFeedback();
    setBackupBusy(true);
    try {
      const res = await apiFetch('/api/admin/backup');
      if (!res.ok) {
        const contentType = res.headers.get('content-type') || '';
        const errJson = contentType.includes('application/json')
          ? ((await res.json()) as { error?: string })
          : null;
        setErrorMsg(errJson?.error || 'Could not export full database backup.');
        return;
      }

      const blob = await res.blob();
      const disposition = res.headers.get('content-disposition') || '';
      const match = disposition.match(/filename="([^"]+)"/);
      const fileName =
        match?.[1] || `islam-script-backup-${new Date().toISOString().slice(0, 10)}.json`;

      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);

      setStatusMsg(`Downloaded full database backup (${fileName}).`);
    } catch {
      setErrorMsg('Unable to download database backup right now.');
    } finally {
      setBackupBusy(false);
    }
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

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() =>
              openCoverModal({
                mode: 'logo',
                title: 'Site Logo (Header & Footer)',
                currentUrl: logoUrlInput || '',
              })
            }
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#FAF9F6] border border-[#14532D]/40 text-xs font-semibold text-[#14532D] hover:border-[#14532D]"
          >
            <ImageIcon className="w-4 h-4" />
            <span>Change Site Logo</span>
          </button>

          <button
            type="button"
            disabled={backupBusy}
            onClick={handleDownloadFullBackup}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#1C1917] text-white text-xs font-semibold hover:bg-[#292524] disabled:opacity-60 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>{backupBusy ? 'Preparing Backup…' : 'Download Full Backup (JSON)'}</span>
          </button>

          <button
            type="button"
            onClick={handleSyncYoutube}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#14532D] text-white text-xs font-medium hover:bg-[#166534]"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Sync YouTube Data API</span>
          </button>
        </div>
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
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setPhotoTab('videos');
                document.getElementById('admin-media-links')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="px-3 py-2 rounded-md bg-[#FAF9F6] border border-[#E6E1D6] text-xs font-medium text-[#1C1917] hover:border-[#14532D]"
            >
              Videos &amp; Shorts ({data?.videos.length ?? 0})
            </button>
            <button
              type="button"
              onClick={() => {
                setPhotoTab('playlists');
                document.getElementById('admin-media-links')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="px-3 py-2 rounded-md bg-[#FAF9F6] border border-[#E6E1D6] text-xs font-medium text-[#1C1917] hover:border-[#14532D]"
            >
              Playlists &amp; Podcasts ({data?.playlists.length ?? 0})
            </button>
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

      {/* ALL PHOTOS, COVERS & YOUTUBE LINKS MANAGER */}
      <section
        id="admin-media-links"
        className="bg-white border border-[#E6E1D6] rounded-xl p-6 space-y-6 scroll-mt-20"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#1C1917] flex items-center gap-2">
              <ImageIcon className="w-5 h-5 text-[#14532D]" />
              <span>All Photos, Covers &amp; YouTube Links</span>
            </h2>
            <p className="text-xs text-[#78716C] mt-1">
              Edit every book cover, site photo, logo, video thumbnail, and add or update YouTube links across all books, playlists, podcasts, and videos.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                { key: 'books', label: `Books (${data?.works.length ?? 0})` },
                { key: 'hero', label: 'Homepage Hero' },
                { key: 'logo', label: 'Site Logo' },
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

        {/* SITE LOGO TAB */}
        {photoTab === 'logo' && (
          <div className="grid grid-cols-1 md:grid-cols-[180px_1fr] gap-6 items-start p-4 rounded-lg border border-[#E6E1D6] bg-[#FAF9F6]">
            <div className="w-[140px] h-[140px] mx-auto md:mx-0 rounded-lg overflow-hidden border border-[#E6E1D6] bg-white flex flex-col items-center justify-center gap-2 p-3">
              <IslamScriptEmblem size={64} srcOverride={logoUrlInput.trim() || null} />
              <span className="text-[11px] text-[#78716C]">
                {logoUrlInput.trim() ? 'Custom Logo' : 'Default Emblem'}
              </span>
            </div>

            <div className="space-y-3">
              <h3 className="font-display text-base font-semibold text-[#1C1917]">
                Site Logo (Header &amp; Footer)
              </h3>
              <p className="text-xs text-[#78716C]">
                Upload a square logo from your device or paste an image URL to replace the emblem in the top navigation bar and footer.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-white border border-[#E6E1D6] text-xs font-medium text-[#1C1917] hover:border-[#14532D] cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-[#14532D]" />
                  <span>{logoBusy ? 'Uploading…' : 'Upload New Logo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleLogoUpload}
                    disabled={logoBusy}
                    className="sr-only"
                  />
                </label>
                <button
                  type="button"
                  disabled={logoBusy}
                  onClick={() => handleSaveLogoUrl('')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-white border border-[#E6E1D6] text-xs text-[#44403C] hover:border-[#B8B0A0]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset to Default Emblem</span>
                </button>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={logoUrlInput}
                  onChange={(e) => setLogoUrlInput(e.target.value)}
                  placeholder="Or paste logo image URL (https://... or /uploads/...)"
                  className="flex-1 px-3.5 py-2 rounded-md bg-white border border-[#E6E1D6] text-sm text-[#1C1917]"
                />
                <button
                  type="button"
                  disabled={logoBusy}
                  onClick={() => handleSaveLogoUrl()}
                  className="px-4 py-2 rounded-md bg-[#14532D] text-white text-xs font-medium hover:bg-[#166534] whitespace-nowrap"
                >
                  Save Logo
                </button>
              </div>
            </div>
          </div>
        )}

        {/* PLAYLISTS & PODCASTS TAB */}
        {photoTab === 'playlists' && (
          <div className="space-y-6">
            <form
              onSubmit={handleCreatePlaylist}
              className="p-5 rounded-lg bg-[#FAF9F6] border border-[#E6E1D6] space-y-3"
            >
              <div className="text-xs font-semibold uppercase tracking-wider text-[#14532D] flex items-center gap-1.5">
                <Plus className="w-3.5 h-3.5" />
                <span>Create New Playlist, Course, or Podcast Series</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  placeholder="English Title (e.g. Seerah Series)"
                  value={newPlTitleEn}
                  onChange={(e) => setNewPlTitleEn(e.target.value)}
                  className="px-3 py-2 rounded bg-white border border-[#E6E1D6] text-sm text-[#1C1917]"
                />
                <input
                  type="text"
                  dir="rtl"
                  placeholder="العنوان بالعربية (اختياري)"
                  value={newPlTitleAr}
                  onChange={(e) => setNewPlTitleAr(e.target.value)}
                  className="px-3 py-2 rounded bg-white border border-[#E6E1D6] text-sm text-[#1C1917] font-arabic"
                />
                <select
                  value={newPlKind}
                  onChange={(e) => setNewPlKind(e.target.value as 'playlist' | 'course' | 'podcast')}
                  className="px-3 py-2 rounded bg-white border border-[#E6E1D6] text-sm text-[#1C1917]"
                >
                  <option value="playlist">Playlist</option>
                  <option value="course">Structured Course</option>
                  <option value="podcast">Podcast Series</option>
                </select>
                <select
                  value={newPlCategory}
                  onChange={(e) => setNewPlCategory(e.target.value)}
                  className="px-3 py-2 rounded bg-white border border-[#E6E1D6] text-sm text-[#1C1917]"
                >
                  {[
                    "Qur'an",
                    "Qur'an & Tafsir",
                    'Hadith',
                    'Hadith & Fiqh',
                    'Messengers & Prophets',
                    'Scholars & Thought',
                    'History & Geopolitics',
                    'Philosophy & Human Nature',
                    'Sufism',
                    'Comparative Religion',
                    'Science & Cosmos',
                  ].map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Main YouTube Playlist or Video URL (optional — plays on series page)"
                  value={newPlYtLink}
                  onChange={(e) => setNewPlYtLink(e.target.value)}
                  className="px-3 py-2 rounded bg-white border border-[#E6E1D6] text-sm text-[#1C1917]"
                />
                <div className="flex items-center gap-2">
                  <div className="w-10 h-10 shrink-0 rounded overflow-hidden border border-[#E6E1D6] bg-white">
                    <MediaImage
                      src={newPlCoverImage}
                      alt="New playlist cover preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="Cover image URL or upload"
                    value={newPlCoverImage}
                    onChange={(e) => setNewPlCoverImage(e.target.value)}
                    className="flex-1 px-3 py-2 rounded bg-white border border-[#E6E1D6] text-xs text-[#1C1917]"
                  />
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-white border border-[#E6E1D6] text-xs font-medium text-[#14532D] hover:border-[#14532D] cursor-pointer shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{newPlCoverUploading ? 'Uploading…' : 'Upload Photo'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleNewPlaylistCoverUpload}
                      disabled={newPlCoverUploading}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                <textarea
                  rows={3}
                  placeholder="Description (optional)"
                  value={newPlDesc}
                  onChange={(e) => setNewPlDesc(e.target.value)}
                  className="px-3 py-2 rounded bg-white border border-[#E6E1D6] text-xs text-[#1C1917]"
                />
                <textarea
                  rows={3}
                  placeholder={
                    'Optional episode video links (one per line):\nhttps://www.youtube.com/watch?v=...\nPart 2 Title | https://youtu.be/...'
                  }
                  value={newPlVideoLines}
                  onChange={(e) => setNewPlVideoLines(e.target.value)}
                  className="px-3 py-2 rounded bg-white border border-[#E6E1D6] text-xs text-[#1C1917]"
                />
              </div>

              <button
                type="submit"
                disabled={ytBusy}
                className="px-4 py-2 rounded-md bg-[#14532D] text-white text-xs font-medium hover:bg-[#166534] disabled:opacity-60"
              >
                Create Playlist / Series
              </button>
            </form>

            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-lg bg-[#FAF9F6] border border-[#E6E1D6]">
              <div className="text-xs text-[#44403C]">
                Edit photos and YouTube links on any playlist or series below, or paste multiple links and save them together.
              </div>
              <button
                type="button"
                disabled={ytBusy}
                onClick={handleSaveAllPlaylistLinks}
                className="px-4 py-2 rounded-md bg-[#14532D] text-white text-xs font-medium hover:bg-[#166534] disabled:opacity-60"
              >
                Save All Modified Playlist Links
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {data?.playlists.map((p) => {
                const hasRealYt = Boolean(getWorkYouTubeEmbed(p.youtubePlaylistId));
                return (
                  <div
                    key={p.id}
                    className="p-4 rounded-lg border border-[#E6E1D6] bg-[#FAF9F6] space-y-3"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-20 h-14 shrink-0 rounded overflow-hidden border border-[#E6E1D6] bg-white">
                          <MediaImage
                            src={p.coverImage}
                            alt={p.titleEn}
                            fallbackTitle={p.titleEn}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="text-sm font-medium text-[#1C1917] line-clamp-1">
                            {p.titleEn}
                          </div>
                          <div className="text-xs text-[#78716C] flex flex-wrap items-center gap-1.5">
                            <span>
                              {p.isPodcast ? 'Podcast' : p.isCourse ? 'Course' : 'Playlist'} · {p.category}
                            </span>
                            <span>·</span>
                            <span className={hasRealYt ? 'text-[#14532D] font-medium' : ''}>
                              {hasRealYt ? 'YouTube linked' : 'No YouTube link yet'}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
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
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-white border border-[#E6E1D6] text-xs font-medium text-[#14532D] hover:border-[#14532D]"
                        >
                          <ImageIcon className="w-3.5 h-3.5" />
                          <span>Change Photo</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePlaylist(p)}
                          aria-label={`Delete ${p.titleEn}`}
                          className="p-1.5 text-red-600 hover:text-red-500"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={playlistLinksDraft[p.id] ?? ''}
                        onChange={(e) =>
                          setPlaylistLinksDraft((prev) => ({ ...prev, [p.id]: e.target.value }))
                        }
                        placeholder="YouTube video or playlist URL (plays on site)"
                        className="flex-1 px-3 py-1.5 rounded bg-white border border-[#E6E1D6] text-xs text-[#1C1917]"
                      />
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={ytBusy}
                          onClick={() => handleSavePlaylistYoutubeLink(p, false)}
                          className="px-3 py-1.5 rounded bg-[#14532D] text-white text-xs font-medium hover:bg-[#166534] disabled:opacity-60"
                        >
                          {hasRealYt ? 'Update Link' : 'Add YouTube Link'}
                        </button>
                        {hasRealYt && (
                          <button
                            type="button"
                            disabled={ytBusy}
                            onClick={() => handleSavePlaylistYoutubeLink(p, true)}
                            className="px-2.5 py-1.5 rounded bg-white border border-[#E6E1D6] text-xs text-[#991B1B]"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* VIDEOS & SHORTS TAB */}
        {photoTab === 'videos' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <form
                onSubmit={handleCreateVideo}
                className="p-4 rounded-lg bg-[#FAF9F6] border border-[#E6E1D6] space-y-3"
              >
                <div className="text-xs font-semibold uppercase tracking-wider text-[#14532D] flex items-center gap-1.5">
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Single Video / Short with Photo</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    required
                    placeholder="Video Title"
                    value={newVideoTitle}
                    onChange={(e) => setNewVideoTitle(e.target.value)}
                    className="px-3 py-2 rounded bg-white border border-[#E6E1D6] text-sm text-[#1C1917]"
                  />
                  <input
                    type="text"
                    required
                    placeholder="YouTube Video or Shorts URL"
                    value={newVideoYtLink}
                    onChange={(e) => setNewVideoYtLink(e.target.value)}
                    className="px-3 py-2 rounded bg-white border border-[#E6E1D6] text-sm text-[#1C1917]"
                  />
                  <select
                    value={newVideoType}
                    onChange={(e) =>
                      setNewVideoType(e.target.value as 'video' | 'short' | 'podcast' | 'course')
                    }
                    className="px-3 py-2 rounded bg-white border border-[#E6E1D6] text-sm text-[#1C1917]"
                  >
                    <option value="video">Video / Documentary</option>
                    <option value="short">Short</option>
                    <option value="podcast">Podcast Episode</option>
                    <option value="course">Course Lesson</option>
                  </select>
                  <select
                    value={newVideoCategory}
                    onChange={(e) => setNewVideoCategory(e.target.value)}
                    className="px-3 py-2 rounded bg-white border border-[#E6E1D6] text-sm text-[#1C1917]"
                  >
                    {[
                      'Battles & History',
                      'Geopolitics',
                      "Qur'an",
                      'Hadith',
                      'Scholars',
                      'Philosophy',
                      'Science',
                    ].map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <select
                    value={newVideoPlaylistId}
                    onChange={(e) => setNewVideoPlaylistId(e.target.value)}
                    className="px-3 py-2 rounded bg-white border border-[#E6E1D6] text-xs text-[#1C1917]"
                  >
                    <option value="">No Playlist / Series (Standalone)</option>
                    {data?.playlists.map((pl) => (
                      <option key={pl.id} value={pl.id}>
                        Attach to: {pl.titleEn}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    dir="rtl"
                    placeholder="العنوان بالعربية (اختياري)"
                    value={newVideoTitleAr}
                    onChange={(e) => setNewVideoTitleAr(e.target.value)}
                    className="px-3 py-2 rounded bg-white border border-[#E6E1D6] text-sm text-[#1C1917] font-arabic"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Custom Thumbnail URL (optional — auto-uses YouTube)"
                    value={newVideoThumbnail}
                    onChange={(e) => setNewVideoThumbnail(e.target.value)}
                    className="flex-1 px-3 py-2 rounded bg-white border border-[#E6E1D6] text-xs text-[#1C1917]"
                  />
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-white border border-[#E6E1D6] text-xs font-medium text-[#14532D] hover:border-[#14532D] cursor-pointer shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{newVideoThumbUploading ? 'Uploading…' : 'Upload Photo'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleNewVideoThumbUpload}
                      disabled={newVideoThumbUploading}
                      className="sr-only"
                    />
                  </label>
                </div>

                <input
                  type="text"
                  placeholder="Short description (optional)"
                  value={newVideoDesc}
                  onChange={(e) => setNewVideoDesc(e.target.value)}
                  className="w-full px-3 py-2 rounded bg-white border border-[#E6E1D6] text-xs text-[#1C1917]"
                />

                <button
                  type="submit"
                  disabled={ytBusy}
                  className="px-4 py-2 rounded-md bg-[#14532D] text-white text-xs font-medium hover:bg-[#166534] disabled:opacity-60"
                >
                  Add Video to Site
                </button>
              </form>

              <form
                onSubmit={handleBulkAddVideos}
                className="p-4 rounded-lg bg-[#FAF9F6] border border-[#E6E1D6] space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#14532D] flex items-center gap-1.5">
                    <Video className="w-3.5 h-3.5" />
                    <span>Add Multiple Video Links at Once</span>
                  </div>
                  <p className="text-xs text-[#78716C]">
                    Paste up to 50 YouTube links (one per line). Optionally prefix a title:{' '}
                    <span className="font-medium text-[#44403C]">Episode Title | https://youtu.be/...</span>
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <select
                      value={bulkVideoType}
                      onChange={(e) =>
                        setBulkVideoType(e.target.value as 'video' | 'short' | 'podcast' | 'course')
                      }
                      className="px-2.5 py-2 rounded bg-white border border-[#E6E1D6] text-xs text-[#1C1917]"
                    >
                      <option value="video">Video</option>
                      <option value="short">Short</option>
                      <option value="podcast">Podcast Episode</option>
                      <option value="course">Course Lesson</option>
                    </select>
                    <select
                      value={bulkVideoCategory}
                      onChange={(e) => setBulkVideoCategory(e.target.value)}
                      className="px-2.5 py-2 rounded bg-white border border-[#E6E1D6] text-xs text-[#1C1917]"
                    >
                      {[
                        'Battles & History',
                        'Geopolitics',
                        "Qur'an",
                        'Hadith',
                        'Scholars',
                        'Philosophy',
                        'Science',
                      ].map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <select
                      value={bulkVideoPlaylistId}
                      onChange={(e) => setBulkVideoPlaylistId(e.target.value)}
                      className="px-2.5 py-2 rounded bg-white border border-[#E6E1D6] text-xs text-[#1C1917]"
                    >
                      <option value="">Standalone (No Playlist)</option>
                      {data?.playlists.map((pl) => (
                        <option key={pl.id} value={pl.id}>
                          {pl.titleEn}
                        </option>
                      ))}
                    </select>
                  </div>
                  <textarea
                    rows={5}
                    placeholder={
                      'https://www.youtube.com/watch?v=...\nPart 2 Title | https://youtu.be/...\nhttps://www.youtube.com/shorts/...'
                    }
                    value={bulkVideoLines}
                    onChange={(e) => setBulkVideoLines(e.target.value)}
                    className="w-full px-3 py-2 rounded bg-white border border-[#E6E1D6] text-xs text-[#1C1917]"
                  />
                </div>
                <div>
                  <button
                    type="submit"
                    disabled={ytBusy}
                    className="px-4 py-2 rounded-md bg-[#1C1917] text-white text-xs font-medium hover:bg-[#14532D] disabled:opacity-60"
                  >
                    Add All Listed Video Links
                  </button>
                </div>
              </form>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-lg bg-[#FAF9F6] border border-[#E6E1D6]">
              <div className="text-xs text-[#44403C]">
                Edit photos and YouTube URLs across all {data?.videos.length ?? 0} videos below, or click Save All after pasting multiple links.
              </div>
              <button
                type="button"
                disabled={ytBusy}
                onClick={handleSaveAllVideoLinks}
                className="px-4 py-2 rounded-md bg-[#14532D] text-white text-xs font-medium hover:bg-[#166534] disabled:opacity-60"
              >
                Save All Modified Video Links
              </button>
            </div>

            <div className="divide-y divide-[#E6E1D6] border border-[#E6E1D6] rounded-lg overflow-hidden">
              {data?.videos.map((v) => {
                const hasRealYt = isRealYouTubeId(v.youtubeVideoId);
                return (
                  <div key={v.id} className="p-4 bg-white space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-20 h-14 shrink-0 rounded overflow-hidden border border-[#E6E1D6] bg-[#FAF9F6]">
                          <MediaImage
                            src={v.thumbnail}
                            alt={v.title}
                            fallbackTitle={v.title}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[#1C1917] line-clamp-1">
                            {v.title}
                          </div>
                          <div className="text-xs text-[#78716C] flex flex-wrap items-center gap-1.5">
                            <span className="uppercase">{v.type}</span>
                            <span>·</span>
                            <span>{v.category}</span>
                            <span>·</span>
                            <span className={hasRealYt ? 'text-[#14532D] font-medium' : ''}>
                              {hasRealYt ? 'YouTube video linked' : 'No YouTube link yet'}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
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
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-white border border-[#E6E1D6] text-xs font-medium text-[#14532D] hover:border-[#14532D]"
                        >
                          <ImageIcon className="w-3.5 h-3.5" />
                          <span>Change Photo</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteVideo(v)}
                          aria-label={`Delete ${v.title}`}
                          className="p-1.5 text-red-600 hover:text-red-500"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={videoLinksDraft[v.id] ?? ''}
                        onChange={(e) =>
                          setVideoLinksDraft((prev) => ({ ...prev, [v.id]: e.target.value }))
                        }
                        placeholder="Paste YouTube video or Shorts URL (youtube.com/watch?v=... or youtu.be/...)"
                        className="flex-1 px-3 py-1.5 rounded bg-[#FAF9F6] border border-[#E6E1D6] text-xs text-[#1C1917]"
                      />
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={ytBusy}
                          onClick={() => handleSaveVideoYoutubeLink(v, false)}
                          className="px-3.5 py-1.5 rounded bg-[#14532D] text-white text-xs font-medium hover:bg-[#166534] disabled:opacity-60"
                        >
                          {hasRealYt ? 'Update YouTube Link' : 'Add YouTube Link'}
                        </button>
                        {hasRealYt && (
                          <button
                            type="button"
                            disabled={ytBusy}
                            onClick={() => handleSaveVideoYoutubeLink(v, true)}
                            className="px-2.5 py-1.5 rounded border border-[#E6E1D6] text-xs text-[#991B1B]"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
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

      {(statusMsg || errorMsg) && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-40 max-w-sm px-4 py-3 rounded-lg shadow-lg border text-xs font-medium ${
            errorMsg
              ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
              : 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
          }`}
        >
          {errorMsg || statusMsg}
        </div>
      )}

      <CoverEditorModal
        target={coverModalTarget}
        onClose={() => setCoverModalTarget(null)}
        onSaved={(newUrl, message) => {
          if (coverModalTarget?.mode === 'logo') {
            setLogoUrl(newUrl || null);
            setLogoUrlInput(newUrl || '');
          }
          setStatusMsg(message);
          void loadOverview(true);
        }}
      />
    </div>
  );
}
