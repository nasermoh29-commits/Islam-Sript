import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { Link } from '../lib/router.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { VideoCard } from '../components/Cards.tsx';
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

const SORTS = [
  { key: 'latest', label: 'Latest' },
  { key: 'popular', label: 'Popular' },
  { key: 'oldest', label: 'Oldest' },
] as const;

const CATEGORIES = [
  'All',
  'Battles & History',
  'Geopolitics',
  "Qur'an",
  'Hadith',
  'Scholars',
  'Philosophy',
  'Science',
];

export function VideosPage() {
  const { user } = useAuth();
  const [sort, setSort] = useState<'latest' | 'popular' | 'oldest'>('latest');
  const [category, setCategory] = useState('All');
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [watchedIds, setWatchedIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [coverTarget, setCoverTarget] = useState<CoverModalTarget | null>(null);
  const [ytTarget, setYtTarget] = useState<YouTubeModalTarget | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams({ sort, type: 'video' });
    if (category !== 'All') params.set('category', category);

    fetchApiOrFallback<{ videos: VideoItem[]; watchedVideoIds: number[] }>(
      `/api/videos?${params.toString()}`,
      (catalog) => buildVideosFallback(catalog, { type: 'video', sort, category }),
      { useAuth: true },
    )
      .then((data) => {
        if (active) {
          setVideos(data.videos || []);
          setWatchedIds(data.watchedVideoIds || []);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [sort, category]);

  const isAdmin = user?.role === 'admin';

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 mb-8 border-b border-[#E6E1D6]">
        <div className="space-y-2">
          <div className="text-xs font-medium tracking-[0.14em] uppercase text-[#8A652A]">
            Film &amp; Lecture Archive
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#1C1917] text-balance">
            Videos &amp; Documentaries
          </h1>
          <p className="text-sm sm:text-base text-[#57534E] max-w-2xl leading-relaxed">
            Historical documentary films, animated geopolitical map explainers, and scholarly video series from Islam Script.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm font-medium text-[#57534E]">
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => setAddModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#14532D] text-white text-xs font-medium hover:bg-[#166534] transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Video / Multi-Links</span>
              </button>
              <Link to="/admin" className="text-xs font-semibold text-[#14532D] hover:underline">
                Manage All in Admin Studio →
              </Link>
            </>
          )}
          <Link to="/shorts" className="hover:text-[#14532D] transition-colors">
            View Shorts →
          </Link>
        </div>
      </div>

      {notice && (
        <div className="mb-6 p-3.5 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-sm text-[#065F46]">
          {notice}
        </div>
      )}

      {/* Sort & Category Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8 bg-white border border-[#E6E1D6] rounded-xl p-4">
        <div className="flex items-center gap-1.5">
          {SORTS.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => setSort(s.key)}
              className={`px-3.5 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                sort === s.key
                  ? 'bg-[#14532D] text-white'
                  : 'bg-[#FAF9F6] border border-[#E6E1D6] text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                category === cat
                  ? 'bg-[#14532D]/10 text-[#14532D] border border-[#14532D]/30 font-semibold'
                  : 'bg-[#FAF9F6] border border-[#E6E1D6] text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="py-16 text-center text-sm text-[#78716C]">Loading videos…</div>
      ) : videos.length === 0 ? (
        <div className="py-16 text-center text-sm text-[#78716C] bg-white border border-[#E6E1D6] rounded-xl">
          No videos found in this category.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {videos.map((v) => (
            <VideoCard
              key={v.id}
              video={v}
              isWatched={watchedIds.includes(v.id)}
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

      <CoverEditorModal
        target={coverTarget}
        onClose={() => setCoverTarget(null)}
        onSaved={(newUrl, message) => {
          setNotice(message);
          if (coverTarget?.id) {
            setVideos((prev) =>
              prev.map((v) => (v.id === coverTarget.id ? { ...v, thumbnail: newUrl } : v)),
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
            setVideos((prev) =>
              prev.map((v) =>
                v.id === ytTarget.id ? { ...v, youtubeVideoId: newStoredValue || '' } : v,
              ),
            );
          }
        }}
      />

      <AddVideosModal
        open={addModalOpen}
        defaultType="video"
        defaultCategory={category !== 'All' ? category : 'Battles & History'}
        onClose={() => setAddModalOpen(false)}
        onAdded={(added, message) => {
          setNotice(message);
          if (added.length > 0) {
            const matching = added.filter(
              (v) => v.type === 'video' && (category === 'All' || v.category === category),
            );
            if (matching.length > 0) {
              setVideos((prev) => [...matching, ...prev]);
            }
          }
        }}
      />
    </div>
  );
}
