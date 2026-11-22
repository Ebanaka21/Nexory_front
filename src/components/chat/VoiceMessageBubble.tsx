import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { VOICE_API_BASE, voiceApi } from '../../api/voiceAxios';

interface VoiceMessageBubbleProps {
  src: string;
  durationMs: number;
  waveform?: number[];
  isOwn: boolean;
}

const SPEEDS = [1, 1.5, 2] as const;
type Speed = typeof SPEEDS[number];

export default function VoiceMessageBubble({ src, durationMs, waveform, isOwn }: VoiceMessageBubbleProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const realDurationSec = durationMs / 1000;
  const [speed, setSpeed] = useState<Speed>(1);
  const [loading, setLoading] = useState(false);

  // Web Audio API refs
  const ctxRef = useRef<AudioContext | null>(null);
  const bufferRef = useRef<AudioBuffer | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const animRef = useRef<number>(0);
  // Playback position tracking
  const ctxStartRef = useRef<number>(0); // audioCtx.currentTime when current segment started
  const offsetRef = useRef<number>(0);   // seconds into the buffer where current segment started
  const speedRef = useRef<number>(speed);
  const isPlayingRef = useRef(false);

  const bars = useMemo(
    () => (waveform && waveform.length > 0 ? waveform : generateFakeBars(48)),
    [waveform],
  );

  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  useEffect(() => {
    return () => {
      cancelAnimationFrame(animRef.current);
      stopSource();
      ctxRef.current?.close().catch(() => {});
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function stopSource(manual = false) {
    if (sourceRef.current) {
      sourceRef.current.onended = null;
      try { sourceRef.current.stop(); } catch { /* already stopped */ }
      sourceRef.current = null;
    }
    if (manual) {
      // Save offset so resuming works
      const ctx = ctxRef.current;
      if (ctx) {
        const elapsed = (ctx.currentTime - ctxStartRef.current) * speedRef.current;
        offsetRef.current = Math.min(offsetRef.current + elapsed, bufferRef.current?.duration ?? 0);
      }
    }
  }

  function getCurrentPositionSec(): number {
    const ctx = ctxRef.current;
    const buf = bufferRef.current;
    if (!ctx || !buf) return 0;
    const elapsed = (ctx.currentTime - ctxStartRef.current) * speedRef.current;
    return Math.min(offsetRef.current + elapsed, buf.duration);
  }

  const tick = useCallback(() => {
    if (!isPlayingRef.current) return;
    const pos = getCurrentPositionSec();
    const dur = bufferRef.current?.duration ?? realDurationSec;
    setCurrentTimeSec(Math.floor(pos));
    setProgress(dur > 0 ? pos / dur : 0);
    animRef.current = requestAnimationFrame(tick);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [realDurationSec]);

  const startSource = useCallback((offset: number, currentSpeed: number) => {
    const ctx = ctxRef.current!;
    const buffer = bufferRef.current!;

    if (!gainRef.current) {
      gainRef.current = ctx.createGain();
      gainRef.current.connect(ctx.destination);
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = currentSpeed;
    source.connect(gainRef.current);

    source.onended = () => {
      // Only treat as natural end if we're still "playing" (not manually paused)
      if (!isPlayingRef.current) return;
      isPlayingRef.current = false;
      cancelAnimationFrame(animRef.current);
      offsetRef.current = 0;
      setIsPlaying(false);
      setProgress(0);
      setCurrentTimeSec(0);
    };

    ctxStartRef.current = ctx.currentTime;
    offsetRef.current = offset;
    source.start(0, offset);
    sourceRef.current = source;
  }, []);

  const loadBuffer = useCallback(async (): Promise<boolean> => {
    if (bufferRef.current) return true;
    try {
      setLoading(true);
      const ctx = new AudioContext();
      ctxRef.current = ctx;
      const base = new URL(VOICE_API_BASE || window.location.origin, window.location.origin);
      const voiceUrl = new URL(src, base);
      if (
        voiceUrl.origin !== base.origin ||
        !/^\/api\/voice\/files?\/[^/%?#]+$/.test(voiceUrl.pathname)
      ) {
        throw new Error('Invalid voice attachment URL');
      }
      const response = await voiceApi.get<ArrayBuffer>(voiceUrl.href, { responseType: 'arraybuffer' });
      const buffer = await ctx.decodeAudioData(response.data);
      bufferRef.current = buffer;
      // Do NOT use buffer.duration for display — WebM Duration metadata can be wrong
      // (wrong encoder timestamps, legacy uploads). durationMs from the DB is authoritative.
      return true;
    } catch (e) {
      console.error('[VoiceMessageBubble] Failed to load audio:', e);
      return false;
    } finally {
      setLoading(false);
    }
  }, [src]);

  const togglePlay = useCallback(async () => {
    if (isPlayingRef.current) {
      // Pause
      isPlayingRef.current = false;
      cancelAnimationFrame(animRef.current);
      stopSource(true);
      setIsPlaying(false);
      return;
    }

    // Resume / start
    const ok = await loadBuffer();
    if (!ok) return;

    // Resume AudioContext if suspended (browser autoplay policy)
    if (ctxRef.current?.state === 'suspended') {
      await ctxRef.current.resume();
    }

    isPlayingRef.current = true;
    setIsPlaying(true);
    startSource(offsetRef.current, speedRef.current);
    animRef.current = requestAnimationFrame(tick);
  }, [loadBuffer, startSource, tick]);

  // Speed change during playback: restart from current position
  const cycleSpeed = useCallback(() => {
    const nextIdx = (SPEEDS.indexOf(speed) + 1) % SPEEDS.length;
    const nextSpeed = SPEEDS[nextIdx];
    setSpeed(nextSpeed);
    speedRef.current = nextSpeed;

    if (isPlayingRef.current && sourceRef.current && ctxRef.current) {
      const pos = getCurrentPositionSec();
      stopSource(false);
      startSource(pos, nextSpeed);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speed, startSource]);

  const handleBarClick = useCallback((index: number) => {
    const dur = bufferRef.current?.duration ?? realDurationSec;
    if (dur <= 0) return;
    const targetSec = (index / bars.length) * dur;

    if (isPlayingRef.current) {
      stopSource(false);
      startSource(targetSec, speedRef.current);
    } else {
      offsetRef.current = targetSec;
    }
    setProgress(index / bars.length);
    setCurrentTimeSec(Math.floor(targetSec));
  }, [bars.length, realDurationSec, startSource]);

  const formatTime = (sec: number) => {
    const s = Math.floor(sec);
    const m = Math.floor(s / 60);
    return `${m}:${(s % 60).toString().padStart(2, '0')}`;
  };

  const displayTime = isPlaying || currentTimeSec > 0
    ? formatTime(currentTimeSec)
    : formatTime(realDurationSec);

  return (
    <div className="flex items-center gap-3 p-2 min-w-[220px] max-w-[320px]">
      <button
        onClick={togglePlay}
        disabled={loading}
        className={`w-10 h-10 flex items-center justify-center rounded-full shrink-0 transition-colors ${
          isOwn
            ? 'bg-white/20 hover:bg-white/30 text-white'
            : 'bg-[#5865f2]/20 hover:bg-[#5865f2]/30 text-[#5865f2]'
        } ${loading ? 'opacity-50 cursor-wait' : ''}`}
      >
        <i className={`bx ${loading ? 'bx-loader-alt animate-spin' : isPlaying ? 'bx-pause' : 'bx-play'} text-xl`} />
      </button>

      <div className="flex-1 flex flex-col gap-1">
        <div className="flex items-center gap-[2px] h-6 cursor-pointer">
          {bars.map((v, i) => {
            const filled = i / bars.length <= progress;
            return (
              <div
                key={i}
                onClick={() => handleBarClick(i)}
                className={`w-[3px] rounded-full transition-colors duration-100 ${
                  filled
                    ? isOwn ? 'bg-white' : 'bg-[#5865f2]'
                    : isOwn ? 'bg-white/30' : 'bg-[#5865f2]/30'
                }`}
                style={{ height: `${Math.max(3, v * 24)}px` }}
              />
            );
          })}
        </div>

        <div className="flex items-center justify-between">
          <span className={`text-[11px] font-mono ${isOwn ? 'text-white/60' : 'text-[#8a8e94]'}`}>
            {displayTime}
          </span>
          <button
            onClick={cycleSpeed}
            className={`text-[10px] font-bold px-1 rounded transition-opacity hover:opacity-100 ${
              isOwn ? 'text-white/60' : 'text-[#8a8e94]'
            } ${speed !== 1 ? 'opacity-100' : 'opacity-50'}`}
            title="Скорость воспроизведения"
          >
            {speed}x
          </button>
        </div>
      </div>
    </div>
  );
}

function generateFakeBars(count: number): number[] {
  const bars: number[] = [];
  for (let i = 0; i < count; i++) {
    bars.push(0.2 + Math.random() * 0.6);
  }
  return bars;
}
