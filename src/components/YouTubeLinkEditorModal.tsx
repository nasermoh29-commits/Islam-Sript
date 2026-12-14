import React, { useEffect, useState } from 'react';
import { Check, Trash2, Video, X } from 'lucide-react';
import { apiFetch } from '../lib/firebase.ts';
import { formatYouTubeInputValue, getWorkYouTubeEmbed } from '../lib/format.ts';

export interface YouTubeModalTarget {
  mode: 'work' | 'chapter' | 'video' | 'playlist';
  id: number;
  title: string;
  currentValue: string | null | undefined;
}

function parseClientYouTubePreview(raw: string): {
  storedValue: string;
  embedUrl: string;
} | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const direct = getWorkYouTubeEmbed(trimmed);
  if (direct) {
    return { storedValue: trimmed, embedUrl: direct.embedUrl };
  }

  if (/^(PL|UU|FL|RD|OL)[a-zA-Z0-9_-]{8,62}$/.test(trimmed)) {
    return {
      storedValue: trimmed,
      embedUrl: `https://www.youtube.com/embed/videoseries?list=${trimmed}&rel=0`,
    };
  }

  try {
    const url = new URL(trimmed);
    const host = url.hostname.replace(/^www\./, '').toLowerCase();
    if (!['youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be', 'youtube-nocookie.com'].includes(host)) {
      return null;
    }

    if (host === 'youtu.be') {
      const seg = url.pathname.split('/').filter(Boolean)[0] || '';
      if (/^[a-zA-Z0-9_-]{11}$/.test(seg)) {
        return {
          storedValue: `ytv:${seg}`,
          embedUrl: `https://www.youtube.com/embed/${seg}?rel=0`,
        };
      }
      return null;
    }

    const vParam = url.searchParams.get('v')?.trim() || '';
    const listParam = url.searchParams.get('list')?.trim() || '';

    if (url.pathname.startsWith('/playlist') && /^[a-zA-Z0-9_-]{10,64}$/.test(listParam)) {
      return {
        storedValue: listParam,
        embedUrl: `https://www.youtube.com/embed/videoseries?list=${listParam}&rel=0`,
      };
    }

    if (/^[a-zA-Z0-9_-]{11}$/.test(vParam)) {
      return {
        storedValue: `ytv:${vParam}`,
        embedUrl: `https://www.youtube.com/embed/${vParam}?rel=0`,
      };
    }

    const parts = url.pathname.split('/').filter(Boolean);
    if (
      parts.length >= 2 &&
      (parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live') &&
      /^[a-zA-Z0-9_-]{11}$/.test(parts[1] || '')
    ) {
      const vid = parts[1]!;
      return {
        storedValue: `ytv:${vid}`,
        embedUrl: `https://www.youtube.com/embed/${vid}?rel=0`,
      };
    }

    if (/^[a-zA-Z0-9_-]{10,64}$/.test(listParam)) {
      return {
        storedValue: listParam,
        embedUrl: `https://www.youtube.com/embed/videoseries?list=${listParam}&rel=0`,
      };
    }
  } catch {
    return null;
  }

  return null;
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

export function YouTubeLinkEditorModal({
  target,
  onClose,
  onSaved,
}: {
  target: YouTubeModalTarget | null;
  onClose: () => void;
  onSaved: (newStoredValue: string | null, message: string) => void;
}) {
  const [linkInput, setLinkInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!target) return;
    setLinkInput(formatYouTubeInputValue(target.currentValue));
    setError(null);
  }, [target]);

  useEffect(() => {
    if (!target) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [target, onClose]);

  if (!target) return null;

  const hasExisting = Boolean(getWorkYouTubeEmbed(target.currentValue));
  const preview = parseClientYouTubePreview(linkInput);
  const supportsPlaylist = target.mode === 'work' || target.mode === 'playlist';

  const submitLink = async (clear: boolean) => {
    const valueToSend = clear ? '' : linkInput.trim();
    if (!clear && !valueToSend) {
      setError(
        supportsPlaylist
          ? 'Please enter a valid YouTube video or playlist URL.'
          : 'Please enter a valid YouTube video or Shorts URL.',
      );
      return;
    }

    setError(null);
    setBusy(true);
    try {
      const endpoint =
        target.mode === 'work'
          ? `/api/admin/works/${target.id}`
          : target.mode === 'chapter'
            ? `/api/admin/chapters/${target.id}`
            : target.mode === 'playlist'
              ? `/api/admin/playlists/${target.id}`
              : `/api/admin/videos/${target.id}`;

      const res = await apiFetch(endpoint, {
        method: 'PUT',
        body: JSON.stringify({ youtubeLink: valueToSend }),
      });

      const json = await parseJsonSafe<{
        error?: string;
        work?: { youtubePlaylistId?: string | null };
        chapter?: { youtubeVideoId?: string | null };
        playlist?: { youtubePlaylistId?: string | null };
        video?: { youtubeVideoId?: string | null };
      }>(res);

      if (!res.ok) {
        setError(
          json?.error ||
            (res.status === 401 || res.status === 403
              ? 'Please sign in as an administrator to update YouTube links.'
              : 'Could not update YouTube link.'),
        );
        return;
      }

      const nextValue =
        target.mode === 'work'
          ? (json?.work?.youtubePlaylistId ?? null)
          : target.mode === 'chapter'
            ? (json?.chapter?.youtubeVideoId ?? null)
            : target.mode === 'playlist'
              ? (json?.playlist?.youtubePlaylistId ?? null)
              : (json?.video?.youtubeVideoId ?? null);

      const message = clear
        ? `Removed YouTube link from "${target.title}".`
        : `Saved YouTube link for "${target.title}" — plays directly on Islam Script.`;

      onSaved(nextValue, message);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save YouTube link right now.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitLink(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Edit YouTube link for ${target.title}`}
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-white border border-[#E6E1D6] rounded-xl shadow-2xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-[#E6E1D6] bg-[#FAF9F6] flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#14532D] flex items-center gap-1.5">
              <Video className="w-3.5 h-3.5" />
              <span>
                {target.mode === 'work'
                  ? 'Book YouTube Link'
                  : target.mode === 'chapter'
                    ? 'Chapter YouTube Link'
                    : target.mode === 'playlist'
                      ? 'Series / Playlist YouTube Link'
                      : 'Video / Short YouTube Link'}
              </span>
            </div>
            <h2 className="font-display text-lg font-bold text-[#1C1917] truncate">
              {target.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close YouTube link editor"
            className="w-8 h-8 rounded-md border border-[#E6E1D6] bg-white text-[#57534E] hover:text-[#1C1917] flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#44403C]">
              {supportsPlaylist
                ? 'YouTube Video or Playlist Link (plays directly on Islam Script)'
                : 'YouTube Video or Shorts Link (plays directly on Islam Script)'}
            </label>
            <input
              type="text"
              value={linkInput}
              onChange={(e) => setLinkInput(e.target.value)}
              placeholder={
                supportsPlaylist
                  ? 'https://www.youtube.com/watch?v=... or playlist URL'
                  : 'https://www.youtube.com/watch?v=... or https://youtu.be/...'
              }
              className="w-full px-3.5 py-2.5 rounded-md bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917] focus:outline-none focus:border-[#14532D]"
            />
          </div>

          {preview && (
            <div className="aspect-video w-full rounded-lg overflow-hidden border border-[#E6E1D6] bg-black">
              <iframe
                src={preview.embedUrl}
                title={`Preview for ${target.title}`}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          )}

          {error && <p className="text-xs text-[#991B1B] font-medium">{error}</p>}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E6E1D6]">
            <div>
              {hasExisting && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void submitLink(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#FAF9F6] border border-[#E6E1D6] text-xs font-medium text-[#991B1B] hover:border-[#FECACA]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove Link</span>
                </button>
              )}
            </div>
            <div className="flex items-center gap-3 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-md bg-white border border-[#E6E1D6] text-xs font-medium text-[#44403C]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-md bg-[#14532D] text-white text-xs font-medium hover:bg-[#166534] disabled:opacity-60"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{busy ? 'Saving…' : 'Save YouTube Link'}</span>
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
