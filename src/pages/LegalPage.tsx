import { Link } from '../lib/router.tsx';

export function LegalPage({ kind }: { kind: 'terms' | 'privacy' | 'copyright' }) {
  const titles = {
    terms: 'Terms of Use',
    privacy: 'Privacy Policy',
    copyright: 'Copyright & Content Rights Notice',
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#1C1917] pb-4 border-b border-[#E6E1D6]">
        {titles[kind]}
      </h1>

      <div className="bg-white border border-[#E6E1D6] rounded-xl p-6 sm:p-8 space-y-5 text-sm sm:text-base text-[#44403C] leading-relaxed">
        {kind === 'terms' && (
          <>
            <p>
              Islam Script provides free educational access to classical Islamic translations, audiobooks, podcasts, and historical documentaries. By accessing this digital library, you agree to use its materials respectfully for personal study, education, and reflection.
            </p>
            <p>
              Account holders are responsible for keeping their credentials confidential. Automated scraping, redistribution of copyrighted third-party editions without permission, or abusive automated requests are prohibited.
            </p>
          </>
        )}

        {kind === 'privacy' && (
          <>
            <p>
              Islam Script respects your privacy. When you create an account, we store your name, email address, authentication provider details, and optional profile image solely to provide personalized library features (saved works, reading progress, bookmarks, and private notes).
            </p>
            <p>
              Your bookmarks and study notes are strictly private to your account and are never shared publicly or sold to third parties. Authentication sessions use secure HTTP-only cookies and encrypted tokens.
            </p>
            <p>
              To request account deletion or data export, please contact{' '}
              <a href="mailto:mohammedalamrani@gmail.com" className="text-[#14532D] underline font-medium">
                mohammedalamrani@gmail.com
              </a>
              .
            </p>
          </>
        )}

        {kind === 'copyright' && (
          <>
            <p>
              Every work published in the Islam Script digital library displays an explicit rights and source note indicating its publication status (such as public domain classical manuscripts, original translations by Islam Script, or authorized educational presentations).
            </p>
            <p>
              Only full-text editions that Islam Script has the right to publish are hosted in the reading library. Audio and video series embedded from{' '}
              <a
                href="https://www.youtube.com/@islamscript"
                target="_blank"
                rel="noreferrer"
                className="text-[#14532D] underline font-medium"
              >
                youtube.com/@islamscript
              </a>{' '}
              remain subject to their respective channel rights.
            </p>
            <p>
              If you believe any material requires attribution adjustment or removal, please reach out via our{' '}
              <Link to="/contact" className="text-[#14532D] underline font-medium">
                Contact page
              </Link>{' '}
              or email{' '}
              <a href="mailto:mohammedalamrani@gmail.com" className="text-[#14532D] underline font-medium">
                mohammedalamrani@gmail.com
              </a>
              .
            </p>
          </>
        )}
      </div>
    </div>
  );
}
