import { useEffect, useState } from 'react';
import { BookOpen } from 'lucide-react';
import { resolveAssetUrl } from '../lib/format.ts';

export function MediaImage({
  src,
  alt,
  className = '',
  fallbackTitle,
}: {
  src: string | null | undefined;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}) {
  const [activeSrc, setActiveSrc] = useState(resolveAssetUrl(src));
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setActiveSrc(resolveAssetUrl(src));
    setFailed(false);
  }, [src]);

  if (!activeSrc || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#F3EFE6] border border-[#E6E1D6] p-4 text-center ${className}`}
      >
        <BookOpen className="w-7 h-7 text-[#8A652A]/70 mb-2" strokeWidth={1.4} />
        {fallbackTitle && (
          <span className="font-display text-xs text-[#44403C] line-clamp-2 leading-snug">
            {fallbackTitle}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={activeSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => {
        if (activeSrc.endsWith('/maxresdefault.jpg')) {
          setActiveSrc(activeSrc.replace('/maxresdefault.jpg', '/hqdefault.jpg'));
          return;
        }
        setFailed(true);
      }}
      className={className}
      loading="lazy"
    />
  );
}
