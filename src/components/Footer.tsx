import { Link } from '../lib/router.tsx';
import { IslamScriptEmblem } from './GeometricDivider.tsx';

export function Footer() {
  return (
    <footer className="mt-20 border-t border-[#E6E1D6] bg-[#F3EFE6] text-[#57534E]">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-14">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
          <div className="md:col-span-2 space-y-3">
            <div className="inline-flex items-center gap-2.5 font-display text-xl font-bold text-[#1C1917]">
              <IslamScriptEmblem size={22} />
              <span>Islam Script</span>
            </div>
            <p className="text-sm font-medium text-[#14532D]">
              Islam Script: Read. Listen. Reflect.
            </p>
            <p className="text-sm text-[#57534E] max-w-md leading-relaxed">
              Illuminating Hearts and Minds Through Knowledge. An independent digital library dedicated to making the intellectual and spiritual heritage of Islam freely accessible.
            </p>
            <p className="text-xs text-[#78716C]">
              Contact:{' '}
              <a
                href="mailto:mohammedalamrani@gmail.com"
                className="text-[#1C1917] hover:text-[#14532D] underline"
              >
                mohammedalamrani@gmail.com
              </a>
            </p>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#1C1917]">
              Library
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to="/library" className="hover:text-[#1C1917] transition-colors">
                  Digital Library
                </Link>
              </li>
              <li>
                <Link to="/listen" className="hover:text-[#1C1917] transition-colors">
                  Audiobooks &amp; Qur&apos;an Audio
                </Link>
              </li>
              <li>
                <Link to="/podcasts" className="hover:text-[#1C1917] transition-colors">
                  Podcast Series
                </Link>
              </li>
              <li>
                <Link to="/videos" className="hover:text-[#1C1917] transition-colors">
                  Videos &amp; Shorts
                </Link>
              </li>
              <li>
                <Link to="/playlists" className="hover:text-[#1C1917] transition-colors">
                  Playlists &amp; Courses
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#1C1917]">
              Connect &amp; Info
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to="/about" className="hover:text-[#1C1917] transition-colors">
                  About Islam Script
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-[#1C1917] transition-colors">
                  Contact
                </Link>
              </li>
              <li>
                <a
                  href="https://www.youtube.com/@islamscript"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#1C1917] transition-colors"
                >
                  YouTube (@islamscript)
                </a>
              </li>
              <li className="pt-2 border-t border-[#E6E1D6] flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#78716C]">
                <Link to="/terms" className="hover:text-[#1C1917]">
                  Terms
                </Link>
                <Link to="/privacy" className="hover:text-[#1C1917]">
                  Privacy Policy
                </Link>
                <Link to="/copyright" className="hover:text-[#1C1917]">
                  Copyright
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-[#E6E1D6] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#78716C]">
          <span>© 2026 Islam Script. All rights reserved.</span>
          <span>Islam Script: Read. Listen. Reflect.</span>
        </div>
      </div>
    </footer>
  );
}
