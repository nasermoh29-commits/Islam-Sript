import { useEffect, useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { Link } from '../lib/router.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { PlaylistCard } from '../components/Cards.tsx';
import {
  CoverEditorModal,
  DEFAULT_BOOK_COVER,
  type CoverModalTarget,
} from '../components/CoverEditorModal.tsx';
import type { PlaylistItem } from '../types/index.ts';

export function PlaylistsPage({ coursesOnly = false }: { coursesOnly?: boolean }) {
  const { user } = useAuth();
  const [items, setItems] = useState<PlaylistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [coverTarget, setCoverTarget] = useState<CoverModalTarget | null>(null);
  const [coverNotice, setCoverNotice] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/playlists?courses=${coursesOnly ? 'true' : 'false'}`)
      .then((res) => res.json())
      .then((data: { playlists: PlaylistItem[] }) => setItems(data.playlists || []))
      .finally(() => setLoading(false));
  }, [coursesOnly]);

  const grouped = items.reduce<Record<string, PlaylistItem[]>>((acc, pl) => {
    const key = pl.category || 'General';
    if (!acc[key]) acc[key] = [];
    acc[key]!.push(pl);
    return acc;
  }, {});

  const isAdmin = user?.role === 'admin';

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[#E6E1D6]">
        <div className="space-y-2">
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#1C1917]">
            {coursesOnly ? 'Structured Courses' : 'Playlists'}
          </h1>
          <p className="text-sm sm:text-base text-[#57534E] max-w-2xl">
            {coursesOnly
              ? 'Structured multi-part study tracks in Qur’an, Tafsir, Hadith, and prophetic history synced from Islam Script.'
              : 'Complete collections organized across Qur’an, Hadith, Messengers & Prophets, Scholars, and History.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-sm font-medium text-[#57534E]">
          {isAdmin && (
            <button
              type="button"
              onClick={() =>
                setCoverTarget({
                  mode: 'bulk_works',
                  title: 'All Books & Series',
                  currentUrl: items[0]?.coverImage || DEFAULT_BOOK_COVER,
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-white border border-[#14532D]/30 text-xs font-medium text-[#14532D] hover:border-[#14532D] transition-colors"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Apply Cover to All Books &amp; Series</span>
            </button>
          )}
          <Link
            to={coursesOnly ? '/playlists' : '/courses'}
            className="hover:text-[#14532D] transition-colors"
          >
            {coursesOnly ? 'All Playlists' : 'Structured Courses'}
          </Link>
        </div>
      </div>

      {coverNotice && (
        <div className="p-3.5 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-sm text-[#065F46]">
          {coverNotice}
        </div>
      )}

      {loading ? (
        <div className="py-16 text-center text-sm text-[#78716C]">Loading collections…</div>
      ) : (
        <div className="space-y-10">
          {Object.entries(grouped).map(([category, groupItems]) => (
            <section key={category} className="space-y-4">
              <div className="flex items-baseline justify-between border-b border-[#E6E1D6] pb-2">
                <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#1C1917]">
                  {category}
                </h2>
                <span className="text-xs text-[#78716C] tabular-nums">
                  {groupItems.length} {groupItems.length === 1 ? 'collection' : 'collections'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                {groupItems.map((pl) => (
                  <PlaylistCard
                    key={pl.id}
                    playlist={pl}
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
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <CoverEditorModal
        target={coverTarget}
        onClose={() => setCoverTarget(null)}
        onSaved={(newUrl, message) => {
          if (coverTarget?.mode === 'bulk_works') {
            setItems((prev) => prev.map((item) => ({ ...item, coverImage: newUrl })));
          } else if (coverTarget?.mode === 'playlist' && coverTarget.id) {
            const targetId = coverTarget.id;
            setItems((prev) =>
              prev.map((item) => (item.id === targetId ? { ...item, coverImage: newUrl } : item)),
            );
          }
          setCoverNotice(message);
        }}
      />
    </div>
  );
}
