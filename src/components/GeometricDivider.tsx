import { useEffect, useState } from 'react';
import { useBranding } from '../context/BrandingContext.tsx';
import { resolveAssetUrl } from '../lib/format.ts';

export function GeometricDivider({ className = '' }: { className?: string }) {
  return (
    <div className={`py-2 ${className}`} aria-hidden="true">
      <div className="h-px w-full bg-[#E6E1D6]" />
    </div>
  );
}

export function IslamScriptEmblem({
  size = 24,
  srcOverride,
}: {
  size?: number;
  srcOverride?: string | null;
}) {
  const { logoUrl } = useBranding();
  const effectiveSrc = srcOverride !== undefined ? srcOverride : logoUrl;
  const resolved = resolveAssetUrl(effectiveSrc);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [resolved]);

  if (resolved && !imgFailed) {
    return (
      <img
        src={resolved}
        alt="Islam Script logo"
        width={size}
        height={size}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        style={{ width: size, height: size }}
        className="shrink-0 rounded-md object-cover border border-[#E6E1D6]"
      />
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0 text-[#14532D]"
    >
      <rect x="4" y="4" width="24" height="24" rx="5" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M10 21.5C12.2 20.3 14.2 20.3 16 21.5C17.8 20.3 19.8 20.3 22 21.5V11C19.8 9.8 17.8 9.8 16 11C14.2 9.8 12.2 9.8 10 11V21.5Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M16 11V21.5" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}
