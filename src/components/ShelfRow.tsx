import React, { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from '../lib/router.tsx';

export function ShelfRow({
  titleEn,
  titleAr,
  viewAllTo,
  headerAction,
  children,
}: {
  titleEn: string;
  titleAr?: string | null;
  viewAllTo?: string;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  const scrollBy = (direction: 'left' | 'right') => {
    const el = scrollerRef.current;
    if (!el) return;
    const distance = Math.max(320, el.clientWidth * 0.78);
    el.scrollBy({
      left: direction === 'left' ? -distance : distance,
      behavior: 'smooth',
    });
  };

  return (
    <section className="py-10 border-b border-[#E6E1D6] last:border-b-0">
      <div className="flex items-end justify-between gap-4 mb-6">
        <div className="min-w-0 flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#1C1917]">
            {titleEn}
          </h2>
          {titleAr && (
            <span dir="rtl" lang="ar" className="font-arabic text-lg text-[#8A652A]">
              {titleAr}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {headerAction}
          {viewAllTo && (
            <Link
              to={viewAllTo}
              className="text-xs sm:text-sm font-medium text-[#14532D] hover:underline mr-1 whitespace-nowrap"
            >
              View all
            </Link>
          )}
          <button
            type="button"
            onClick={() => scrollBy('left')}
            aria-label={`Scroll ${titleEn} left`}
            className="hidden md:inline-flex items-center justify-center w-8 h-8 rounded-md border border-[#E6E1D6] bg-white text-[#57534E] hover:border-[#1C1917] hover:text-[#1C1917] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D]"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollBy('right')}
            aria-label={`Scroll ${titleEn} right`}
            className="hidden md:inline-flex items-center justify-center w-8 h-8 rounded-md border border-[#E6E1D6] bg-white text-[#57534E] hover:border-[#1C1917] hover:text-[#1C1917] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D]"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div
        ref={scrollerRef}
        className="shelf-scroll flex gap-5 overflow-x-auto pb-3 snap-x snap-mandatory scroll-smooth"
      >
        {children}
      </div>
    </section>
  );
}
