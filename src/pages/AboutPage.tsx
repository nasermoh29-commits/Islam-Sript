import { ExternalLink, Youtube } from 'lucide-react';
import { Link } from '../lib/router.tsx';

export function AboutPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="space-y-3 pb-6 border-b border-[#E6E1D6]">
        <div className="text-xs font-semibold uppercase tracking-widest text-[#8A652A]">
          About Islam Script
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#1C1917] text-balance">
          Illuminating Hearts and Minds Through Knowledge
        </h1>
        <p className="font-display text-lg text-[#14532D] font-medium">
          Islam Script: Read. Listen. Reflect.
        </p>
      </div>

      <article className="bg-white border border-[#E6E1D6] rounded-xl p-6 sm:p-10 space-y-5 font-serif-book text-base sm:text-lg text-[#332E29] leading-relaxed">
        <p>
          Islam Script is a digital library dedicated to making the intellectual and spiritual heritage of Islam accessible to English-speaking audiences. Explore carefully prepared English translations and audiobooks of the Qur&apos;an, tafsir, hadith, Islamic history, theology, spirituality, philosophy, and works by great scholars of the Islamic tradition.
        </p>
        <p>
          Our aim is to bring classical Islamic works to a wider audience while preserving the depth, beauty, and spirit of their original message. Many works are presented as complete audiobooks and reading editions, allowing you to listen, read, study, and reflect at your own pace.
        </p>
        <p>
          Islam Script is an independent educational project committed to making valuable Islamic knowledge freely accessible to all who seek to learn and reflect. Subscribe and join us as the library continues to grow.
        </p>
        <div className="pt-4 border-t border-[#E6E1D6] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm font-sans text-[#14532D]">
          <span className="font-display font-semibold">Islam Script: Read. Listen. Reflect.</span>
          <span className="text-[#78716C]">Founder: Muhammad Al-Amrani</span>
        </div>
      </article>

      <div className="flex flex-wrap gap-3">
        <Link
          to="/library"
          className="px-5 py-2.5 rounded-md bg-[#14532D] text-white font-medium text-sm hover:bg-[#166534] transition-colors"
        >
          Explore the Library
        </Link>
        <a
          href="https://www.youtube.com/@islamscript"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-white border border-[#E6E1D6] text-sm font-medium text-[#1C1917] hover:border-[#B8B0A0] transition-colors"
        >
          <Youtube className="w-4 h-4 text-[#14532D]" />
          <span>Visit @islamscript on YouTube</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </div>
  );
}
