import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, Image as ImageIcon, Play, ArrowRight } from 'lucide-react';
import { Link } from '../lib/router.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { formatCount } from '../lib/format.ts';
import type {
  ChannelStats,
  ContinueItem,
  PlaylistItem,
  SectionItem,
  VideoItem,
  Work,
} from '../types/index.ts';
import { PlaylistCard, ShortCard, VideoCard, WorkCard } from '../components/Cards.tsx';
import { ShelfRow } from '../components/ShelfRow.tsx';
import { ShortModal } from '../components/ShortModal.tsx';
import {
  CoverEditorModal,
  DEFAULT_BOOK_COVER,
  type CoverModalTarget,
} from '../components/CoverEditorModal.tsx';

interface HomeData {
  channelStats: ChannelStats | null;
  catalogStats?: {
    totalWorks: number;
    totalSeries: number;
    totalAudioWorks: number;
  };
  sections: SectionItem[];
  featuredWorks: Work[];
  playlistsBySection: {
    quran: PlaylistItem[];
    hadith: PlaylistItem[];
    prophets: PlaylistItem[];
  };
  latestVideos: VideoItem[];
  latestShorts: VideoItem[];
  podcastSeries: PlaylistItem[];
  continueItems: ContinueItem[];
}

export function HomePage() {
  const { user } = useAuth();
  const [data, setData] = useState<HomeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeShort, setActiveShort] = useState<VideoItem | null>(null);
  const [coverTarget, setCoverTarget] = useState<CoverModalTarget | null>(null);
  const [coverNotice, setCoverNotice] = useState<string | null>(null);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterStatus, setNewsletterStatus] = useState<string | null>(null);

  const loadHome = useCallback(async () => {
    try {
      const res = await fetch('/api/home', { credentials: 'include' });
      const json = (await res.json()) as HomeData;
      setData(json);
    } catch (err) {
      console.error('Failed to load home:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHome();
  }, [loadHome, user?.id]);

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewsletterStatus(null);
    const res = await fetch('/api/newsletter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: newsletterEmail }),
    });
    const json = (await res.json()) as { message?: string; error?: string };
    if (res.ok) {
      setNewsletterStatus(json.message || 'Subscribed to Islam Script.');
      setNewsletterEmail('');
    } else {
      setNewsletterStatus(json.error || 'Could not subscribe.');
    }
  };

  const stats = data?.channelStats;
  const catalog = data?.catalogStats;
  const visibleSections = data?.sections ?? [];
  const isYtSynced = Boolean(stats && stats.syncSource === 'youtube_api');

  const isAdmin = user?.role === 'admin';

  const editWorkCover = isAdmin
    ? (w: Work) =>
        setCoverTarget({
          mode: 'single_work',
          id: w.id,
          title: w.titleEn,
          currentUrl: w.coverImage || DEFAULT_BOOK_COVER,
        })
    : undefined;

  const editPlaylistCover = isAdmin
    ? (p: PlaylistItem) =>
        setCoverTarget({
          mode: 'playlist',
          id: p.id,
          title: p.titleEn,
          currentUrl: p.coverImage || DEFAULT_BOOK_COVER,
        })
    : undefined;

  const renderSection = (sec: SectionItem) => {
    if (sec.slug === 'featured-works' && data?.featuredWorks.length) {
      return (
        <ShelfRow
          key={sec.id}
          titleEn={sec.titleEn}
          titleAr={sec.titleAr}
          viewAllTo="/library"
          headerAction={
            isAdmin ? (
              <button
                type="button"
                onClick={() =>
                  setCoverTarget({
                    mode: 'bulk_works',
                    title: 'All Books & Series',
                    currentUrl: data.featuredWorks[0]?.coverImage || DEFAULT_BOOK_COVER,
                  })
                }
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-[#14532D]/30 bg-white text-xs font-medium text-[#14532D] hover:border-[#14532D] transition-colors whitespace-nowrap"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>Apply Cover to All Books</span>
              </button>
            ) : undefined
          }
        >
          {data.featuredWorks.map((w) => (
            <WorkCard key={w.id} work={w} compact onEditCover={editWorkCover} />
          ))}
        </ShelfRow>
      );
    }
    if (sec.slug === 'quran' && data?.playlistsBySection.quran.length) {
      return (
        <ShelfRow key={sec.id} titleEn={sec.titleEn} titleAr={sec.titleAr} viewAllTo="/playlists">
          {data.playlistsBySection.quran.map((p) => (
            <PlaylistCard key={p.id} playlist={p} compact onEditCover={editPlaylistCover} />
          ))}
        </ShelfRow>
      );
    }
    if (sec.slug === 'hadith' && data?.playlistsBySection.hadith.length) {
      return (
        <ShelfRow key={sec.id} titleEn={sec.titleEn} titleAr={sec.titleAr} viewAllTo="/playlists">
          {data.playlistsBySection.hadith.map((p) => (
            <PlaylistCard key={p.id} playlist={p} compact onEditCover={editPlaylistCover} />
          ))}
        </ShelfRow>
      );
    }
    if (sec.slug === 'messengers-prophets' && data?.playlistsBySection.prophets.length) {
      return (
        <ShelfRow key={sec.id} titleEn={sec.titleEn} titleAr={sec.titleAr} viewAllTo="/playlists">
          {data.playlistsBySection.prophets.map((p) => (
            <PlaylistCard key={p.id} playlist={p} compact onEditCover={editPlaylistCover} />
          ))}
        </ShelfRow>
      );
    }
    if (sec.slug === 'latest-videos' && data?.latestVideos.length) {
      return (
        <ShelfRow key={sec.id} titleEn={sec.titleEn} titleAr={sec.titleAr} viewAllTo="/videos">
          {data.latestVideos.map((v) => (
            <VideoCard key={v.id} video={v} compact />
          ))}
        </ShelfRow>
      );
    }
    if (sec.slug === 'shorts' && data?.latestShorts.length) {
      return (
        <ShelfRow key={sec.id} titleEn={sec.titleEn} titleAr={sec.titleAr} viewAllTo="/shorts">
          {data.latestShorts.map((s) => (
            <ShortCard key={s.id} short={s} onSelect={setActiveShort} compact />
          ))}
        </ShelfRow>
      );
    }
    if (sec.slug === 'podcast-series' && data?.podcastSeries.length) {
      return (
        <ShelfRow key={sec.id} titleEn={sec.titleEn} titleAr={sec.titleAr} viewAllTo="/podcasts">
          {data.podcastSeries.map((p) => (
            <PlaylistCard key={p.id} playlist={p} compact onEditCover={editPlaylistCover} />
          ))}
        </ShelfRow>
      );
    }
    return null;
  };

  return (
    <div>
      {/* EDITORIAL HERO SECTION */}
      <section className="bg-white border-b border-[#E6E1D6]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
            <div className="text-xs font-medium tracking-[0.14em] uppercase text-[#8A652A]">
              Independent Digital Archive · Bilingual Editions
            </div>

            <div className="space-y-3">
              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.4rem] font-bold tracking-tight text-[#1C1917] text-balance leading-[1.08]">
                Islam Script
              </h1>
              <p className="font-display text-xl sm:text-2xl text-[#14532D] font-medium">
                Read. Listen. Reflect.
              </p>
            </div>

            <p className="font-serif-book text-lg text-[#57534E] italic">
              Illuminating Hearts and Minds Through Knowledge
            </p>

            <p className="text-sm sm:text-base text-[#44403C] max-w-[60ch] leading-relaxed">
              Carefully prepared English translations, complete audiobooks, and documentary presentations of the Qur&apos;an, tafsir, hadith, Islamic history, and classical scholarship—freely accessible to all.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/library"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-[#14532D] text-white font-medium text-sm hover:bg-[#166534] transition-colors whitespace-nowrap shadow-xs"
              >
                <BookOpen className="w-4 h-4" />
                <span>Explore the Library</span>
              </Link>

              <Link
                to="/listen"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-md bg-[#FAF9F6] border border-[#E6E1D6] text-[#1C1917] font-medium text-sm hover:border-[#B5ACA0] transition-colors whitespace-nowrap"
              >
                <Play className="w-4 h-4 text-[#14532D]" />
                <span>Listen &amp; Watch</span>
              </Link>

              <a
                href="https://www.youtube.com/@islamscript?sub_confirmation=1"
                target="_blank"
                rel="noreferrer"
                className="px-3 py-2 text-sm font-medium text-[#57534E] hover:text-[#14532D] transition-colors whitespace-nowrap"
              >
                Subscribe on YouTube
              </a>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col">
            <figure className="flex-1 flex flex-col rounded-xl overflow-hidden border border-[#E6E1D6] bg-[#FAF9F6] shadow-[0_14px_34px_-16px_rgba(28,25,23,0.18)]">
              <div className="flex-1 min-h-[260px] bg-[#F3EFE6] overflow-hidden">
                <img
                  src={stats?.bannerUrl || '/src/assets/images/hero_islamic_library_1797118773819.jpg'}
                  alt="Islam Script archival reading room and classical manuscript showcase"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    const fallback = '/src/assets/images/hero_islamic_library_1797118773819.jpg';
                    if (!e.currentTarget.src.endsWith(fallback)) {
                      e.currentTarget.src = fallback;
                    }
                  }}
                  className="w-full h-full object-cover"
                />
              </div>
              <figcaption className="px-4 py-2.5 border-t border-[#E6E1D6] bg-white text-xs text-[#78716C] flex items-center justify-between gap-2">
                <span className="font-serif-book italic">Classical Scholarship &amp; Audio Editions</span>
                <span className="text-[#14532D] font-medium">@islamscript</span>
              </figcaption>
            </figure>
          </div>
        </div>

        {/* Full-Width Curatorial Metrics & Utility Strip */}
        <div className="border-t border-[#E6E1D6] bg-[#FAF9F6]">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-4 grid grid-cols-2 md:grid-cols-4 gap-6 text-sm">
            <div>
              <span className="text-xs text-[#78716C] block">Library Works</span>
              <span className="font-display text-lg sm:text-xl font-semibold text-[#1C1917] tabular-nums">
                {catalog ? catalog.totalWorks : 0} Editions
              </span>
            </div>
            <div className="md:border-l md:border-[#E6E1D6] md:pl-6">
              <span className="text-xs text-[#78716C] block">Series &amp; Courses</span>
              <span className="font-display text-lg sm:text-xl font-semibold text-[#1C1917] tabular-nums">
                {catalog ? catalog.totalSeries : 0} Collections
              </span>
            </div>
            <div className="md:border-l md:border-[#E6E1D6] md:pl-6">
              <span className="text-xs text-[#78716C] block">
                {isYtSynced ? 'YouTube Subscribers' : 'YouTube Channel'}
              </span>
              <span className="font-display text-lg sm:text-xl font-semibold text-[#1C1917] tabular-nums">
                {isYtSynced && stats ? formatCount(stats.subscriberCount) : '@islamscript'}
              </span>
            </div>
            <div className="md:border-l md:border-[#E6E1D6] md:pl-6">
              <span className="text-xs text-[#78716C] block">
                {isYtSynced ? 'Channel Videos' : 'Archive Access'}
              </span>
              <span className="font-display text-lg sm:text-xl font-semibold text-[#1C1917] tabular-nums">
                {isYtSynced && stats ? `${formatCount(stats.videoCount)} Videos` : 'Free · EN / AR'}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* MAIN SHELVES */}
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-4">
        {coverNotice && (
          <div className="mt-4 p-3.5 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-sm text-[#065F46]">
            {coverNotice}
          </div>
        )}

        {loading && (
          <div className="py-16 text-center text-sm text-[#78716C]">
            Loading Islam Script catalog…
          </div>
        )}

        {/* Continue Reading / Listening (Logged-in Users) */}
        {user && data && data.continueItems.length > 0 && (
          <ShelfRow titleEn="Continue Reading & Listening" viewAllTo="/dashboard">
            {data.continueItems.map((item) => (
              <Link
                key={item.workId}
                to={`/library/${item.slug}/read/${item.chapterNumber}`}
                className="w-[260px] shrink-0 snap-start bg-white border border-[#E6E1D6] rounded-lg p-4 hover:border-[#B5ACA0] hover:shadow-sm transition-all flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="text-xs text-[#14532D] font-medium tabular-nums">
                    Chapter {item.chapterNumber} · {item.scrollPosition}% read
                  </div>
                  <h3 className="font-display text-base font-semibold text-[#1C1917] mt-1 line-clamp-2">
                    {item.titleEn}
                  </h3>
                  <p className="text-xs text-[#78716C] mt-1 line-clamp-1">{item.chapterTitleEn}</p>
                </div>
                <div className="w-full h-1.5 bg-[#E6E1D6] rounded overflow-hidden">
                  <div
                    className="h-full bg-[#14532D]"
                    style={{ width: `${Math.max(8, item.scrollPosition)}%` }}
                  />
                </div>
              </Link>
            ))}
          </ShelfRow>
        )}

        {/* Admin-ordered Home Shelves */}
        {visibleSections.map((sec) => renderSection(sec))}

        {/* CREATE FREE ACCOUNT & NEWSLETTER CTA */}
        <section className="my-12 bg-white border border-[#E6E1D6] rounded-xl p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-center">
          <div className="space-y-3">
            <div className="text-xs font-medium uppercase tracking-widest text-[#8A652A]">
              Personal Study Room
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C1917]">
              Create a Free Library Account
            </h2>
            <p className="text-sm sm:text-base text-[#57534E] leading-relaxed">
              Save works and podcast series to your bookshelf, bookmark passages, keep private study notes, and resume reading or listening anytime.
            </p>
            {!user && (
              <div className="pt-2 flex flex-wrap gap-3">
                <Link
                  to="/signup"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#14532D] text-white font-medium text-sm hover:bg-[#166534] transition-colors"
                >
                  <span>Create a free account</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/login"
                  className="px-5 py-2.5 rounded-md border border-[#E6E1D6] text-sm font-medium text-[#1C1917] hover:border-[#B5ACA0] transition-colors"
                >
                  Log In
                </Link>
              </div>
            )}
          </div>

          <form
            onSubmit={handleNewsletter}
            className="space-y-3.5 pt-6 lg:pt-0 border-t lg:border-t-0 lg:border-l border-[#E6E1D6] lg:pl-10"
          >
            <h3 className="font-display text-lg font-semibold text-[#1C1917]">
              Receive New Translations &amp; Audio Releases
            </h3>
            <p className="text-xs sm:text-sm text-[#78716C] leading-relaxed">
              Illuminating Hearts and Minds Through Knowledge — occasional updates when new works and series are published.
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="email"
                required
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder="you@example.com"
                aria-label="Email address for newsletter"
                className="flex-1 px-3.5 py-2.5 rounded-md bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917] placeholder-[#78716C] focus:outline-none focus:border-[#14532D]"
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-md bg-[#14532D] text-white text-sm font-medium hover:bg-[#166534] transition-colors whitespace-nowrap"
              >
                Subscribe
              </button>
            </div>
            {newsletterStatus && (
              <p className="text-xs text-[#14532D] font-medium" role="status">
                {newsletterStatus}
              </p>
            )}
          </form>
        </section>
      </div>

      <ShortModal short={activeShort} onClose={() => setActiveShort(null)} />
      <CoverEditorModal
        target={coverTarget}
        onClose={() => setCoverTarget(null)}
        onSaved={(_newUrl, message) => {
          setCoverNotice(message);
          void loadHome();
        }}
      />
    </div>
  );
}
