import { useEffect, useState } from 'react';
import { Image as ImageIcon, Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { PlaylistCard } from '../components/Cards.tsx';
import { CreatePlaylistModal } from '../components/AdminCreateModals.tsx';
import { fetchApiOrFallback } from '../lib/catalogFallback.ts';
import {
  CoverEditorModal,
  DEFAULT_BOOK_COVER,
  type CoverModalTarget,
} from '../components/CoverEditorModal.tsx';
import {
  YouTubeLinkEditorModal,
  type YouTubeModalTarget,
} from '../components/YouTubeLinkEditorModal.tsx';
import type { PlaylistItem } from '../types/index.ts';

const PODCAST_CATEGORIES = [
  'All',
  "Qur'an & Tafsir",
  'Scholars & Thought',
  'Hadith & Fiqh',
  'Philosophy & Human Nature',
  'Sufism',
  'History & Geopolitics',
  'Comparative Religion',
  'Science & Cosmos',
];

export function PodcastsPage() {
  const { user } = useAuth();
  const [series, setSeries] = useState<PlaylistItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [loading, setLoading] = useState(true);
  const [coverTarget, setCoverTarget] = useState<CoverModalTarget | null>(null);
  const [ytTarget, setYtTarget] = useState<YouTubeModalTarget | null>(null);
  const [createPlOpen, setCreatePlOpen] = useState(false);
  const [coverNotice, setCoverNotice] = useState<string | null>(null);

  useEffect(() => {
    fetchApiOrFallback<{ series: PlaylistItem[] }>('/api/podcasts', (catalog) => ({
      series: catalog.playlists.filter((p) => p.isPodcast),
    }))
      .then((data) => setSeries(data.series || []))
      .finally(() => setLoading(false));
  }, []);

  const categoriesToShow =
    selectedCategory === 'All'
      ? PODCAST_CATEGORIES.filter((c) => c !== 'All')
      : [selectedCategory];

  const isAdmin = user?.role === 'admin';

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[#E6E1D6]">
        <div className="space-y-2">
          <div className="text-xs font-medium tracking-[0.14em] uppercase text-[#8A652A]">
            Spoken &amp; Lecture Series
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#1C1917] text-balance">
            Podcast Series
          </h1>
          <p className="text-sm sm:text-base text-[#57534E] max-w-2xl leading-relaxed">
            Dedicated audio and video series exploring the Qur&apos;an, great scholars of the tradition, hadith, philosophy, Sufism, history, and the cosmos.
          </p>
        </div>
        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setCreatePlOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#14532D] text-white text-xs font-medium hover:bg-[#166534] transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Podcast Series</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setCoverTarget({
                  mode: 'bulk_works',
                  title: 'All Books & Series',
                  currentUrl: series[0]?.coverImage || DEFAULT_BOOK_COVER,
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-white border border-[#14532D]/30 text-xs font-medium text-[#14532D] hover:border-[#14532D] transition-colors"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Apply Cover to All Books &amp; Series</span>
            </button>
          </div>
        )}
      </div>

      {coverNotice && (
        <div className="p-3.5 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-sm text-[#065F46]">
          {coverNotice}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {PODCAST_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`px-3.5 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              selectedCategory === cat
                ? 'bg-[#14532D] text-white'
                : 'bg-white border border-[#E6E1D6] text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="py-16 text-center text-sm text-[#78716C]">Loading podcast series…</div>
      ) : (
        <div className="space-y-10">
          {categoriesToShow.map((cat) => {
            const items = series.filter((s) => s.category === cat);
            if (items.length === 0) return null;
            return (
              <section key={cat} className="space-y-4">
                <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#1C1917] border-b border-[#E6E1D6] pb-2">
                  {cat}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                  {items.map((item) => (
                    <PlaylistCard
                      key={item.id}
                      playlist={item}
                      onEditCover={
                        isAdmin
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
                        isAdmin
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
                </div>
              </section>
            );
          })}
        </div>
      )}

      <CoverEditorModal
        target={coverTarget}
        onClose={() => setCoverTarget(null)}
        onSaved={(newUrl, message) => {
          if (coverTarget?.mode === 'bulk_works') {
            setSeries((prev) => prev.map((item) => ({ ...item, coverImage: newUrl })));
          } else if (coverTarget?.mode === 'playlist' && coverTarget.id) {
            const targetId = coverTarget.id;
            setSeries((prev) =>
              prev.map((item) => (item.id === targetId ? { ...item, coverImage: newUrl } : item)),
            );
          }
          setCoverNotice(message);
        }}
      />

      <YouTubeLinkEditorModal
        target={ytTarget}
        onClose={() => setYtTarget(null)}
        onSaved={(newStoredValue, message) => {
          if (ytTarget?.id) {
            const targetId = ytTarget.id;
            setSeries((prev) =>
              prev.map((item) =>
                item.id === targetId ? { ...item, youtubePlaylistId: newStoredValue || '' } : item,
              ),
            );
          }
          setCoverNotice(message);
        }}
      />

      <CreatePlaylistModal
        open={createPlOpen}
        defaultKind="podcast"
        onClose={() => setCreatePlOpen(false)}
        onCreated={(playlist, message) => {
          setCoverNotice(message);
          if (playlist.isPodcast) {
            setSeries((prev) => [playlist, ...prev]);
          }
        }}
      />
    </div>
  );
}
