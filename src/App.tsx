import { Component, useState, type ErrorInfo, type ReactNode } from 'react';
import { AuthProvider } from './context/AuthContext.tsx';
import { AudioProvider, useAudio } from './context/AudioContext.tsx';
import { BrandingProvider } from './context/BrandingContext.tsx';
import { RouterProvider, useRouter } from './lib/router.tsx';
import { Navbar } from './components/Navbar.tsx';
import { SearchModal } from './components/SearchModal.tsx';
import { AudioMiniPlayer } from './components/AudioMiniPlayer.tsx';
import { Footer } from './components/Footer.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { LibraryPage } from './pages/LibraryPage.tsx';
import { WorkDetailPage } from './pages/WorkDetailPage.tsx';
import { ReaderPage } from './pages/ReaderPage.tsx';
import { ListenPage } from './pages/ListenPage.tsx';
import { VideosPage } from './pages/VideosPage.tsx';
import { VideoWatchPage } from './pages/VideoWatchPage.tsx';
import { ShortsPage } from './pages/ShortsPage.tsx';
import { PodcastsPage } from './pages/PodcastsPage.tsx';
import { PodcastSeriesPage } from './pages/PodcastSeriesPage.tsx';
import { PlaylistsPage } from './pages/PlaylistsPage.tsx';
import { AboutPage } from './pages/AboutPage.tsx';
import { ContactPage } from './pages/ContactPage.tsx';
import { LegalPage } from './pages/LegalPage.tsx';
import {
  ForgotPasswordPage,
  LoginPage,
  ResetPasswordPage,
  SignUpPage,
  VerifyEmailPage,
} from './pages/AuthPages.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { AdminPage } from './pages/AdminPage.tsx';

function AppShell() {
  const { pathname } = useRouter();
  const { currentTrack } = useAudio();
  const [searchOpen, setSearchOpen] = useState(false);

  const renderRoute = () => {
    if (pathname === '/' || pathname === '') return <HomePage />;

    // Library routes
    if (pathname === '/library') return <LibraryPage />;
    const readMatch = pathname.match(/^\/library\/([^/]+)\/read\/(\d+)$/);
    if (readMatch) {
      return (
        <ReaderPage
          slug={decodeURIComponent(readMatch[1]!)}
          chapterNumber={Number(readMatch[2])}
        />
      );
    }
    const workMatch = pathname.match(/^\/library\/([^/]+)$/);
    if (workMatch) {
      return <WorkDetailPage slug={decodeURIComponent(workMatch[1]!)} />;
    }

    // Audio & Video routes
    if (pathname === '/listen') return <ListenPage />;
    if (pathname === '/videos') return <VideosPage />;
    const videoMatch = pathname.match(/^\/videos\/([^/]+)$/);
    if (videoMatch) {
      return <VideoWatchPage id={decodeURIComponent(videoMatch[1]!)} />;
    }
    if (pathname === '/shorts') return <ShortsPage />;

    // Podcasts, Playlists & Courses
    if (pathname === '/podcasts') return <PodcastsPage />;
    const podcastMatch = pathname.match(/^\/podcasts\/([^/]+)$/);
    if (podcastMatch) {
      return <PodcastSeriesPage slug={decodeURIComponent(podcastMatch[1]!)} />;
    }
    if (pathname === '/playlists') return <PlaylistsPage coursesOnly={false} />;
    if (pathname === '/courses') return <PlaylistsPage coursesOnly={true} />;

    // Editorial & Legal
    if (pathname === '/about') return <AboutPage />;
    if (pathname === '/contact') return <ContactPage />;
    if (pathname === '/terms') return <LegalPage kind="terms" />;
    if (pathname === '/privacy') return <LegalPage kind="privacy" />;
    if (pathname === '/copyright') return <LegalPage kind="copyright" />;

    // Auth & Protected routes
    if (pathname === '/login') return <LoginPage />;
    if (pathname === '/signup') return <SignUpPage />;
    if (pathname === '/verify-email') return <VerifyEmailPage />;
    if (pathname === '/forgot-password') return <ForgotPasswordPage />;
    if (pathname === '/reset-password') return <ResetPasswordPage />;
    if (pathname === '/dashboard') return <DashboardPage />;
    if (pathname === '/admin') return <AdminPage />;

    return <HomePage />;
  };

  return (
    <div className={`min-h-screen flex flex-col bg-[#FAF9F6] text-[#1C1917] ${currentTrack ? 'pb-20' : ''}`}>
      <Navbar onOpenSearch={() => setSearchOpen(true)} />
      <main className="flex-1">{renderRoute()}</main>
      <Footer />
      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
      <AudioMiniPlayer />
    </div>
  );
}

class AppErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Islam Script UI error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF9F6] text-[#1C1917] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E6E1D6] rounded-xl p-8 text-center space-y-4">
            <h1 className="font-display text-2xl font-bold text-[#14532D]">
              Islam Script
            </h1>
            <p className="text-sm text-[#57534E]">
              Something interrupted rendering this view. Reloading the page restores the library.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-md bg-[#14532D] text-white text-sm font-medium hover:bg-[#166534]"
            >
              Reload Library
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <AppErrorBoundary>
      <RouterProvider>
        <AuthProvider>
          <BrandingProvider>
            <AudioProvider>
              <AppShell />
            </AudioProvider>
          </BrandingProvider>
        </AuthProvider>
      </RouterProvider>
    </AppErrorBoundary>
  );
}
