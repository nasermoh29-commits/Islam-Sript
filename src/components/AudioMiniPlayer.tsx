import { useEffect, useRef, useState } from 'react';
import { ListMusic, Pause, Play, Volume2, X, ChevronUp, ChevronDown, ExternalLink } from 'lucide-react';
import { useAudio } from '../context/AudioContext.tsx';
import { formatDuration, getWorkYouTubeEmbed, isRealYouTubeId } from '../lib/format.ts';
import { Link } from '../lib/router.tsx';

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];

export function AudioMiniPlayer() {
  const {
    currentTrack,
    playbackRate,
    isQueueOpen,
    isVideoOpen,
    setPlaybackRate,
    setQueueOpen,
    setVideoOpen,
    selectChapter,
    saveAudioPosition,
    closePlayer,
  } = useAudio();

  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!currentTrack) return;
    setElapsed(currentTrack.initialPositionSeconds || 0);
    if (currentTrack.audioUrl && audioRef.current) {
      audioRef.current.currentTime = currentTrack.initialPositionSeconds || 0;
      audioRef.current.playbackRate = playbackRate;
      void audioRef.current
        .play()
        .then(() => setPlaying(true))
        .catch(() => setPlaying(false));
    } else {
      setPlaying(false);
    }
  }, [currentTrack]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  if (!currentTrack) return null;

  const hasDirectAudio = Boolean(currentTrack.audioUrl);
  const hasRealYt = isRealYouTubeId(currentTrack.youtubeVideoId);
  const workYt = getWorkYouTubeEmbed(currentTrack.workYoutubePlaylistId);

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (audioRef.current.paused) {
      void audioRef.current.play().then(() => setPlaying(true));
    } else {
      audioRef.current.pause();
      setPlaying(false);
      void saveAudioPosition(audioRef.current.currentTime);
    }
  };

  const ytEmbedUrl = hasRealYt
    ? `https://www.youtube.com/embed/${currentTrack.youtubeVideoId}?autoplay=1&rel=0&start=${Math.floor(
        currentTrack.initialPositionSeconds || 0,
      )}`
    : workYt
      ? `${workYt.embedUrl}&autoplay=1`
      : null;

  return (
    <div className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E6E1D6] shadow-lg">
      {hasDirectAudio && (
        <audio
          ref={audioRef}
          src={currentTrack.audioUrl!}
          onTimeUpdate={(e) => {
            const sec = Math.floor(e.currentTarget.currentTime);
            setElapsed(sec);
            if (sec > 0 && sec % 10 === 0) {
              void saveAudioPosition(sec);
            }
          }}
          onEnded={() => {
            setPlaying(false);
            void saveAudioPosition(0);
          }}
        />
      )}

      {/* Expandable YouTube / Chapter Panel */}
      {(isVideoOpen || isQueueOpen) && (
        <div className="max-w-[1200px] mx-auto px-4 pt-3 pb-2 border-b border-[#E6E1D6] grid grid-cols-1 lg:grid-cols-2 gap-4 max-h-[48vh] overflow-y-auto">
          {isVideoOpen && (
            <div className="bg-[#FAF9F6] border border-[#E6E1D6] rounded-lg overflow-hidden">
              {ytEmbedUrl ? (
                <div className="aspect-video w-full">
                  <iframe
                    src={ytEmbedUrl}
                    title={currentTrack.chapterTitleEn}
                    className="w-full h-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              ) : !hasDirectAudio ? (
                <div className="p-5 text-sm text-[#44403C] flex flex-col gap-3">
                  <p className="font-display font-semibold text-[#1C1917]">
                    Audio edition hosted on Islam Script YouTube
                  </p>
                  <p className="text-xs text-[#78716C]">
                    Open the reading edition below or listen directly on the Islam Script YouTube channel.
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <Link
                      to={`/library/${currentTrack.workSlug}/read/${currentTrack.chapterNumber}`}
                      className="px-3 py-1.5 rounded bg-[#14532D] text-xs font-medium text-white"
                    >
                      Open Reading Edition
                    </Link>
                    <a
                      href="https://www.youtube.com/@islamscript"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-white border border-[#E6E1D6] text-xs font-medium text-[#1C1917]"
                    >
                      <span>Open @islamscript on YouTube</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              ) : null}
            </div>
          )}

          {isQueueOpen && currentTrack.playlistChapters && currentTrack.playlistChapters.length > 0 && (
            <div className="bg-[#FAF9F6] border border-[#E6E1D6] rounded-lg p-3 max-h-56 overflow-y-auto">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#78716C] mb-2">
                Chapters ({currentTrack.playlistChapters.length})
              </div>
              <div className="space-y-1">
                {currentTrack.playlistChapters.map((ch) => {
                  const active = ch.id === currentTrack.chapterId;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => selectChapter(ch)}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded text-left text-xs transition-colors ${
                        active
                          ? 'bg-[#14532D]/10 text-[#14532D] font-medium'
                          : 'text-[#44403C] hover:bg-white'
                      }`}
                    >
                      <span className="truncate">
                        {ch.number}. {ch.titleEn}
                      </span>
                      {ch.durationSeconds > 0 && (
                        <span className="tabular-nums text-[#78716C] shrink-0">
                          {formatDuration(ch.durationSeconds)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Compact Control Strip */}
      <div className="max-w-[1200px] mx-auto px-4 py-2.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {hasDirectAudio ? (
            <button
              type="button"
              onClick={togglePlay}
              aria-label={playing ? 'Pause audiobook' : 'Play audiobook'}
              className="w-9 h-9 rounded-full bg-[#14532D] text-white flex items-center justify-center shrink-0 hover:bg-[#166534]"
            >
              {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setVideoOpen(!isVideoOpen)}
              aria-label="Toggle embedded player"
              className="w-9 h-9 rounded-full bg-[#14532D] text-white flex items-center justify-center shrink-0 hover:bg-[#166534]"
            >
              <Volume2 className="w-4 h-4" />
            </button>
          )}

          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-medium text-[#1C1917] truncate">
              {currentTrack.chapterTitleEn}
            </div>
            <div className="text-[11px] text-[#78716C] truncate">
              <Link to={`/library/${currentTrack.workSlug}`} className="hover:text-[#14532D]">
                {currentTrack.workTitleEn}
              </Link>
              {hasDirectAudio && (
                <span className="ml-2 tabular-nums">
                  · {formatDuration(elapsed)} / {formatDuration(currentTrack.durationSeconds)}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              const idx = SPEEDS.indexOf(playbackRate);
              setPlaybackRate(SPEEDS[(idx + 1) % SPEEDS.length]!);
            }}
            aria-label="Change playback speed"
            className="px-2.5 py-1.5 rounded border border-[#E6E1D6] text-xs font-medium tabular-nums text-[#1C1917] hover:border-[#B8B0A0]"
          >
            {playbackRate}x
          </button>

          {currentTrack.playlistChapters && currentTrack.playlistChapters.length > 0 && (
            <button
              type="button"
              onClick={() => setQueueOpen(!isQueueOpen)}
              aria-label="Toggle chapter list"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-[#E6E1D6] text-xs text-[#44403C] hover:border-[#B8B0A0]"
            >
              <ListMusic className="w-3.5 h-3.5 text-[#14532D]" />
              <span className="hidden sm:inline">Chapters</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setVideoOpen(!isVideoOpen)}
            aria-label={isVideoOpen ? 'Collapse player' : 'Expand player'}
            className="p-1.5 text-[#57534E] hover:text-[#1C1917]"
          >
            {isVideoOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={closePlayer}
            aria-label="Close audio player"
            className="p-1.5 text-[#57534E] hover:text-[#1C1917]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
