import { Image as ImageIcon, Play, Clock, Video } from 'lucide-react';
import { Link } from '../lib/router.tsx';
import {
  formatCount,
  formatDuration,
  formatRelativeDays,
  getWorkYouTubeEmbed,
} from '../lib/format.ts';
import type { PlaylistItem, VideoItem, Work } from '../types/index.ts';
import { MediaImage } from './MediaImage.tsx';

export function WorkCard({
  work,
  compact = false,
  onEditCover,
  onEditYouTube,
}: {
  work: Work;
  compact?: boolean;
  onEditCover?: (work: Work) => void;
  onEditYouTube?: (work: Work) => void;
}) {
  const hasYt = Boolean(getWorkYouTubeEmbed(work.youtubePlaylistId));
  const formats: string[] = [];
  if (work.hasText) formats.push('Read');
  if (work.hasAudio) formats.push('Listen');
  if (work.hasVideo || hasYt) formats.push('Watch');

  const destination = hasYt ? `/library/${work.slug}?play=1` : `/library/${work.slug}`;

  return (
    <Link
      to={destination}
      className={`group flex flex-col bg-white border border-[#E6E1D6] rounded-lg overflow-hidden shadow-[0_1px_2px_rgba(28,25,23,0.03)] transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-[#B5ACA0] hover:shadow-[0_10px_24px_-12px_rgba(28,25,23,0.14)] ${
        compact ? 'w-[210px] sm:w-[230px] shrink-0 snap-start' : 'w-full'
      }`}
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#F3EFE6] border-b border-[#E6E1D6]">
        <MediaImage
          src={work.coverImage}
          alt={work.titleEn}
          fallbackTitle={work.titleEn}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        {(onEditCover || onEditYouTube) && (
          <div className="absolute top-2.5 right-2.5 z-10 flex flex-col items-end gap-1.5">
            {onEditCover && (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onEditCover(work);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/95 border border-[#E6E1D6] text-[11px] font-semibold text-[#14532D] shadow-sm hover:border-[#14532D] hover:bg-white transition-colors"
              >
                <ImageIcon className="w-3 h-3" />
                <span>Change Cover</span>
              </button>
            )}
            {onEditYouTube && (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onEditYouTube(work);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#1C1917]/90 border border-white/20 text-[11px] font-semibold text-white shadow-sm hover:bg-[#14532D] transition-colors"
              >
                <Video className="w-3 h-3" />
                <span>YouTube Link</span>
              </button>
            )}
          </div>
        )}
        {hasYt && (
          <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-black/75 via-black/30 to-transparent flex items-center justify-end opacity-95 group-hover:opacity-100 transition-opacity">
            <span className="w-8 h-8 rounded-full bg-white/95 text-[#14532D] shadow-sm flex items-center justify-center transition-transform duration-200 group-hover:scale-105">
              <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-col flex-1 p-4 gap-1.5">
        <div className="text-xs font-medium text-[#78716C] truncate">
          <span className="text-[#14532D]">{work.category}</span>
          {formats.length > 0 && <span> · {formats.join(' · ')}</span>}
        </div>

        <h3 className="font-display text-sm sm:text-base font-semibold text-[#1C1917] group-hover:text-[#14532D] transition-colors line-clamp-2 leading-snug">
          {work.titleEn}
        </h3>

        {work.titleAr && (
          <p
            dir="rtl"
            lang="ar"
            className="font-arabic text-sm text-[#8A652A] line-clamp-1 leading-relaxed"
          >
            {work.titleAr}
          </p>
        )}

        {work.author && (
          <p className="mt-auto pt-1 text-xs text-[#78716C] truncate">{work.author}</p>
        )}
      </div>
    </Link>
  );
}

export function VideoCard({
  video,
  compact = false,
  isWatched = false,
  onEditCover,
  onEditYouTube,
}: {
  video: VideoItem;
  compact?: boolean;
  isWatched?: boolean;
  onEditCover?: (video: VideoItem) => void;
  onEditYouTube?: (video: VideoItem) => void;
}) {
  const durationLabel = formatDuration(video.durationSeconds);

  return (
    <Link
      to={`/videos/${video.id}`}
      className={`group flex flex-col bg-white border border-[#E6E1D6] rounded-lg overflow-hidden transition-all duration-200 hover:border-[#B8B0A0] hover:shadow-sm ${
        compact ? 'w-[270px] sm:w-[290px] shrink-0 snap-start' : 'w-full'
      }`}
    >
      <div className="relative aspect-video w-full overflow-hidden bg-[#F3EFE6] border-b border-[#E6E1D6]">
        <MediaImage
          src={video.thumbnail}
          alt={video.title}
          fallbackTitle={video.title}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
        {(onEditCover || onEditYouTube) && (
          <div className="absolute top-2.5 right-2.5 z-10 flex items-center gap-1.5">
            {onEditCover && (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onEditCover(video);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/95 border border-[#E6E1D6] text-[11px] font-semibold text-[#14532D] shadow-sm hover:border-[#14532D] hover:bg-white transition-colors"
              >
                <ImageIcon className="w-3 h-3" />
                <span>Photo</span>
              </button>
            )}
            {onEditYouTube && (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onEditYouTube(video);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#1C1917]/90 border border-white/20 text-[11px] font-semibold text-white shadow-sm hover:bg-[#14532D] transition-colors"
              >
                <Video className="w-3 h-3" />
                <span>YouTube</span>
              </button>
            )}
          </div>
        )}
        <div className="absolute inset-0 bg-black/15 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
          <span className="w-10 h-10 rounded-full bg-white/95 text-[#1C1917] shadow-sm flex items-center justify-center">
            <Play className="w-4 h-4 fill-current ml-0.5" />
          </span>
        </div>
        {durationLabel && (
          <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-[#1C1917]/85 text-[11px] font-medium tabular-nums text-white">
            {durationLabel}
          </span>
        )}
        {isWatched && (
          <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-[#14532D] text-[11px] font-medium text-white">
            Watched
          </span>
        )}
      </div>

      <div className="flex flex-col flex-1 p-4 gap-1.5">
        <div className="flex items-center gap-1.5 text-xs text-[#78716C] truncate">
          <span className="text-[#14532D] font-medium">{video.category}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {video.viewCount > 0 ? `${formatCount(video.viewCount)} views` : 'Archive'}
          </span>
          <span aria-hidden="true">·</span>
          <span>{formatRelativeDays(video.publishedAt)}</span>
        </div>

        <h3 className="font-display text-sm sm:text-base font-semibold text-[#1C1917] group-hover:text-[#14532D] transition-colors line-clamp-2 leading-snug">
          {video.title}
        </h3>

        {video.titleAr && (
          <p dir="rtl" lang="ar" className="font-arabic text-sm text-[#8A652A] line-clamp-1">
            {video.titleAr}
          </p>
        )}
      </div>
    </Link>
  );
}

export function ShortCard({
  short,
  onSelect,
  compact = false,
  onEditCover,
  onEditYouTube,
}: {
  short: VideoItem;
  onSelect: (short: VideoItem) => void;
  compact?: boolean;
  onEditCover?: (short: VideoItem) => void;
  onEditYouTube?: (short: VideoItem) => void;
}) {
  return (
    <div
      className={`group relative flex flex-col bg-white border border-[#E6E1D6] rounded-lg overflow-hidden transition-all duration-200 hover:border-[#B8B0A0] hover:shadow-sm ${
        compact ? 'w-[175px] sm:w-[190px] shrink-0 snap-start' : 'w-full'
      }`}
    >
      {(onEditCover || onEditYouTube) && (
        <div className="absolute top-2.5 right-2.5 z-20 flex flex-col items-end gap-1">
          {onEditCover && (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onEditCover(short);
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white/95 border border-[#E6E1D6] text-[11px] font-semibold text-[#14532D] shadow-sm hover:border-[#14532D] hover:bg-white transition-colors"
            >
              <ImageIcon className="w-3 h-3" />
              <span>Photo</span>
            </button>
          )}
          {onEditYouTube && (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onEditYouTube(short);
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#1C1917]/90 border border-white/20 text-[11px] font-semibold text-white shadow-sm hover:bg-[#14532D] transition-colors"
            >
              <Video className="w-3 h-3" />
              <span>YouTube</span>
            </button>
          )}
        </div>
      )}
      <button
        type="button"
        onClick={() => onSelect(short)}
        className="text-left w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D]"
      >
        <div className="relative aspect-[9/16] w-full overflow-hidden bg-[#1C1917]">
          <MediaImage
            src={short.thumbnail}
            alt={short.title}
            fallbackTitle={short.title}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="w-10 h-10 rounded-full bg-white/90 text-[#1C1917] flex items-center justify-center group-hover:scale-105 transition-transform shadow-sm">
              <Play className="w-4 h-4 fill-current ml-0.5" />
            </span>
          </div>
          <div className="absolute bottom-3 left-3 right-3">
            <h3 className="font-display text-sm font-semibold text-white line-clamp-2 leading-snug">
              {short.title}
            </h3>
            <div className="mt-1 flex items-center gap-1.5 text-[11px] text-white/80 tabular-nums">
              <Clock className="w-3 h-3" />
              <span>{short.durationSeconds > 0 ? `${short.durationSeconds}s` : 'Short'}</span>
              {short.viewCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{formatCount(short.viewCount)} views</span>
                </>
              )}
            </div>
          </div>
        </div>
      </button>
    </div>
  );
}

export function PlaylistCard({
  playlist,
  compact = false,
  onEditCover,
  onEditYouTube,
}: {
  playlist: PlaylistItem;
  compact?: boolean;
  onEditCover?: (playlist: PlaylistItem) => void;
  onEditYouTube?: (playlist: PlaylistItem) => void;
}) {
  const targetUrl = playlist.isPodcast
    ? `/podcasts/${playlist.slug}`
    : `/playlists?focus=${playlist.slug}`;

  return (
    <Link
      to={targetUrl}
      className={`group flex flex-col bg-white border border-[#E6E1D6] rounded-lg overflow-hidden transition-all duration-200 hover:border-[#B8B0A0] hover:shadow-sm ${
        compact ? 'w-[250px] sm:w-[270px] shrink-0 snap-start' : 'w-full'
      }`}
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#F3EFE6] border-b border-[#E6E1D6]">
        <MediaImage
          src={playlist.coverImage}
          alt={playlist.titleEn}
          fallbackTitle={playlist.titleEn}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
        {(onEditCover || onEditYouTube) && (
          <div className="absolute top-2.5 right-2.5 z-10 flex items-center gap-1.5">
            {onEditCover && (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onEditCover(playlist);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/95 border border-[#E6E1D6] text-[11px] font-semibold text-[#14532D] shadow-sm hover:border-[#14532D] hover:bg-white transition-colors"
              >
                <ImageIcon className="w-3 h-3" />
                <span>Cover</span>
              </button>
            )}
            {onEditYouTube && (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onEditYouTube(playlist);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#1C1917]/90 border border-white/20 text-[11px] font-semibold text-white shadow-sm hover:bg-[#14532D] transition-colors"
              >
                <Video className="w-3 h-3" />
                <span>YouTube</span>
              </button>
            )}
          </div>
        )}
        <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-[#1C1917]/85 text-[11px] font-medium tabular-nums text-white">
          {playlist.videoCount > 0 ? `${playlist.videoCount} episodes` : 'Series'}
        </span>
      </div>

      <div className="flex flex-col flex-1 p-4 gap-1.5">
        <div className="flex items-center gap-1.5 text-xs text-[#78716C] truncate">
          <span className="text-[#14532D] font-medium">{playlist.category}</span>
          <span aria-hidden="true">·</span>
          <span>Updated {formatRelativeDays(playlist.lastUpdatedAt)}</span>
        </div>

        <h3 className="font-display text-sm sm:text-base font-semibold text-[#1C1917] group-hover:text-[#14532D] transition-colors line-clamp-2 leading-snug">
          {playlist.titleEn}
        </h3>

        {playlist.titleAr && (
          <p dir="rtl" lang="ar" className="font-arabic text-sm text-[#8A652A] line-clamp-1">
            {playlist.titleAr}
          </p>
        )}
      </div>
    </Link>
  );
}
