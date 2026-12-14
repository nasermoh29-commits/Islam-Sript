import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { Link } from '../lib/router.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { ShortCard } from '../components/Cards.tsx';
import { ShortModal } from '../components/ShortModal.tsx';
import { AddVideosModal } from '../components/AdminCreateModals.tsx';
import {
  CoverEditorModal,
  DEFAULT_BOOK_COVER,
  type CoverModalTarget,
} from '../components/CoverEditorModal.tsx';
import {
  YouTubeLinkEditorModal,
  type YouTubeModalTarget,
} from '../components/YouTubeLinkEditorModal.tsx';
import { buildVideosFallback, fetchApiOrFallback } from '../lib/catalogFallback.ts';
import type { VideoItem } from '../types/index.ts';

export function ShortsPage() {
  const { user } = useAuth();
  const [shorts, setShorts] = useState<VideoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeShort, setActiveShort] = useState<VideoItem | null>(null);
  const [coverTarget, setCoverTarget] = useState<CoverModalTarget | null>(null);
  const [ytTarget, setYtTarget] = useState<YouTubeModalTarget | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    fetchApiOrFallback<{ videos: VideoItem[] }>(
      '/api/videos?type=short&sort=latest',
      (catalog) => buildVideosFallback(catalog, { type: 'short', sort: 'latest' }),
    )
      .then((data) => setShorts(data.videos || []))
      .finally(() => setLoading(false));
  }, []);

  const isAdmin = user?.role === 'admin';

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 mb-8 border-b border-[#E6E1D6]">
        <div className="space-y-2">
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#1C1917]">Shorts</h1>
          <p className="text-sm sm:text-base text-[#57534E] max-w-2xl">
            Concise vertical reflections on Islamic theology, history, Qur&apos;anic verses, and classical thought.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {isAdmin && (
            <button
              type="button"
              onClick={() => setAddModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#14532D] text-white text-xs font-medium hover:bg-[#166534] transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Short / Multi-Links</span>
            </button>
          )}
          <Link to="/videos" className="text-sm font-medium text-[#57534E] hover:text-[#14532D]">
            ← All Videos
          </Link>
        </div>
      </div>

      {notice && (
        <div className="mb-6 p-3.5 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-sm text-[#065F46]">
          {notice}
        </div>
      )}

      {loading ? (
        <div className="py-16 text-center text-sm text-[#78716C]">Loading Shorts…</div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {shorts.map((s) => (
            <ShortCard
              key={s.id}
              short={s}
              onSelect={setActiveShort}
              onEditCover={
                isAdmin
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
                isAdmin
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
      )}

      <ShortModal
        short={activeShort}
        onClose={() => setActiveShort(null)}
        onEditCover={
          isAdmin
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
          isAdmin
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

      <CoverEditorModal
        target={coverTarget}
        onClose={() => setCoverTarget(null)}
        onSaved={(newUrl, message) => {
          setNotice(message);
          if (coverTarget?.id) {
            const targetId = coverTarget.id;
            setShorts((prev) =>
              prev.map((s) => (s.id === targetId ? { ...s, thumbnail: newUrl } : s)),
            );
            setActiveShort((prev) =>
              prev && prev.id === targetId ? { ...prev, thumbnail: newUrl } : prev,
            );
          }
        }}
      />

      <YouTubeLinkEditorModal
        target={ytTarget}
        onClose={() => setYtTarget(null)}
        onSaved={(newStoredValue, message) => {
          setNotice(message);
          if (ytTarget?.id) {
            const targetId = ytTarget.id;
            setShorts((prev) =>
              prev.map((s) =>
                s.id === targetId ? { ...s, youtubeVideoId: newStoredValue || '' } : s,
              ),
            );
            setActiveShort((prev) =>
              prev && prev.id === targetId
                ? { ...prev, youtubeVideoId: newStoredValue || '' }
                : prev,
            );
          }
        }}
      />

      <AddVideosModal
        open={addModalOpen}
        defaultType="short"
        onClose={() => setAddModalOpen(false)}
        onAdded={(added, message) => {
          setNotice(message);
          const matching = added.filter((v) => v.type === 'short');
          if (matching.length > 0) {
            setShorts((prev) => [...matching, ...prev]);
          }
        }}
      />
    </div>
  );
}
