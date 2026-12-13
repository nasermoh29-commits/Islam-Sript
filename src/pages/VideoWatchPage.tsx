import { useEffect, useState } from 'react';
import { Bookmark, CheckCircle2, ExternalLink } from 'lucide-react';
import { Link, useRouter } from '../lib/router.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { apiFetch } from '../lib/firebase.ts';
import { formatCount, formatDuration, formatRelativeDays, isRealYouTubeId } from '../lib/format.ts';
import { VideoCard } from '../components/Cards.tsx';
import { MediaImage } from '../components/MediaImage.tsx';
import type { VideoItem } from '../types/index.ts';

interface VideoDetailResponse {
  video: VideoItem;
  related: VideoItem[];
  isSaved: boolean;
  isWatched: boolean;
}

export function VideoWatchPage({ id }: { id: string }) {
  const { user } = useAuth();
  const { navigate } = useRouter();
  const [data, setData] = useState<VideoDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiFetch(`/api/videos/${encodeURIComponent(id)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json: VideoDetailResponse | null) => {
        if (active) setData(json);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, user?.id]);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-20 text-center text-sm text-[#78716C]">
        Loading video player…
      </div>
    );
  }

  if (!data) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-20 text-center space-y-3">
        <h1 className="font-display text-2xl text-[#1C1917]">Video Not Found</h1>
        <Link to="/videos" className="text-sm text-[#14532D] underline">
          Return to Videos
        </Link>
      </div>
    );
  }

  const { video, related, isSaved, isWatched } = data;
  const realYt = isRealYouTubeId(video.youtubeVideoId);

  const toggleSave = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    const res = await apiFetch('/api/library/save', {
      method: 'POST',
      body: JSON.stringify({ kind: 'video', targetId: video.id }),
    });
    if (res.ok) {
      const json = (await res.json()) as { saved: boolean };
      setData((prev) => (prev ? { ...prev, isSaved: json.saved } : prev));
    }
  };

  const toggleWatched = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    const res = await apiFetch('/api/progress/watch', {
      method: 'POST',
      body: JSON.stringify({ videoId: video.id }),
    });
    if (res.ok) {
      const json = (await res.json()) as { watched: boolean };
      setData((prev) => (prev ? { ...prev, isWatched: json.watched } : prev));
    }
  };

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'VideoObject',
    name: video.title,
    description: video.description || video.title,
    uploadDate: video.publishedAt,
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-8 items-start">
        <div className="space-y-5">
          {/* Video Player */}
          <div className="aspect-video w-full rounded-xl overflow-hidden border border-[#E6E1D6] bg-[#1C1917] shadow-sm">
            {realYt ? (
              <iframe
                src={`https://www.youtube.com/embed/${video.youtubeVideoId}`}
                title={video.title}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : (
              <div className="relative w-full h-full flex flex-col items-center justify-center p-8 text-center">
                <MediaImage
                  src={video.thumbnail}
                  alt={video.title}
                  fallbackTitle={video.title}
                  className="absolute inset-0 w-full h-full object-cover opacity-40"
                />
                <div className="relative z-10 max-w-md space-y-4 bg-white/95 p-6 rounded-xl border border-[#E6E1D6] shadow-lg">
                  <h2 className="font-display text-xl text-[#1C1917] font-semibold">{video.title}</h2>
                  <p className="text-xs text-[#57534E]">
                    Watch this full episode on the official Islam Script YouTube channel.
                  </p>
                  <a
                    href="https://www.youtube.com/@islamscript"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#14532D] text-white text-xs font-medium hover:bg-[#166534]"
                  >
                    <span>Watch on YouTube (@islamscript)</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#78716C]">
              <span className="text-[#14532D] font-semibold">{video.category}</span>
              <span>·</span>
              {video.durationSeconds > 0 && (
                <>
                  <span className="tabular-nums">{formatDuration(video.durationSeconds)}</span>
                  <span>·</span>
                </>
              )}
              <span className="tabular-nums">
                {video.viewCount > 0 ? `${formatCount(video.viewCount)} views` : 'Archive'}
              </span>
              <span>·</span>
              <span>{formatRelativeDays(video.publishedAt)}</span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917]">
              {video.title}
            </h1>
            {video.titleAr && (
              <p dir="rtl" lang="ar" className="font-arabic text-xl text-[#8A652A]">
                {video.titleAr}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={toggleSave}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-md border text-xs font-medium ${
                  isSaved
                    ? 'bg-[#14532D]/10 border-[#14532D]/30 text-[#14532D]'
                    : 'bg-white border-[#E6E1D6] text-[#44403C] hover:border-[#B8B0A0]'
                }`}
              >
                <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
                <span>{isSaved ? 'Saved' : 'Save Video'}</span>
              </button>

              <button
                type="button"
                onClick={toggleWatched}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-md border text-xs font-medium ${
                  isWatched
                    ? 'bg-[#14532D] border-[#14532D] text-white'
                    : 'bg-white border-[#E6E1D6] text-[#44403C] hover:border-[#B8B0A0]'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{isWatched ? 'Watched' : 'Mark as Watched'}</span>
              </button>

              <a
                href={
                  realYt
                    ? `https://www.youtube.com/watch?v=${video.youtubeVideoId}`
                    : 'https://www.youtube.com/@islamscript'
                }
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-white border border-[#E6E1D6] text-xs text-[#44403C] hover:text-[#1C1917]"
              >
                <span>Open on YouTube</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            {video.description && (
              <div className="mt-4 p-5 rounded-xl bg-white border border-[#E6E1D6] text-sm text-[#44403C] whitespace-pre-line leading-relaxed">
                {video.description}
              </div>
            )}
          </div>
        </div>

        {/* Related Videos */}
        <aside className="space-y-4">
          <h2 className="font-display text-lg font-semibold text-[#1C1917] border-b border-[#E6E1D6] pb-2">
            Related in {video.category}
          </h2>
          {related.length === 0 ? (
            <p className="text-xs text-[#78716C]">Explore more lectures and documentaries on the Videos page.</p>
          ) : (
            <div className="space-y-4">
              {related.map((r) => (
                <VideoCard key={r.id} video={r} />
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
