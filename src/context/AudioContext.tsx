import React, { createContext, useCallback, useContext, useState } from 'react';
import { apiFetch } from '../lib/firebase.ts';
import type { AudioTrack, ChapterSummary } from '../types/index.ts';

interface AudioContextValue {
  currentTrack: AudioTrack | null;
  playbackRate: number;
  isQueueOpen: boolean;
  isVideoOpen: boolean;
  playTrack: (track: AudioTrack) => void;
  selectChapter: (chapter: ChapterSummary) => void;
  setPlaybackRate: (rate: number) => void;
  setQueueOpen: (open: boolean) => void;
  setVideoOpen: (open: boolean) => void;
  saveAudioPosition: (seconds: number) => Promise<void>;
  closePlayer: () => void;
}

const AudioContext = createContext<AudioContextValue | null>(null);

export function AudioProvider({ children }: { children: React.ReactNode }) {
  const [currentTrack, setCurrentTrack] = useState<AudioTrack | null>(null);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [isQueueOpen, setQueueOpen] = useState(false);
  const [isVideoOpen, setVideoOpen] = useState(false);

  const playTrack = useCallback((track: AudioTrack) => {
    let resumeSec = track.initialPositionSeconds ?? 0;
    if (!resumeSec) {
      try {
        const stored = localStorage.getItem(`islam_script_audio_${track.chapterId}`);
        if (stored) resumeSec = Number(stored) || 0;
      } catch {
        // ignore storage errors
      }
    }
    setCurrentTrack({ ...track, initialPositionSeconds: resumeSec });
    if (track.youtubeVideoId && !track.audioUrl) {
      setVideoOpen(true);
    }
  }, []);

  const selectChapter = useCallback(
    (chapter: ChapterSummary) => {
      if (!currentTrack) return;
      playTrack({
        ...currentTrack,
        chapterId: chapter.id,
        chapterNumber: chapter.number,
        chapterTitleEn: chapter.titleEn,
        chapterTitleAr: chapter.titleAr,
        youtubeVideoId: chapter.youtubeVideoId,
        audioUrl: chapter.audioUrl,
        durationSeconds: chapter.durationSeconds,
        initialPositionSeconds: 0,
      });
    },
    [currentTrack, playTrack],
  );

  const saveAudioPosition = useCallback(
    async (seconds: number) => {
      if (!currentTrack) return;
      const rounded = Math.max(0, Math.floor(seconds));
      try {
        localStorage.setItem(`islam_script_audio_${currentTrack.chapterId}`, String(rounded));
      } catch {
        // ignore storage errors
      }
      try {
        await apiFetch('/api/progress/reading', {
          method: 'POST',
          body: JSON.stringify({
            workId: currentTrack.workId,
            chapterId: currentTrack.chapterId,
            audioPositionSeconds: rounded,
          }),
        });
      } catch {
        // user might not be logged in; local resume position already saved
      }
    },
    [currentTrack],
  );

  const closePlayer = useCallback(() => {
    setCurrentTrack(null);
    setQueueOpen(false);
    setVideoOpen(false);
  }, []);

  return (
    <AudioContext.Provider
      value={{
        currentTrack,
        playbackRate,
        isQueueOpen,
        isVideoOpen,
        playTrack,
        selectChapter,
        setPlaybackRate,
        setQueueOpen,
        setVideoOpen,
        saveAudioPosition,
        closePlayer,
      }}
    >
      {children}
    </AudioContext.Provider>
  );
}

export function useAudio(): AudioContextValue {
  const ctx = useContext(AudioContext);
  if (!ctx) {
    throw new Error('useAudio must be used inside AudioProvider.');
  }
  return ctx;
}
