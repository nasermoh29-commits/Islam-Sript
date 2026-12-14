import { useEffect, useState } from 'react';
import { Image as ImageIcon, Search } from 'lucide-react';
import { Link } from '../lib/router.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { WorkCard } from '../components/Cards.tsx';
import { buildLibraryFallback, fetchApiOrFallback } from '../lib/catalogFallback.ts';
import {
  CoverEditorModal,
  DEFAULT_BOOK_COVER,
  type CoverModalTarget,
} from '../components/CoverEditorModal.tsx';
import {
  YouTubeLinkEditorModal,
  type YouTubeModalTarget,
} from '../components/YouTubeLinkEditorModal.tsx';
import type { Work } from '../types/index.ts';

const CATEGORIES = [
  'All',
  "Qur'an",
  'Tafsir',
  'Hadith',
  'History',
  'Theology',
  'Spirituality & Sufism',
  'Philosophy',
  "Scholars' Works",
  'Science & Cosmos',
];

const FORMATS = [
  { key: 'all', label: 'All Formats' },
  { key: 'read', label: 'Reading Edition' },
  { key: 'listen', label: 'Audiobook' },
  { key: 'watch', label: 'Video' },
];

export function LibraryPage() {
  const { user } = useAuth();
  const [works, setWorks] = useState<Work[]>([]);
  const [authors, setAuthors] = useState<string[]>([]);
  const [category, setCategory] = useState('All');
  const [author, setAuthor] = useState('All');
  const [format, setFormat] = useState('all');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [coverTarget, setCoverTarget] = useState<CoverModalTarget | null>(null);
  const [youtubeTarget, setYoutubeTarget] = useState<YouTubeModalTarget | null>(null);
  const [coverNotice, setCoverNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams();
    if (category !== 'All') params.set('category', category);
    if (author !== 'All') params.set('author', author);
    if (format !== 'all') params.set('format', format);
    if (query.trim()) params.set('q', query.trim());

    fetchApiOrFallback<{ works: Work[]; authors: string[] }>(
      `/api/library?${params.toString()}`,
      (catalog) => buildLibraryFallback(catalog, { category, author, format, q: query }),
    )
      .then((data) => {
        if (active) {
          setWorks(data.works || []);
          setAuthors(data.authors || []);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [category, author, format, query]);

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 mb-8 border-b border-[#E6E1D6]">
        <div className="space-y-2">
          <div className="text-xs font-medium tracking-[0.14em] uppercase text-[#8A652A]">
            Digital Archive
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#1C1917] text-balance">
            Islam Script Library
          </h1>
          <p className="text-sm sm:text-base text-[#57534E] max-w-2xl leading-relaxed">
            Browse classical works, English translations, complete reading editions, and embedded video &amp; audio presentations.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-sm font-medium text-[#57534E]">
          {user?.role === 'admin' && (
            <button
              type="button"
              onClick={() =>
                setCoverTarget({
                  mode: 'bulk_works',
                  title: `All Books (${works.length})`,
                  currentUrl: works[0]?.coverImage || DEFAULT_BOOK_COVER,
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-white border border-[#14532D]/30 text-xs font-medium text-[#14532D] hover:border-[#14532D] transition-colors"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Apply Cover to All Books</span>
            </button>
          )}
          <Link to="/playlists" className="hover:text-[#14532D] transition-colors">
            Playlists
          </Link>
          <Link to="/courses" className="hover:text-[#14532D] transition-colors">
            Courses
          </Link>
        </div>
      </div>

      {coverNotice && (
        <div className="mb-6 p-3.5 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-sm text-[#065F46]">
          {coverNotice}
        </div>
      )}

      {/* Search & Controls */}
      <div className="space-y-4 mb-8 bg-white border border-[#E6E1D6] rounded-xl p-5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="relative md:col-span-1">
            <Search className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              dir="auto"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter by title or author..."
              className="w-full pl-10 pr-3.5 py-2.5 rounded-md bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917] placeholder-[#78716C] focus:outline-none focus:border-[#14532D]"
            />
          </div>

          <div>
            <label className="sr-only" htmlFor="author-filter">
              Filter by Author
            </label>
            <select
              id="author-filter"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-md bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917] focus:outline-none focus:border-[#14532D]"
            >
              <option value="All">All Authors</option>
              {authors.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {FORMATS.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setFormat(f.key)}
                className={`px-3 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  format === f.key
                    ? 'bg-[#14532D] text-white'
                    : 'bg-[#FAF9F6] border border-[#E6E1D6] text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-3 border-t border-[#E6E1D6]">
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

      {/* Results Grid */}
      {loading ? (
        <div className="py-16 text-center text-sm text-[#78716C]">Loading works…</div>
      ) : works.length === 0 ? (
        <div className="py-16 text-center bg-white border border-[#E6E1D6] rounded-xl">
          <p className="text-base text-[#1C1917]">No works match your current filters.</p>
          <button
            type="button"
            onClick={() => {
              setCategory('All');
              setAuthor('All');
              setFormat('all');
              setQuery('');
            }}
            className="mt-4 px-4 py-2 rounded-md border border-[#E6E1D6] text-xs font-medium text-[#14532D] hover:border-[#14532D]"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {works.map((w) => (
            <WorkCard
              key={w.id}
              work={w}
              onEditCover={
                user?.role === 'admin'
                  ? (targetWork) =>
                      setCoverTarget({
                        mode: 'single_work',
                        id: targetWork.id,
                        title: targetWork.titleEn,
                        currentUrl: targetWork.coverImage || DEFAULT_BOOK_COVER,
                      })
                  : undefined
              }
              onEditYouTube={
                user?.role === 'admin'
                  ? (targetWork) =>
                      setYoutubeTarget({
                        mode: 'work',
                        id: targetWork.id,
                        title: targetWork.titleEn,
                        currentValue: targetWork.youtubePlaylistId,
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
          if (coverTarget?.mode === 'bulk_works') {
            setWorks((prev) => prev.map((item) => ({ ...item, coverImage: newUrl })));
          } else if (coverTarget?.mode === 'single_work' && coverTarget.id) {
            const targetId = coverTarget.id;
            setWorks((prev) =>
              prev.map((item) => (item.id === targetId ? { ...item, coverImage: newUrl } : item)),
            );
          }
          setCoverNotice(message);
        }}
      />
      <YouTubeLinkEditorModal
        target={youtubeTarget}
        onClose={() => setYoutubeTarget(null)}
        onSaved={(newStoredValue, message) => {
          if (youtubeTarget?.id) {
            const targetId = youtubeTarget.id;
            setWorks((prev) =>
              prev.map((item) =>
                item.id === targetId
                  ? {
                      ...item,
                      youtubePlaylistId: newStoredValue,
                      hasVideo: Boolean(newStoredValue) || item.hasVideo,
                    }
                  : item,
              ),
            );
          }
          setCoverNotice(message);
        }}
      />
    </div>
  );
}
