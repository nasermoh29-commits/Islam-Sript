import { useEffect } from 'react';
import { ExternalLink, Image as ImageIcon, Video, X } from 'lucide-react';
import { isRealYouTubeId } from '../lib/format.ts';
import type { VideoItem } from '../types/index.ts';
import { MediaImage } from './MediaImage.tsx';

export function ShortModal({
  short,
  onClose,
  onEditCover,
  onEditYouTube,
}: {
  short: VideoItem | null;
  onClose: () => void;
  onEditCover?: (short: VideoItem) => void;
  onEditYouTube?: (short: VideoItem) => void;
}) {
  useEffect(() => {
    if (!short) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [short, onClose]);

  if (!short) return null;
  const realYt = isRealYouTubeId(short.youtubeVideoId);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={short.title}
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[380px] bg-white border border-[#E6E1D6] rounded-xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close short video"
          className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-white/90 text-[#1C1917] shadow-sm flex items-center justify-center hover:bg-white"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="aspect-[9/16] w-full bg-[#1C1917]">
          {realYt ? (
            <iframe
              src={`https://www.youtube.com/embed/${short.youtubeVideoId}?autoplay=1`}
              title={short.title}
              className="w-full h-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <div className="relative w-full h-full flex flex-col justify-end p-6">
              <MediaImage
                src={short.thumbnail}
                alt={short.title}
                fallbackTitle={short.title}
                className="absolute inset-0 w-full h-full object-cover opacity-55"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent" />
              <div className="relative z-10 space-y-3">
                <h3 className="font-display text-xl font-bold text-white">{short.title}</h3>
                {short.titleAr && (
                  <p dir="rtl" lang="ar" className="font-arabic text-lg text-[#F3EFE6]">
                    {short.titleAr}
                  </p>
                )}
                <p className="text-xs text-white/80">
                  Watch this reflection directly on the Islam Script YouTube channel.
                </p>
                <a
                  href="https://www.youtube.com/@islamscript/shorts"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#14532D] text-white text-xs font-medium hover:bg-[#166534]"
                >
                  <span>Watch Shorts on YouTube</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          )}
        </div>

        {(onEditCover || onEditYouTube) && (
          <div className="px-4 py-3 bg-[#FAF9F6] border-t border-[#E6E1D6] flex items-center justify-between gap-2">
            {onEditCover && (
              <button
                type="button"
                onClick={() => onEditCover(short)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white border border-[#E6E1D6] text-xs font-medium text-[#14532D] hover:border-[#14532D]"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>Change Photo</span>
              </button>
            )}
            {onEditYouTube && (
              <button
                type="button"
                onClick={() => onEditYouTube(short)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#14532D] text-white text-xs font-medium hover:bg-[#166534] ml-auto"
              >
                <Video className="w-3.5 h-3.5" />
                <span>{realYt ? 'Edit YouTube Link' : 'Add YouTube Link'}</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
