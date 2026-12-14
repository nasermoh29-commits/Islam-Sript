import React, { useEffect, useState } from 'react';
import { Check, Plus, Upload, Video, X } from 'lucide-react';
import { apiFetch } from '../lib/firebase.ts';
import type { PlaylistItem, VideoItem } from '../types/index.ts';
import { DEFAULT_BOOK_COVER, uploadPhotoFile } from './CoverEditorModal.tsx';
import { MediaImage } from './MediaImage.tsx';

function parseVideoLines(raw: string): Array<{ title: string; youtubeLink: string }> {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const pipeIdx = line.indexOf('|');
      if (pipeIdx > 0) {
        return {
          title: line.slice(0, pipeIdx).trim(),
          youtubeLink: line.slice(pipeIdx + 1).trim(),
        };
      }
      return { title: '', youtubeLink: line };
    });
}

async function parseJsonSafe<T>(res: Response): Promise<T | null> {
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) return null;
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export function AddVideosModal({
  open,
  defaultType = 'video',
  defaultCategory = 'Battles & History',
  defaultPlaylistId = null,
  defaultPlaylistTitle,
  onClose,
  onAdded,
}: {
  open: boolean;
  defaultType?: 'video' | 'short' | 'podcast' | 'course';
  defaultCategory?: string;
  defaultPlaylistId?: number | null;
  defaultPlaylistTitle?: string;
  onClose: () => void;
  onAdded: (addedVideos: VideoItem[], message: string) => void;
}) {
  const [mode, setMode] = useState<'single' | 'bulk'>('single');
  const [title, setTitle] = useState('');
  const [titleAr, setTitleAr] = useState('');
  const [youtubeLink, setYoutubeLink] = useState('');
  const [type, setType] = useState<'video' | 'short' | 'podcast' | 'course'>(defaultType);
  const [category, setCategory] = useState(defaultCategory);
  const [thumbnail, setThumbnail] = useState('');
  const [uploading, setUploading] = useState(false);
  const [bulkLines, setBulkLines] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setType(defaultType);
    setCategory(defaultCategory);
    setError(null);
  }, [open, defaultType, defaultCategory]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleThumbUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const url = await uploadPhotoFile(file);
      setThumbnail(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not upload thumbnail.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === 'single') {
        const res = await apiFetch('/api/admin/videos', {
          method: 'POST',
          body: JSON.stringify({
            title: title.trim(),
            titleAr: titleAr.trim() || undefined,
            youtubeLink: youtubeLink.trim(),
            type,
            category,
            playlistId: defaultPlaylistId ?? undefined,
            thumbnail: thumbnail.trim() || undefined,
          }),
        });
        const json = await parseJsonSafe<{ error?: string; video?: VideoItem }>(res);
        if (!res.ok || !json?.video) {
          setError(json?.error || 'Could not add video.');
          return;
        }
        onAdded([json.video], `Added "${json.video.title}" with YouTube player.`);
        setTitle('');
        setTitleAr('');
        setYoutubeLink('');
        setThumbnail('');
        onClose();
        return;
      }

      const lines = parseVideoLines(bulkLines);
      if (lines.length === 0) {
        setError('Paste at least one YouTube video or Shorts URL.');
        return;
      }

      const res = await apiFetch('/api/admin/videos/bulk', {
        method: 'POST',
        body: JSON.stringify({
          items: lines.map((entry) => ({
            youtubeLink: entry.youtubeLink,
            title: entry.title || undefined,
            type,
            category,
            playlistId: defaultPlaylistId ?? undefined,
          })),
        }),
      });
      const json = await parseJsonSafe<{
        error?: string;
        videos?: VideoItem[];
        addedCount?: number;
        skippedCount?: number;
      }>(res);

      if (!res.ok) {
        setError(json?.error || 'Could not add video links.');
        return;
      }

      const added = json?.videos || [];
      const count = json?.addedCount ?? added.length;
      const skipped = json?.skippedCount ?? 0;
      onAdded(
        added,
        `Added ${count} new video link${count === 1 ? '' : 's'}${skipped > 0 ? ` (${skipped} skipped)` : ''}.`,
      );
      setBulkLines('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save video links.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Add YouTube Video Links"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-white border border-[#E6E1D6] rounded-xl shadow-2xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-[#E6E1D6] bg-[#FAF9F6] flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#14532D] flex items-center gap-1.5">
              <Video className="w-3.5 h-3.5" />
              <span>
                {defaultPlaylistTitle
                  ? `Add Videos to "${defaultPlaylistTitle}"`
                  : 'Add YouTube Video Links'}
              </span>
            </div>
            <h2 className="font-display text-lg font-bold text-[#1C1917]">
              {mode === 'single' ? 'Single Video with Photo' : 'Paste Multiple Video Links'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-md border border-[#E6E1D6] bg-white text-[#57534E] hover:text-[#1C1917] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setMode('single')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium ${
                mode === 'single'
                  ? 'bg-[#14532D] text-white'
                  : 'bg-[#FAF9F6] border border-[#E6E1D6] text-[#44403C]'
              }`}
            >
              Single Video + Photo
            </button>
            <button
              type="button"
              onClick={() => setMode('bulk')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium ${
                mode === 'bulk'
                  ? 'bg-[#14532D] text-white'
                  : 'bg-[#FAF9F6] border border-[#E6E1D6] text-[#44403C]'
              }`}
            >
              Add Multiple Links at Once
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              value={type}
              onChange={(e) =>
                setType(e.target.value as 'video' | 'short' | 'podcast' | 'course')
              }
              className="px-3 py-2 rounded bg-[#FAF9F6] border border-[#E6E1D6] text-xs text-[#1C1917]"
            >
              <option value="video">Video / Documentary</option>
              <option value="short">Short</option>
              <option value="podcast">Podcast Episode</option>
              <option value="course">Course Lesson</option>
            </select>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3 py-2 rounded bg-[#FAF9F6] border border-[#E6E1D6] text-xs text-[#1C1917]"
            >
              {[
                'Battles & History',
                'Geopolitics',
                "Qur'an",
                "Qur'an & Tafsir",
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

          {mode === 'single' ? (
            <div className="space-y-3">
              <input
                type="text"
                required
                placeholder="Video Title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3.5 py-2 rounded bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917]"
              />
              <input
                type="text"
                required
                placeholder="YouTube Video or Shorts URL (youtube.com or youtu.be)"
                value={youtubeLink}
                onChange={(e) => setYoutubeLink(e.target.value)}
                className="w-full px-3.5 py-2 rounded bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917]"
              />
              <input
                type="text"
                dir="rtl"
                placeholder="العنوان بالعربية (اختياري)"
                value={titleAr}
                onChange={(e) => setTitleAr(e.target.value)}
                className="w-full px-3.5 py-2 rounded bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917] font-arabic"
              />
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Custom Photo URL (optional — auto-uses YouTube thumbnail)"
                  value={thumbnail}
                  onChange={(e) => setThumbnail(e.target.value)}
                  className="flex-1 px-3 py-2 rounded bg-[#FAF9F6] border border-[#E6E1D6] text-xs text-[#1C1917]"
                />
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-white border border-[#E6E1D6] text-xs font-medium text-[#14532D] hover:border-[#14532D] cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploading ? 'Uploading…' : 'Upload Photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleThumbUpload}
                    disabled={uploading}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-xs text-[#57534E]">
                Paste one YouTube link per line. Optional title format:{' '}
                <strong className="text-[#1C1917]">Part 1 Title | https://youtu.be/...</strong>
              </p>
              <textarea
                rows={6}
                required
                placeholder={
                  'https://www.youtube.com/watch?v=...\nLecture 2 | https://youtu.be/...\nhttps://www.youtube.com/shorts/...'
                }
                value={bulkLines}
                onChange={(e) => setBulkLines(e.target.value)}
                className="w-full px-3.5 py-2 rounded bg-[#FAF9F6] border border-[#E6E1D6] text-xs text-[#1C1917]"
              />
            </div>
          )}

          {error && <p className="text-xs text-[#991B1B] font-medium">{error}</p>}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E6E1D6]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-md bg-white border border-[#E6E1D6] text-xs font-medium text-[#44403C]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy || uploading}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-md bg-[#14532D] text-white text-xs font-medium hover:bg-[#166534] disabled:opacity-60"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{busy ? 'Saving…' : mode === 'single' ? 'Add Video' : 'Add All Videos'}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

export function CreatePlaylistModal({
  open,
  defaultKind = 'playlist',
  onClose,
  onCreated,
}: {
  open: boolean;
  defaultKind?: 'playlist' | 'course' | 'podcast';
  onClose: () => void;
  onCreated: (playlist: PlaylistItem, message: string) => void;
}) {
  const [titleEn, setTitleEn] = useState('');
  const [titleAr, setTitleAr] = useState('');
  const [kind, setKind] = useState<'playlist' | 'course' | 'podcast'>(defaultKind);
  const [category, setCategory] = useState(
    defaultKind === 'podcast' ? "Qur'an & Tafsir" : "Qur'an",
  );
  const [youtubeLink, setYoutubeLink] = useState('');
  const [coverImage, setCoverImage] = useState(DEFAULT_BOOK_COVER);
  const [description, setDescription] = useState('');
  const [videoLines, setVideoLines] = useState('');
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setKind(defaultKind);
    setCategory(defaultKind === 'podcast' ? "Qur'an & Tafsir" : "Qur'an");
    setError(null);
  }, [open, defaultKind]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const url = await uploadPhotoFile(file);
      setCoverImage(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not upload cover image.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await apiFetch('/api/admin/playlists', {
        method: 'POST',
        body: JSON.stringify({
          titleEn: titleEn.trim(),
          titleAr: titleAr.trim() || undefined,
          kind,
          category,
          youtubeLink: youtubeLink.trim() || undefined,
          coverImage: coverImage.trim() || undefined,
          description: description.trim() || undefined,
          videoLinks: parseVideoLines(videoLines),
        }),
      });
      const json = await parseJsonSafe<{
        error?: string;
        playlist?: PlaylistItem;
        addedVideosCount?: number;
      }>(res);

      if (!res.ok || !json?.playlist) {
        setError(json?.error || 'Could not create playlist.');
        return;
      }

      const addedNote =
        json.addedVideosCount && json.addedVideosCount > 0
          ? ` with ${json.addedVideosCount} video${json.addedVideosCount === 1 ? '' : 's'}`
          : '';
      onCreated(json.playlist, `Created "${json.playlist.titleEn}"${addedNote}.`);
      setTitleEn('');
      setTitleAr('');
      setYoutubeLink('');
      setCoverImage(DEFAULT_BOOK_COVER);
      setDescription('');
      setVideoLines('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create playlist.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Create Playlist or Series"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white border border-[#E6E1D6] rounded-xl shadow-2xl overflow-hidden max-h-[92vh] overflow-y-auto"
      >
        <div className="px-6 py-4 border-b border-[#E6E1D6] bg-[#FAF9F6] flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#14532D] flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5" />
              <span>New Playlist, Course, or Podcast Series</span>
            </div>
            <h2 className="font-display text-lg font-bold text-[#1C1917]">
              Create Playlist with Links &amp; Cover Photo
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-md border border-[#E6E1D6] bg-white text-[#57534E] hover:text-[#1C1917] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              placeholder="English Title"
              value={titleEn}
              onChange={(e) => setTitleEn(e.target.value)}
              className="px-3.5 py-2 rounded bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917]"
            />
            <input
              type="text"
              dir="rtl"
              placeholder="العنوان بالعربية (اختياري)"
              value={titleAr}
              onChange={(e) => setTitleAr(e.target.value)}
              className="px-3.5 py-2 rounded bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917] font-arabic"
            />
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as 'playlist' | 'course' | 'podcast')}
              className="px-3.5 py-2 rounded bg-[#FAF9F6] border border-[#E6E1D6] text-xs text-[#1C1917]"
            >
              <option value="playlist">Playlist</option>
              <option value="course">Structured Course</option>
              <option value="podcast">Podcast Series</option>
            </select>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3.5 py-2 rounded bg-[#FAF9F6] border border-[#E6E1D6] text-xs text-[#1C1917]"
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

          <input
            type="text"
            placeholder="Main YouTube Playlist or Video URL (optional — embeds directly)"
            value={youtubeLink}
            onChange={(e) => setYoutubeLink(e.target.value)}
            className="w-full px-3.5 py-2 rounded bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917]"
          />

          <div className="flex items-center gap-3">
            <div className="w-12 h-14 shrink-0 rounded overflow-hidden border border-[#E6E1D6] bg-[#FAF9F6]">
              <MediaImage
                src={coverImage}
                alt="Cover preview"
                className="w-full h-full object-cover"
              />
            </div>
            <input
              type="text"
              placeholder="Cover Photo URL or Upload"
              value={coverImage}
              onChange={(e) => setCoverImage(e.target.value)}
              className="flex-1 px-3 py-2 rounded bg-[#FAF9F6] border border-[#E6E1D6] text-xs text-[#1C1917]"
            />
            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-white border border-[#E6E1D6] text-xs font-medium text-[#14532D] hover:border-[#14532D] cursor-pointer shrink-0">
              <Upload className="w-3.5 h-3.5" />
              <span>{uploading ? 'Uploading…' : 'Upload Photo'}</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleCoverUpload}
                disabled={uploading}
                className="sr-only"
              />
            </label>
          </div>

          <textarea
            rows={2}
            placeholder="Description (optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3.5 py-2 rounded bg-[#FAF9F6] border border-[#E6E1D6] text-xs text-[#1C1917]"
          />

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#44403C]">
              Episode / Video Links inside this Playlist (optional, one per line)
            </label>
            <textarea
              rows={4}
              placeholder={
                'https://www.youtube.com/watch?v=...\nLesson 2 | https://youtu.be/...'
              }
              value={videoLines}
              onChange={(e) => setVideoLines(e.target.value)}
              className="w-full px-3.5 py-2 rounded bg-[#FAF9F6] border border-[#E6E1D6] text-xs text-[#1C1917]"
            />
          </div>

          {error && <p className="text-xs text-[#991B1B] font-medium">{error}</p>}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E6E1D6]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-md bg-white border border-[#E6E1D6] text-xs font-medium text-[#44403C]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy || uploading}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-md bg-[#14532D] text-white text-xs font-medium hover:bg-[#166534] disabled:opacity-60"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{busy ? 'Creating…' : 'Create Playlist'}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
