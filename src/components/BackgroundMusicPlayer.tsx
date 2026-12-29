import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, Music, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import type { Lang } from '../i18n/translations';
import { assetUrl } from '../utils/assetUrl';

interface BackgroundMusicPlayerProps {
  lang: Lang;
}

const BGM_OPT_OUT_KEY = 'ocgb_bgm_opt_out_v1';
const BGM_VOLUME_KEY = 'ocgb_bgm_volume_v1';
const DEFAULT_VOLUME = 0.38;

export const BackgroundMusicPlayer: React.FC<BackgroundMusicPlayerProps> = ({ lang }) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [waitingForGesture, setWaitingForGesture] = useState(false);
  const [volume, setVolume] = useState<number>(() => {
    const saved = Number(localStorage.getItem(BGM_VOLUME_KEY));
    return Number.isFinite(saved) && saved >= 0 && saved <= 1 ? saved : DEFAULT_VOLUME;
  });
  const [muted, setMuted] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [showVolume, setShowVolume] = useState(false);

  const src = assetUrl('/assets/ocgb-theme-song.mp3');

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = muted ? 0 : volume;
  }, [volume, muted]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const optedOut = localStorage.getItem(BGM_OPT_OUT_KEY) === 'true';
    if (optedOut) return;

    let cancelled = false;
    let gestureAttached = false;

    const detachGesture = () => {
      if (!gestureAttached) return;
      gestureAttached = false;
      window.removeEventListener('pointerdown', onFirstGesture, true);
      window.removeEventListener('keydown', onFirstGesture, true);
    };

    const onFirstGesture = (ev: Event) => {
      detachGesture();
      if (cancelled) return;
      // Do not hijack click if user directly clicked the BGM toggle button itself
      const target = ev.target as HTMLElement | null;
      if (target?.closest('[data-bgm-control="true"]')) return;
      if (localStorage.getItem(BGM_OPT_OUT_KEY) === 'true') return;
      audio
        .play()
        .then(() => {
          if (!cancelled) {
            setIsPlaying(true);
            setWaitingForGesture(false);
          }
        })
        .catch(() => {
          // Stay paused until user taps Play
        });
    };

    audio.volume = volume;
    audio
      .play()
      .then(() => {
        if (!cancelled) {
          setIsPlaying(true);
          setWaitingForGesture(false);
        }
      })
      .catch(() => {
        // Browser blocked unmuted autoplay; start seamlessly on first user interaction
        if (!cancelled) {
          setWaitingForGesture(true);
          gestureAttached = true;
          window.addEventListener('pointerdown', onFirstGesture, true);
          window.addEventListener('keydown', onFirstGesture, true);
        }
      });

    return () => {
      cancelled = true;
      detachGesture();
    };
  }, []);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
      setWaitingForGesture(false);
      localStorage.setItem(BGM_OPT_OUT_KEY, 'true');
    } else {
      localStorage.removeItem(BGM_OPT_OUT_KEY);
      if (muted) setMuted(false);
      audio.volume = volume > 0 ? volume : DEFAULT_VOLUME;
      audio
        .play()
        .then(() => {
          setIsPlaying(true);
          setWaitingForGesture(false);
        })
        .catch(() => {
          setIsPlaying(false);
        });
    }
  };

  const handleVolumeChange = (nextVol: number) => {
    setVolume(nextVol);
    localStorage.setItem(BGM_VOLUME_KEY, String(nextVol));
    if (nextVol > 0 && muted) setMuted(false);
    if (nextVol === 0) setMuted(true);
  };

  return (
    <div
      data-bgm-control="true"
      className="fixed left-3 sm:left-5 bottom-[72px] md:bottom-5 z-40 select-none"
    >
      <audio
        ref={audioRef}
        src={src}
        loop
        preload="metadata"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
      />

      {collapsed ? (
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          title={lang === 'kr' ? '배경음악 플레이어 열기' : 'Open Background Music Player'}
          aria-label="Open BGM Player"
          className={`w-11 h-11 rounded-full bg-[#0c2340]/95 hover:bg-[#14345c] text-[#f5dda4] border border-[#e6c98a]/45 shadow-[0_6px_22px_rgba(8,22,40,0.35)] flex items-center justify-center cursor-pointer transition-transform hover:scale-105 ${
            isPlaying ? 'ring-2 ring-[#e6c98a]/50' : ''
          }`}
        >
          <Music className={`w-4.5 h-4.5 ${isPlaying ? 'animate-pulse' : ''}`} />
        </button>
      ) : (
        <div className="flex items-center gap-2 pl-2 pr-2.5 py-1.5 rounded-full bg-[#0c2340]/95 backdrop-blur-md text-white border border-[#e6c98a]/40 shadow-[0_8px_28px_rgba(8,22,40,0.38)]">
          {/* Play / Pause Button */}
          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? 'Pause background music' : 'Play background music'}
            className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
              isPlaying
                ? 'bg-[#9b1c22] hover:bg-[#b5252c] text-white'
                : 'bg-[#f5dda4] hover:bg-[#ffe7b5] text-[#0c2340]'
            }`}
          >
            {isPlaying ? (
              <Pause className="w-3.5 h-3.5 fill-current" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
            )}
          </button>

          {/* Track Title + Status */}
          <button
            type="button"
            onClick={togglePlay}
            className="text-left min-w-0 max-w-[148px] sm:max-w-[185px] cursor-pointer pr-0.5"
          >
            <div className="flex items-center gap-1.5">
              <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.2 rounded bg-[#e6c98a]/20 text-[#f5dda4] shrink-0">
                BGM
              </span>
              <span className="text-[11.5px] font-extrabold text-white truncate">
                OC 골프방 우정은 영원해
              </span>
            </div>
            <div className="text-[10px] text-white/70 font-medium truncate leading-tight">
              {isPlaying
                ? lang === 'kr'
                  ? '재생 중 · 클릭하여 일시정지'
                  : 'Playing · Click to pause'
                : waitingForGesture
                  ? lang === 'kr'
                    ? '클릭하면 음악이 시작됩니다'
                    : 'Click to start music'
                  : lang === 'kr'
                    ? '일시정지됨 · 클릭하여 재생'
                    : 'Paused · Click to play'}
            </div>
          </button>

          {/* Volume Toggle + Popover Slider */}
          <div className="relative flex items-center">
            <button
              type="button"
              onClick={() => setShowVolume((v) => !v)}
              onDoubleClick={() => setMuted((m) => !m)}
              aria-label={muted ? 'Unmute' : 'Volume'}
              className="w-7 h-7 rounded-full hover:bg-white/15 flex items-center justify-center text-[#f5dda4] cursor-pointer transition-colors"
            >
              {muted || volume === 0 ? (
                <VolumeX className="w-3.5 h-3.5 text-white/60" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" />
              )}
            </button>

            {showVolume && (
              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2.5 px-3 py-2 rounded-xl bg-[#0c2340] border border-[#e6c98a]/40 shadow-xl flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  className="text-[#f5dda4] hover:text-white cursor-pointer"
                  aria-label="Toggle mute"
                >
                  {muted || volume === 0 ? (
                    <VolumeX className="w-3.5 h-3.5" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={muted ? 0 : volume}
                  onChange={(e) => handleVolumeChange(Number(e.target.value))}
                  aria-label="Background music volume"
                  className="w-20 accent-[#f5dda4] cursor-pointer"
                />
              </div>
            )}
          </div>

          {/* Collapse to Tiny Music Orb */}
          <button
            type="button"
            onClick={() => {
              setShowVolume(false);
              setCollapsed(true);
            }}
            title={lang === 'kr' ? '미니 아이콘으로 접기' : 'Minimize player'}
            aria-label="Minimize BGM player"
            className="w-6 h-6 rounded-full hover:bg-white/15 flex items-center justify-center text-white/65 hover:text-white cursor-pointer transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
