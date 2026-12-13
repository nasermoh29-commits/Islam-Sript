import { useEffect, useState } from 'react';
import { Link } from '../lib/router.tsx';
import { ShortCard } from '../components/Cards.tsx';
import { ShortModal } from '../components/ShortModal.tsx';
import type { VideoItem } from '../types/index.ts';

export function ShortsPage() {
  const [shorts, setShorts] = useState<VideoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeShort, setActiveShort] = useState<VideoItem | null>(null);

  useEffect(() => {
    fetch('/api/videos?type=short&sort=latest')
      .then((res) => res.json())
      .then((data: { videos: VideoItem[] }) => setShorts(data.videos || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 mb-8 border-b border-[#E6E1D6]">
        <div className="space-y-2">
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#1C1917]">Shorts</h1>
          <p className="text-sm sm:text-base text-[#57534E] max-w-2xl">
            Concise vertical reflections on Islamic theology, history, Qur&apos;anic verses, and classical thought.
          </p>
        </div>
        <Link to="/videos" className="text-sm font-medium text-[#57534E] hover:text-[#14532D]">
          ← All Videos
        </Link>
      </div>

      {loading ? (
        <div className="py-16 text-center text-sm text-[#78716C]">Loading Shorts…</div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {shorts.map((s) => (
            <ShortCard key={s.id} short={s} onSelect={setActiveShort} />
          ))}
        </div>
      )}

      <ShortModal short={activeShort} onClose={() => setActiveShort(null)} />
    </div>
  );
}
