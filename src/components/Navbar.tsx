import { useEffect, useRef, useState } from 'react';
import { Menu, Search, User as UserIcon, X, LogOut, LayoutDashboard, Shield, Image as ImageIcon } from 'lucide-react';
import { Link, useRouter } from '../lib/router.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useBranding } from '../context/BrandingContext.tsx';
import { apiFetch } from '../lib/firebase.ts';
import { CoverEditorModal } from './CoverEditorModal.tsx';
import { IslamScriptEmblem } from './GeometricDivider.tsx';

const PRIMARY_NAV = [
  { label: 'Library', to: '/library' },
  { label: 'Listen', to: '/listen' },
  { label: 'Videos', to: '/videos' },
  { label: 'Podcasts', to: '/podcasts' },
  { label: 'About', to: '/about' },
];

const ALL_NAV = [
  { label: 'Home', to: '/' },
  { label: 'Library', to: '/library' },
  { label: 'Listen', to: '/listen' },
  { label: 'Videos', to: '/videos' },
  { label: 'Shorts', to: '/shorts' },
  { label: 'Podcasts', to: '/podcasts' },
  { label: 'Playlists', to: '/playlists' },
  { label: 'Courses', to: '/courses' },
  { label: 'About', to: '/about' },
  { label: 'Contact', to: '/contact' },
];

export function Navbar({ onOpenSearch }: { onOpenSearch: () => void }) {
  const { pathname } = useRouter();
  const { user, logout } = useAuth();
  const { logoUrl, setLogoUrl } = useBranding();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [logoModalOpen, setLogoModalOpen] = useState(false);
  const [resendMsg, setResendMsg] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const handleResendBanner = async () => {
    if (!user?.email) return;
    setResendMsg(null);
    const res = await apiFetch('/api/auth/resend-verification', {
      method: 'POST',
      body: JSON.stringify({ email: user.email }),
    });
    const data = (await res.json()) as { message?: string; error?: string };
    setResendMsg(data.message || data.error || 'Verification email sent.');
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#E6E1D6]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 lg:gap-8">
          {/* Zone 1: Single-line Brand Wordmark + Admin Quick Logo Button */}
          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/"
              className="inline-flex items-center gap-2.5 font-display text-xl font-bold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0 rounded"
            >
              <IslamScriptEmblem size={24} />
              <span>Islam Script</span>
            </Link>
            {user?.role === 'admin' && (
              <button
                type="button"
                onClick={() => setLogoModalOpen(true)}
                title="Change site logo"
                aria-label="Change site logo"
                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#E6E1D6] bg-[#FAF9F6] text-[11px] font-medium text-[#14532D] hover:border-[#14532D] transition-colors whitespace-nowrap shrink-0"
              >
                <ImageIcon className="w-3 h-3" />
                <span className="hidden sm:inline">Change Logo</span>
              </button>
            )}
          </div>

          {/* Zone 2: 5 concise single-line text links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#57534E]"
          >
            {PRIMARY_NAV.map((item) => {
              const active = pathname.startsWith(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                    active
                      ? 'border-[#14532D] text-[#1C1917] font-semibold'
                      : 'border-transparent hover:text-[#1C1917] hover:border-[#D6CEBE]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Zone 3: Search + Primary Auth Action */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Search Islam Script library in English and Arabic"
              className="inline-flex items-center gap-2 px-3 py-2 text-xs sm:text-sm font-medium text-[#44403C] bg-[#FAF9F6] border border-[#E6E1D6] rounded-md hover:border-[#C7BFAE] hover:text-[#1C1917] transition-colors whitespace-nowrap shrink-0"
            >
              <Search className="w-4 h-4 text-[#57534E]" />
              <span className="hidden sm:inline">Search</span>
            </button>

            {user ? (
              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setMenuOpen((v) => !v)}
                  aria-expanded={menuOpen}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-[#FAF9F6] border border-[#E6E1D6] text-sm font-medium text-[#1C1917] hover:border-[#C7BFAE] transition-colors whitespace-nowrap shrink-0"
                >
                  {user.image ? (
                    <img
                      src={user.image}
                      alt={user.name}
                      referrerPolicy="no-referrer"
                      className="w-6 h-6 rounded-full object-cover border border-[#D6CEBE]"
                    />
                  ) : (
                    <UserIcon className="w-4 h-4 text-[#14532D]" />
                  )}
                  <span className="hidden sm:inline max-w-[120px] truncate">{user.name}</span>
                </button>

                {menuOpen && (
                  <div className="absolute right-0 mt-2 w-56 rounded-lg bg-white border border-[#E6E1D6] shadow-lg py-2 z-50">
                    <div className="px-4 py-2 border-b border-[#E6E1D6]">
                      <p className="text-sm font-medium text-[#1C1917] truncate">{user.name}</p>
                      <p className="text-xs text-[#78716C] truncate">{user.email}</p>
                    </div>
                    <Link
                      to="/dashboard"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-[#44403C] hover:bg-[#FAF9F6] hover:text-[#1C1917]"
                    >
                      <LayoutDashboard className="w-4 h-4 text-[#14532D]" />
                      <span>My Dashboard</span>
                    </Link>
                    {user.role === 'admin' && (
                      <>
                        <Link
                          to="/admin"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-[#44403C] hover:bg-[#FAF9F6] hover:text-[#1C1917]"
                        >
                          <Shield className="w-4 h-4 text-[#14532D]" />
                          <span>Admin Studio</span>
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            setLogoModalOpen(true);
                          }}
                          className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-[#44403C] hover:bg-[#FAF9F6] hover:text-[#1C1917] text-left"
                        >
                          <ImageIcon className="w-4 h-4 text-[#14532D]" />
                          <span>Change Site Logo</span>
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        void logout();
                      }}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-[#44403C] hover:bg-[#FAF9F6] hover:text-[#1C1917] text-left"
                    >
                      <LogOut className="w-4 h-4 text-[#78716C]" />
                      <span>Log Out</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link
                to="/login"
                className="px-4 py-2 text-xs sm:text-sm font-medium rounded-md bg-[#14532D] text-white hover:bg-[#166534] transition-colors whitespace-nowrap shrink-0"
              >
                Log In
              </Link>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-md border border-[#E6E1D6] text-[#1C1917]"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile / Tablet drawer */}
        {mobileOpen && (
          <nav
            aria-label="Mobile navigation"
            className="md:hidden border-t border-[#E6E1D6] bg-white px-4 py-4 grid grid-cols-2 sm:grid-cols-3 gap-2"
          >
            {ALL_NAV.map((item) => {
              const active =
                item.to === '/' ? pathname === '/' : pathname.startsWith(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={`px-3 py-2.5 rounded-md text-sm font-medium ${
                    active
                      ? 'bg-[#14532D]/10 text-[#14532D] border border-[#14532D]/25'
                      : 'text-[#44403C] hover:bg-[#FAF9F6]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        )}
      </header>

      {/* Unverified email warning banner */}
      {user && !user.emailVerified && (
        <div className="bg-[#FEF3C7] border-b border-[#F59E0B]/40 px-4 py-2.5 text-center text-sm text-[#78350F]">
          <span>Please verify your email address ({user.email}) to unlock saved libraries, notes, and bookmarks. </span>
          <button
            type="button"
            onClick={handleResendBanner}
            className="underline font-semibold text-[#14532D] hover:opacity-80 ml-2"
          >
            Resend verification email
          </button>
          {resendMsg && <span className="ml-3 text-xs font-medium">{resendMsg}</span>}
        </div>
      )}

      <CoverEditorModal
        target={
          logoModalOpen
            ? {
                mode: 'logo',
                title: 'Site Logo (Header & Footer)',
                currentUrl: logoUrl || '',
              }
            : null
        }
        onClose={() => setLogoModalOpen(false)}
        onSaved={(newUrl) => {
          setLogoUrl(newUrl || null);
        }}
      />
    </>
  );
}
