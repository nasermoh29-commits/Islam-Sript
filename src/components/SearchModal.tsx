import { useEffect, useState } from 'react';
import { BookOpen, Film, ListVideo, Search, X } from 'lucide-react';
import { useRouter } from '../lib/router.tsx';
import { buildSearchFallback, fetchApiOrFallback } from '../lib/catalogFallback.ts';
import type { PlaylistItem, VideoItem, Work } from '../types/index.ts';

interface SearchResults {
  works: Work[];
  chapters: Array<{
    id: number;
    number: number;
    titleEn: string;
    titleAr: string | null;
    workSlug: string;
    workTitleEn: string;
  }>;
  videos: VideoItem[];
  playlists: PlaylistItem[];
}

export function SearchModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { navigate } = useRouter();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SearchResults>({
    works: [],
    chapters: [],
    videos: [],
    playlists: [],
  });

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults({ works: [], chapters: [], videos: [], playlists: [] });
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const data = await fetchApiOrFallback<SearchResults>(
          `/api/search?q=${encodeURIComponent(trimmed)}`,
          (catalog) => buildSearchFallback(catalog, trimmed),
        );
        setResults(data);
      } finally {
        setLoading(false);
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [query, open]);

  if (!open) return null;

  const go = (to: string) => {
    onClose();
    navigate(to);
  };

  const hasResults =
    results.works.length > 0 ||
    results.chapters.length > 0 ||
    results.videos.length > 0 ||
    results.playlists.length > 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-start justify-center pt-14 sm:pt-24 px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Global search"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white border border-[#E6E1D6] rounded-xl shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#E6E1D6]">
          <Search className="w-5 h-5 text-[#57534E] shrink-0" />
          <input
            type="search"
            autoFocus
            dir="auto"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search works, chapters, videos, or playlists (English & العربية)..."
            className="w-full bg-transparent text-[#1C1917] placeholder-[#78716C] text-sm sm:text-base focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="p-1.5 text-[#78716C] hover:text-[#1C1917]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="max-h-[65vh] overflow-y-auto p-4 space-y-5">
          {!query.trim() && (
            <p className="text-sm text-[#78716C] text-center py-6">
              Search in English or Arabic across classical works, chapter texts, videos, and playlists.
            </p>
          )}

          {loading && (
            <p className="text-sm text-[#14532D] text-center py-6">Searching Islam Script library…</p>
          )}

          {query.trim() && !loading && !hasResults && (
            <p className="text-sm text-[#78716C] text-center py-6">
              No matching entries found for &ldquo;{query}&rdquo;.
            </p>
          )}

          {results.works.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#78716C] mb-2">
                Library Works
              </h3>
              <div className="space-y-1">
                {results.works.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => go(`/library/${w.slug}`)}
                    className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg hover:bg-[#FAF9F6] text-left transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <BookOpen className="w-4 h-4 text-[#14532D] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#1C1917] truncate">{w.titleEn}</div>
                        {w.author && <div className="text-xs text-[#78716C] truncate">{w.author}</div>}
                      </div>
                    </div>
                    {w.titleAr && (
                      <span dir="rtl" lang="ar" className="font-arabic text-sm text-[#8A652A] shrink-0">
                        {w.titleAr}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {results.chapters.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#78716C] mb-2">
                Chapters
              </h3>
              <div className="space-y-1">
                {results.chapters.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => go(`/library/${c.workSlug}/read/${c.number}`)}
                    className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg hover:bg-[#FAF9F6] text-left transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#1C1917] truncate">{c.titleEn}</div>
                      <div className="text-xs text-[#78716C] truncate">{c.workTitleEn}</div>
                    </div>
                    {c.titleAr && (
                      <span dir="rtl" lang="ar" className="font-arabic text-sm text-[#8A652A] shrink-0">
                        {c.titleAr}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {results.videos.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#78716C] mb-2">
                Videos &amp; Shorts
              </h3>
              <div className="space-y-1">
                {results.videos.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => go(`/videos/${v.id}`)}
                    className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg hover:bg-[#FAF9F6] text-left transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Film className="w-4 h-4 text-[#14532D] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#1C1917] truncate">{v.title}</div>
                        <div className="text-xs text-[#78716C]">{v.category}</div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {results.playlists.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#78716C] mb-2">
                Podcasts &amp; Playlists
              </h3>
              <div className="space-y-1">
                {results.playlists.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() =>
                      go(p.isPodcast ? `/podcasts/${p.slug}` : `/playlists?focus=${p.slug}`)
                    }
                    className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg hover:bg-[#FAF9F6] text-left transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <ListVideo className="w-4 h-4 text-[#14532D] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#1C1917] truncate">{p.titleEn}</div>
                        <div className="text-xs text-[#78716C]">{p.category}</div>
                      </div>
                    </div>
                    {p.titleAr && (
                      <span dir="rtl" lang="ar" className="font-arabic text-sm text-[#8A652A] shrink-0">
                        {p.titleAr}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
