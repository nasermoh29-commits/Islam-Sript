import React, { useEffect, useState } from 'react';
import { Check, RotateCcw, Upload, X } from 'lucide-react';
import { apiFetch } from '../lib/firebase.ts';
import { extractYouTubeThumbnailUrl } from '../lib/format.ts';
import { IslamScriptEmblem } from './GeometricDivider.tsx';
import { MediaImage } from './MediaImage.tsx';

export const DEFAULT_HERO_IMAGE = '/src/assets/images/hero_islamic_library_1797118773819.jpg';
export const DEFAULT_BOOK_COVER = 'https://i.ytimg.com/vi/pBrBTB6mShg/maxresdefault.jpg';

export const CURATED_PHOTOS = [
  { label: 'YouTube Book Cover', url: DEFAULT_BOOK_COVER },
  { label: 'Illuminated Cover', url: '/src/assets/images/cover_quran_illumination_1797118773707.jpg' },
  { label: 'Parchment Codex', url: '/src/assets/images/cover_hadith_parchment_1797118774663.jpg' },
  { label: 'Brass Astrolabe', url: '/src/assets/images/cover_history_astrolabe_1797118774661.jpg' },
  { label: 'Geometric Pattern', url: '/src/assets/images/cover_cosmos_geometry_1797118774735.jpg' },
  { label: 'Library Hall', url: DEFAULT_HERO_IMAGE },
];

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Could not read file.'));
    };
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.readAsDataURL(file);
  });
}

async function compressImageIfNeeded(file: File): Promise<string> {
  const rawDataUrl = await readFileAsDataUrl(file);
  const directSupported = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  const needsResize = !directSupported.includes(file.type) || file.size > 1.5 * 1024 * 1024;
  if (!needsResize || file.type === 'image/gif') {
    return rawDataUrl;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const maxDim = 1600;
        let width = img.naturalWidth || img.width || 512;
        let height = img.naturalHeight || img.height || 512;
        if (width > maxDim || height > maxDim) {
          const scale = Math.min(maxDim / width, maxDim / height);
          width = Math.max(1, Math.round(width * scale));
          height = Math.max(1, Math.round(height * scale));
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const preserveAlpha =
          file.type === 'image/png' ||
          file.type === 'image/webp' ||
          file.type === 'image/svg+xml' ||
          file.type === 'image/x-icon' ||
          file.type === 'image/vnd.microsoft.icon';
        if (preserveAlpha) {
          const pngUrl = canvas.toDataURL('image/png');
          if (pngUrl.length <= 4.5 * 1024 * 1024) {
            resolve(pngUrl);
            return;
          }
        }
        resolve(canvas.toDataURL('image/jpeg', 0.88));
      } catch {
        resolve(rawDataUrl);
      }
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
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

export async function uploadPhotoFile(file: File): Promise<string> {
  const dataUrl = await compressImageIfNeeded(file);
  const res = await apiFetch('/api/admin/upload-image', {
    method: 'POST',
    body: JSON.stringify({ dataUrl }),
  });
  const json = await parseJsonSafe<{ url?: string; error?: string }>(res);
  if (!res.ok || !json?.url) {
    throw new Error(
      json?.error ||
        (res.status === 401 || res.status === 403
          ? 'Please sign in as an administrator to upload photos.'
          : 'Could not upload photo.'),
    );
  }
  return json.url;
}

export interface CoverModalTarget {
  mode: 'single_work' | 'bulk_works' | 'playlist' | 'video' | 'hero' | 'logo';
  id?: number;
  title: string;
  currentUrl: string;
}

export function CoverEditorModal({
  target,
  onClose,
  onSaved,
}: {
  target: CoverModalTarget | null;
  onClose: () => void;
  onSaved: (newUrl: string, message: string) => void;
}) {
  const [urlInput, setUrlInput] = useState('');
  const [includePlaylists, setIncludePlaylists] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadedReady, setUploadedReady] = useState(false);

  useEffect(() => {
    if (!target) return;
    setUrlInput(
      target.currentUrl ||
        (target.mode === 'logo'
          ? ''
          : target.mode === 'hero'
            ? DEFAULT_HERO_IMAGE
            : DEFAULT_BOOK_COVER),
    );
    setIncludePlaylists(true);
    setError(null);
    setUploadedReady(false);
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

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    setUploadedReady(false);
    setBusy(true);
    try {
      const uploaded = await uploadPhotoFile(file);
      setUrlInput(uploaded);
      setUploadedReady(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not upload image.');
    } finally {
      setBusy(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const ytThumb = extractYouTubeThumbnailUrl(urlInput);
    const cleanUrl = ytThumb || urlInput.trim();
    if (!cleanUrl) {
      setError('Please upload an image or enter a valid photo or YouTube video URL.');
      return;
    }

    setError(null);
    setBusy(true);
    try {
      if (target.mode === 'logo') {
        const res = await apiFetch('/api/admin/site-photos', {
          method: 'PUT',
          body: JSON.stringify({ logoImage: cleanUrl }),
        });
        const json = await parseJsonSafe<{ error?: string }>(res);
        if (!res.ok) {
          setError(json?.error || 'Could not update site logo.');
          return;
        }
        onSaved(cleanUrl, 'Updated site logo.');
        onClose();
        return;
      }

      if (target.mode === 'hero') {
        const res = await apiFetch('/api/admin/site-photos', {
          method: 'PUT',
          body: JSON.stringify({ heroImage: cleanUrl }),
        });
        const json = await parseJsonSafe<{ error?: string }>(res);
        if (!res.ok) {
          setError(json?.error || 'Could not update homepage hero photo.');
          return;
        }
        onSaved(cleanUrl, 'Updated homepage hero photo.');
        onClose();
        return;
      }

      if (target.mode === 'bulk_works') {
        const res = await apiFetch('/api/admin/books/bulk-cover', {
          method: 'PUT',
          body: JSON.stringify({
            coverImage: cleanUrl,
            scope: includePlaylists ? 'all_catalog' : 'works',
          }),
        });
        const json = await parseJsonSafe<{
          error?: string;
          updatedWorksCount?: number;
          updatedPlaylistsCount?: number;
        }>(res);
        if (!res.ok) {
          setError(json?.error || 'Could not apply book cover.');
          return;
        }
        const msg = includePlaylists
          ? `Applied new cover to all ${json?.updatedWorksCount ?? 0} books and ${json?.updatedPlaylistsCount ?? 0} series.`
          : `Applied new cover to all ${json?.updatedWorksCount ?? 0} books.`;
        onSaved(cleanUrl, msg);
        onClose();
        return;
      }

      if (target.mode === 'single_work' && target.id) {
        const res = await apiFetch(`/api/admin/works/${target.id}`, {
          method: 'PUT',
          body: JSON.stringify({ coverImage: cleanUrl }),
        });
        const json = await parseJsonSafe<{ error?: string }>(res);
        if (!res.ok) {
          setError(json?.error || 'Could not update book cover.');
          return;
        }
        onSaved(cleanUrl, `Updated book cover for "${target.title}".`);
        onClose();
        return;
      }

      if (target.mode === 'playlist' && target.id) {
        const res = await apiFetch(`/api/admin/playlists/${target.id}`, {
          method: 'PUT',
          body: JSON.stringify({ coverImage: cleanUrl }),
        });
        const json = await parseJsonSafe<{ error?: string }>(res);
        if (!res.ok) {
          setError(json?.error || 'Could not update series cover.');
          return;
        }
        onSaved(cleanUrl, `Updated cover for "${target.title}".`);
        onClose();
        return;
      }

      if (target.mode === 'video' && target.id) {
        const res = await apiFetch(`/api/admin/videos/${target.id}`, {
          method: 'PUT',
          body: JSON.stringify({ thumbnail: cleanUrl }),
        });
        const json = await parseJsonSafe<{ error?: string }>(res);
        if (!res.ok) {
          setError(json?.error || 'Could not update thumbnail.');
          return;
        }
        onSaved(cleanUrl, `Updated thumbnail for "${target.title}".`);
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save photo right now.');
    } finally {
      setBusy(false);
    }
  };

  const handleResetLogo = async () => {
    setError(null);
    setBusy(true);
    try {
      const res = await apiFetch('/api/admin/site-photos', {
        method: 'PUT',
        body: JSON.stringify({ logoImage: '' }),
      });
      const json = await parseJsonSafe<{ error?: string }>(res);
      if (!res.ok) {
        setError(json?.error || 'Could not reset site logo.');
        return;
      }
      onSaved('', 'Site logo reset to default emblem.');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset site logo right now.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Change cover for ${target.title}`}
      onClick={onClose}
    >
      <form
        onSubmit={handleSave}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-white border border-[#E6E1D6] rounded-xl shadow-2xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-[#E6E1D6] bg-[#FAF9F6] flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#14532D]">
              {target.mode === 'logo'
                ? 'Change Site Logo'
                : target.mode === 'hero'
                  ? 'Change Homepage Photo'
                  : target.mode === 'bulk_works'
                    ? 'Apply Cover to All Books'
                    : target.mode === 'single_work'
                      ? 'Change Book Cover'
                      : target.mode === 'playlist'
                        ? 'Change Series Cover'
                        : 'Change Video Thumbnail'}
            </div>
            <h2 className="font-display text-lg font-bold text-[#1C1917] truncate">
              {target.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cover editor"
            className="w-8 h-8 rounded-md border border-[#E6E1D6] bg-white text-[#57534E] hover:text-[#1C1917] flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-[130px_1fr] gap-5 items-start">
            {target.mode === 'logo' ? (
              <div className="w-[130px] mx-auto sm:mx-0 aspect-square rounded-lg overflow-hidden border border-[#E6E1D6] bg-[#FAF9F6] flex items-center justify-center p-3">
                {urlInput.trim() ? (
                  <MediaImage
                    src={urlInput}
                    alt={target.title}
                    fallbackTitle={target.title}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <IslamScriptEmblem size={64} srcOverride={null} />
                )}
              </div>
            ) : (
              <div className="w-[130px] mx-auto sm:mx-0 aspect-[3/4] rounded-lg overflow-hidden border border-[#E6E1D6] bg-[#F3EFE6]">
                <MediaImage
                  src={urlInput}
                  alt={target.title}
                  fallbackTitle={target.title}
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#FAF9F6] border border-[#E6E1D6] text-xs font-medium text-[#1C1917] hover:border-[#14532D] cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-[#14532D]" />
                  <span>{busy ? 'Uploading…' : 'Upload Photo from Device'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleUpload}
                    disabled={busy}
                    className="sr-only"
                  />
                </label>
                <span className="text-xs text-[#78716C]">JPG, PNG, WebP, GIF</span>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#57534E]">
                  Or paste an image URL, uploaded path, or YouTube video link
                </label>
                <input
                  type="text"
                  required
                  value={urlInput}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    const ytThumb = extractYouTubeThumbnailUrl(nextVal);
                    setUrlInput(ytThumb || nextVal);
                  }}
                  placeholder="https://... or YouTube video link"
                  className="w-full px-3.5 py-2 rounded-md bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917]"
                />
              </div>

              {target.mode !== 'logo' && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {CURATED_PHOTOS.map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() => setUrlInput(preset.url)}
                      className={`px-2.5 py-1 rounded text-xs border transition-colors ${
                        urlInput === preset.url
                          ? 'bg-[#14532D] text-white border-[#14532D]'
                          : 'bg-white text-[#44403C] border-[#E6E1D6] hover:border-[#B5ACA0]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              )}

              {uploadedReady && (
                <p className="text-xs font-medium text-[#14532D]">
                  Image uploaded — click {target.mode === 'logo' ? 'Save Logo' : 'Save Photo'} below to apply.
                </p>
              )}
            </div>
          </div>

          {target.mode === 'bulk_works' && (
            <div className="p-3 rounded-lg bg-[#FAF9F6] border border-[#E6E1D6] space-y-2 text-xs text-[#44403C]">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="radio"
                  name="bulk-cover-scope"
                  checked={includePlaylists}
                  onChange={() => setIncludePlaylists(true)}
                  className="accent-[#14532D]"
                />
                <span>
                  <strong className="text-[#1C1917]">All books &amp; series across the site</strong>{' '}
                  (Library books, Home shelves, Playlists, Courses &amp; Podcasts)
                </span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="radio"
                  name="bulk-cover-scope"
                  checked={!includePlaylists}
                  onChange={() => setIncludePlaylists(false)}
                  className="accent-[#14532D]"
                />
                <span>Library books only (exclude Playlists &amp; Podcast series)</span>
              </label>
            </div>
          )}

          {error && <p className="text-xs text-[#991B1B] font-medium">{error}</p>}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E6E1D6]">
            <div>
              {target.mode === 'logo' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleResetLogo}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#FAF9F6] border border-[#E6E1D6] text-xs font-medium text-[#44403C] hover:border-[#B5ACA0]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset to Default Emblem</span>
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
                <span>
                  {target.mode === 'bulk_works'
                    ? 'Apply to All Books'
                    : target.mode === 'logo'
                      ? 'Save Logo'
                      : 'Save Photo'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
