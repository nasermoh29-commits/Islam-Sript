export function formatDuration(totalSeconds: number): string {
  if (!totalSeconds || totalSeconds <= 0) return '';
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = Math.floor(totalSeconds % 60);
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatRelativeDays(dateInput: string | Date): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  const diffMs = Date.now() - date.getTime();
  const days = Math.max(0, Math.floor(diffMs / 86400000));
  if (days === 0) return 'Today';
  if (days === 1) return '1 day ago';
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  if (months === 1) return '1 month ago';
  if (months < 12) return `${months} months ago`;
  const years = Math.floor(months / 12);
  return years === 1 ? '1 year ago' : `${years} years ago`;
}

export function formatCount(num: number): string {
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return num.toLocaleString('en-US');
}

export function isRealYouTubeId(id: string | null | undefined): id is string {
  return Boolean(id && !id.startsWith('seed-') && /^[a-zA-Z0-9_-]{6,64}$/.test(id));
}

export function getWorkYouTubeEmbed(value: string | null | undefined): {
  kind: 'video' | 'playlist';
  id: string;
  embedUrl: string;
  watchUrl: string;
} | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.startsWith('seed-')) return null;

  if (trimmed.startsWith('ytv:')) {
    const vid = trimmed.slice(4);
    if (/^[a-zA-Z0-9_-]{11}$/.test(vid)) {
      return {
        kind: 'video',
        id: vid,
        embedUrl: `https://www.youtube.com/embed/${vid}?rel=0`,
        watchUrl: `https://www.youtube.com/watch?v=${vid}`,
      };
    }
    return null;
  }

  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return {
      kind: 'video',
      id: trimmed,
      embedUrl: `https://www.youtube.com/embed/${trimmed}?rel=0`,
      watchUrl: `https://www.youtube.com/watch?v=${trimmed}`,
    };
  }

  if (/^[a-zA-Z0-9_-]{10,64}$/.test(trimmed)) {
    return {
      kind: 'playlist',
      id: trimmed,
      embedUrl: `https://www.youtube.com/embed/videoseries?list=${trimmed}&rel=0`,
      watchUrl: `https://www.youtube.com/playlist?list=${trimmed}`,
    };
  }

  return null;
}

export function formatYouTubeInputValue(value: string | null | undefined): string {
  const parsed = getWorkYouTubeEmbed(value);
  return parsed ? parsed.watchUrl : '';
}

export function extractYouTubeThumbnailUrl(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    const host = url.hostname.replace(/^www\./, '').toLowerCase();
    let videoId: string | null = null;
    if (host === 'youtu.be') {
      videoId = url.pathname.replace(/^\//, '').split('/')[0] || null;
    } else if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (url.pathname === '/watch') {
        videoId = url.searchParams.get('v');
      } else {
        const match = url.pathname.match(/^\/(?:embed|shorts|live)\/([a-zA-Z0-9_-]{11})/);
        videoId = match?.[1] ?? null;
      }
    }
    if (videoId && /^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
      return `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`;
    }
  } catch {
    return null;
  }
  return null;
}

export function getAppBasePrefix(): string {
  const raw = import.meta.env.BASE_URL || '/';
  if (raw === './' || raw === '.') return '';
  return raw.replace(/\/+$/, '');
}

export function resolveAssetUrl(src: string | null | undefined): string {
  if (!src) return '';
  const trimmed = src.trim();
  if (!trimmed) return '';
  if (/^(?:https?:|data:|blob:)/i.test(trimmed)) return trimmed;
  const base = getAppBasePrefix();
  if (trimmed.startsWith('/')) {
    if (base && trimmed.startsWith(`${base}/`)) return trimmed;
    return `${base}${trimmed}`;
  }
  return base ? `${base}/${trimmed}` : `/${trimmed}`;
}

