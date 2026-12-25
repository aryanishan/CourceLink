"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  Maximize2,
  Minimize2,
  Pause,
  PictureInPicture2,
  Play,
  Repeat,
  RotateCcw,
  RotateCw,
  Settings,
  Volume2,
  VolumeX,
} from "lucide-react";

const PLAYBACK_RATES = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;

function formatDuration(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function HomeFeatureVideo() {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const settingsRef = useRef<HTMLDivElement>(null);
  const hideControlsTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedEnd, setBufferedEnd] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [loop, setLoop] = useState(false);
  const [preloadMode, setPreloadMode] = useState<"metadata" | "auto">("metadata");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<"main" | "speed">("main");
  const [controlsVisible, setControlsVisible] = useState(true);
  const [hasStarted, setHasStarted] = useState(false);
  const [pipSupported, setPipSupported] = useState(false);

  useEffect(() => {
    setPipSupported(
      typeof document !== "undefined" && Boolean(document.pictureInPictureEnabled)
    );
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(document.fullscreenElement === containerRef.current);
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  useEffect(() => {
    const onDocDown = (e: MouseEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
        setSettingsTab("main");
      }
    };
    document.addEventListener("mousedown", onDocDown);
    return () => document.removeEventListener("mousedown", onDocDown);
  }, []);

  useEffect(() => {
    return () => {
      if (hideControlsTimer.current) clearTimeout(hideControlsTimer.current);
    };
  }, []);

  const bumpControlsVisibility = (currentlyPlaying: boolean) => {
    setControlsVisible(true);
    if (hideControlsTimer.current) clearTimeout(hideControlsTimer.current);
    if (currentlyPlaying && !settingsOpen) {
      hideControlsTimer.current = setTimeout(() => {
        setControlsVisible(false);
      }, 2400);
    }
  };

  const togglePlay = async () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      try {
        await v.play();
        setHasStarted(true);
        setPlaying(true);
        bumpControlsVisibility(true);
      } catch {
        // ignore autoplay interruption
      }
    } else {
      v.pause();
      setPlaying(false);
      setControlsVisible(true);
    }
  };

  const seekBy = (deltaSec: number) => {
    const v = videoRef.current;
    if (!v) return;
    const maxD = v.duration || duration || 0;
    const next = Math.max(0, Math.min(maxD, v.currentTime + deltaSec));
    v.currentTime = next;
    setCurrentTime(next);
    bumpControlsVisibility(playing);
  };

  const handleScrub = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = videoRef.current;
    const next = Number(e.target.value);
    if (!v) return;
    v.currentTime = next;
    setCurrentTime(next);
  };

  const toggleMute = () => {
    const v = videoRef.current;
    if (!v) return;
    const nextMuted = !v.muted;
    v.muted = nextMuted;
    setMuted(nextMuted);
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = videoRef.current;
    const val = Number(e.target.value);
    if (!v) return;
    v.volume = val;
    v.muted = val === 0;
    setVolume(val);
    setMuted(val === 0);
  };

  const changeSpeed = (rate: number) => {
    const v = videoRef.current;
    if (v) v.playbackRate = rate;
    setPlaybackRate(rate);
    setSettingsTab("main");
  };

  const toggleLoop = () => {
    const v = videoRef.current;
    const next = !loop;
    if (v) v.loop = next;
    setLoop(next);
  };

  const toggleFullscreen = async () => {
    const el = containerRef.current;
    const v = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (!el) return;
    try {
      if (document.fullscreenElement === el) {
        await document.exitFullscreen();
      } else if (el.requestFullscreen) {
        await el.requestFullscreen();
      } else if (v?.webkitEnterFullscreen) {
        v.webkitEnterFullscreen();
      }
    } catch {
      // ignore permission block
    }
  };

  const togglePip = async () => {
    const v = videoRef.current;
    if (!v) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else {
        await v.requestPictureInPicture();
      }
    } catch {
      // ignore if unsupported
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === " " || e.key.toLowerCase() === "k") {
      e.preventDefault();
      void togglePlay();
    } else if (e.key.toLowerCase() === "f") {
      e.preventDefault();
      void toggleFullscreen();
    } else if (e.key.toLowerCase() === "m") {
      e.preventDefault();
      toggleMute();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      seekBy(-5);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      seekBy(5);
    }
  };

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const bufferedPct = duration > 0 ? Math.min(100, (bufferedEnd / duration) * 100) : 0;

  return (
    <div className="space-y-3 pt-2">
      <p className="text-[14.5px] text-[#c9d1d9]">
        The following video gives a quick overview of{" "}
        <strong className="text-[#f0f2f5]">CourceLink for the Web</strong>.
      </p>

      <div
        ref={containerRef}
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onMouseMove={() => bumpControlsVisibility(playing)}
        onMouseLeave={() => {
          if (playing && !settingsOpen) setControlsVisible(false);
        }}
        className={`group relative w-full aspect-video bg-[#0a0c10] border border-[#232834] overflow-hidden select-none focus:outline-none focus:ring-2 focus:ring-[#F2B441]/60 ${
          isFullscreen ? "rounded-none" : "rounded-[10px]"
        }`}
      >
        <video
          ref={videoRef}
          src="/videos/courcelink-overview.mp4"
          poster="/videos/courcelink-thumbnail.jpg"
          preload={preloadMode}
          playsInline
          onClick={() => void togglePlay()}
          onDoubleClick={() => void toggleFullscreen()}
          onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
          onTimeUpdate={(e) => {
            const v = e.currentTarget;
            setCurrentTime(v.currentTime);
            if (v.buffered.length > 0) {
              setBufferedEnd(v.buffered.end(v.buffered.length - 1));
            }
          }}
          onPlay={() => {
            setHasStarted(true);
            setPlaying(true);
            bumpControlsVisibility(true);
          }}
          onPause={() => {
            setPlaying(false);
            setControlsVisible(true);
          }}
          onEnded={() => {
            setPlaying(false);
            setControlsVisible(true);
          }}
          className="w-full h-full object-contain bg-black cursor-pointer"
        />

        {/* Crisp Custom Thumbnail Cover before Playback Starts */}
        {!hasStarted && (
          <img
            src="/videos/courcelink-thumbnail.jpg"
            alt="CourceLink — Code in your browser, 60-second tour"
            onClick={() => void togglePlay()}
            className="absolute inset-0 w-full h-full object-cover cursor-pointer"
          />
        )}

        {/* Center Play Overlay before first play or while paused */}
        {(!playing || !hasStarted) && (
          <button
            type="button"
            onClick={() => void togglePlay()}
            aria-label="Play CourceLink overview video"
            className="absolute inset-0 z-10 m-auto w-16 h-16 rounded-full bg-[#F2B441] hover:bg-[#f5bf5b] text-[#0a0c10] flex items-center justify-center shadow-[0_0_30px_rgba(242,180,65,0.45)] ring-4 ring-black/40 transition-transform hover:scale-105"
          >
            <Play className="w-7 h-7 fill-current ml-0.5" />
          </button>
        )}

        {/* Top Title Strip during playback */}
        <div
          className={`pointer-events-none absolute top-0 left-0 right-0 px-4 py-3 bg-gradient-to-b from-black/75 to-transparent flex items-center justify-between transition-opacity duration-200 ${
            hasStarted && (controlsVisible || !playing) ? "opacity-100" : "opacity-0"
          }`}
        >
          <span className="text-[12.5px] font-medium text-[#f0f2f5] bg-black/50 px-2.5 py-1 rounded-[5px] border border-[#232834]/80">
            CourceLink Feature Overview
          </span>
          {playbackRate !== 1 && (
            <span className="text-[11px] font-mono text-[#F2B441] bg-black/60 px-2 py-0.5 rounded border border-[#F2B441]/40">
              {playbackRate}x
            </span>
          )}
        </div>

        {/* Bottom Custom Control Bar */}
        <div
          className={`absolute bottom-0 left-0 right-0 z-20 bg-gradient-to-t from-black/95 via-black/80 to-transparent pt-6 pb-2.5 px-3.5 transition-opacity duration-200 ${
            controlsVisible || !playing || settingsOpen ? "opacity-100" : "opacity-0 pointer-events-none"
          }`}
        >
          {/* Scrubber Bar */}
          <div className="relative h-4 flex items-center mb-1.5 group/scrub">
            <div className="w-full h-1 rounded-full bg-white/20 overflow-hidden relative">
              <div
                className="absolute inset-y-0 left-0 bg-white/30"
                style={{ width: `${bufferedPct}%` }}
              />
              <div
                className="absolute inset-y-0 left-0 bg-[#F2B441]"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={duration || 0}
              step={0.1}
              value={currentTime}
              onChange={handleScrub}
              aria-label="Seek video timeline"
              className="absolute inset-0 w-full opacity-0 cursor-pointer"
            />
          </div>

          {/* Controls Row */}
          <div className="flex items-center justify-between gap-2 text-[#f0f2f5]">
            {/* Left Controls */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => void togglePlay()}
                title={playing ? "Pause (Space)" : "Play (Space)"}
                className="p-1.5 rounded-[5px] hover:bg-white/15 text-[#F2B441] transition"
              >
                {playing ? (
                  <Pause className="w-4 h-4 fill-current" />
                ) : (
                  <Play className="w-4 h-4 fill-current" />
                )}
              </button>

              <button
                type="button"
                onClick={() => seekBy(-10)}
                title="Rewind 10 seconds"
                className="hidden sm:flex p-1.5 rounded-[5px] hover:bg-white/15 text-[#c9d1d9] hover:text-white transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => seekBy(10)}
                title="Forward 10 seconds"
                className="hidden sm:flex p-1.5 rounded-[5px] hover:bg-white/15 text-[#c9d1d9] hover:text-white transition"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={toggleMute}
                  title={muted ? "Unmute (M)" : "Mute (M)"}
                  className="p-1.5 rounded-[5px] hover:bg-white/15 text-[#c9d1d9] hover:text-white transition"
                >
                  {muted || volume === 0 ? (
                    <VolumeX className="w-4 h-4 text-[#FF7A8A]" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={muted ? 0 : volume}
                  onChange={handleVolumeChange}
                  aria-label="Volume"
                  className="hidden sm:block w-16 accent-[#F2B441] cursor-pointer"
                />
              </div>

              <span className="font-mono text-[11px] text-[#c9d1d9] pl-1 tabular-nums">
                {formatDuration(currentTime)} / {formatDuration(duration)}
              </span>
            </div>

            {/* Right Controls: Settings Gear + PiP + Fullscreen */}
            <div ref={settingsRef} className="relative flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setSettingsOpen((v) => !v);
                  setSettingsTab("main");
                }}
                title="Video Settings (Speed, Loop, Preload)"
                className={`p-1.5 rounded-[5px] hover:bg-white/15 transition ${
                  settingsOpen ? "bg-white/15 text-[#F2B441]" : "text-[#c9d1d9] hover:text-white"
                }`}
              >
                <Settings className="w-4 h-4" />
              </button>

              {pipSupported && (
                <button
                  type="button"
                  onClick={() => void togglePip()}
                  title="Picture in Picture"
                  className="hidden sm:flex p-1.5 rounded-[5px] hover:bg-white/15 text-[#c9d1d9] hover:text-white transition"
                >
                  <PictureInPicture2 className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                title={isFullscreen ? "Exit Fullscreen (F)" : "Fullscreen (F)"}
                className="p-1.5 rounded-[5px] hover:bg-white/15 text-[#f0f2f5] hover:text-[#F2B441] transition"
              >
                {isFullscreen ? (
                  <Minimize2 className="w-4 h-4" />
                ) : (
                  <Maximize2 className="w-4 h-4" />
                )}
              </button>

              {/* Player Settings Popover */}
              {settingsOpen && (
                <div className="absolute right-0 bottom-full mb-2 z-50 w-[230px] py-1.5 rounded-[8px] bg-[#11141a]/95 border border-[#232834] shadow-2xl text-[12px] text-[#f0f2f5] backdrop-blur">
                  {settingsTab === "main" ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setSettingsTab("speed")}
                        className="w-full px-3 py-1.5 text-left hover:bg-[#181c24] flex items-center justify-between"
                      >
                        <span>Playback Speed</span>
                        <span className="font-mono text-[#F2B441]">
                          {playbackRate === 1 ? "Normal" : `${playbackRate}x`}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={toggleLoop}
                        className="w-full px-3 py-1.5 text-left hover:bg-[#181c24] flex items-center justify-between"
                      >
                        <span className="flex items-center gap-1.5">
                          <Repeat className="w-3.5 h-3.5 text-[#8b949e]" />
                          Loop Video
                        </span>
                        <span className={loop ? "text-[#72D690] font-mono" : "text-[#8b949e] font-mono"}>
                          {loop ? "On" : "Off"}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPreloadMode((p) => (p === "metadata" ? "auto" : "metadata"))
                        }
                        className="w-full px-3 py-1.5 text-left hover:bg-[#181c24] flex items-center justify-between"
                      >
                        <span>Network Buffer</span>
                        <span className="font-mono text-[#8b949e]">
                          {preloadMode === "metadata" ? "Data Saver" : "Full"}
                        </span>
                      </button>
                      <div className="my-1 h-px bg-[#232834]" />
                      <button
                        type="button"
                        onClick={() => {
                          if (videoRef.current) {
                            videoRef.current.currentTime = 0;
                            videoRef.current.playbackRate = 1;
                          }
                          setCurrentTime(0);
                          setPlaybackRate(1);
                          setSettingsOpen(false);
                        }}
                        className="w-full px-3 py-1.5 text-left hover:bg-[#181c24] text-[#8b949e] hover:text-[#f0f2f5]"
                      >
                        Reset to Start (1x)
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setSettingsTab("main")}
                        className="w-full px-3 py-1.5 text-left border-b border-[#232834] text-[11px] font-semibold text-[#8b949e] hover:text-[#f0f2f5]"
                      >
                        ← Playback Speed
                      </button>
                      {PLAYBACK_RATES.map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => changeSpeed(r)}
                          className="w-full px-3 py-1.5 text-left hover:bg-[#181c24] flex items-center justify-between font-mono"
                        >
                          <span>{r === 1 ? "1x (Normal)" : `${r}x`}</span>
                          {playbackRate === r && <Check className="w-3.5 h-3.5 text-[#F2B441]" />}
                        </button>
                      ))}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
