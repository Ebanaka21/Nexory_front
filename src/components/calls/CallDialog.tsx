import { useState, useRef, useEffect, useCallback } from 'react';
import ReactDOM from 'react-dom';

interface CallDialogProps {
  friend: { id: number; username: string; avatar?: string | null };
  localStream: MediaStream;
  remoteStream: MediaStream | null;
  status: 'connecting' | 'connected';
  connectedSince: number | null;
  onEnd: () => void;
  onMinimize: () => void;
}

// Animated sound wave bars — pure CSS, no audio analysis needed
function SoundWave({ active }: { active: boolean }) {
  const heights = [0.4, 0.7, 1, 0.8, 0.5, 0.9, 0.6, 1, 0.7, 0.4, 0.8, 0.5, 1, 0.7, 0.4];
  return (
    <div className="flex items-end justify-center gap-[3px] h-8">
      {heights.map((h, i) => (
        <div
          key={i}
          className="w-[3px] rounded-full transition-all"
          style={{
            height: active ? `${Math.round(h * 28)}px` : '4px',
            background: active
              ? `rgba(148, 130, 255, ${0.4 + h * 0.6})`
              : 'rgba(255,255,255,0.12)',
            animation: active ? `nexWave ${0.8 + i * 0.07}s ease-in-out infinite alternate` : 'none',
            animationDelay: `${i * 55}ms`,
          }}
        />
      ))}
      <style>{`
        @keyframes nexWave {
          0%   { transform: scaleY(0.35); }
          100% { transform: scaleY(1); }
        }
      `}</style>
    </div>
  );
}

export default function CallDialog({
  friend,
  localStream,
  remoteStream,
  status,
  connectedSince,
  onEnd,
  onMinimize,
}: CallDialogProps) {
  const [duration, setDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isExiting, setIsExiting] = useState(false);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isConnected = status === 'connected';

  // Remote audio — direct playback
  useEffect(() => {
    const audioEl = remoteAudioRef.current;
    if (!audioEl) return;
    if (!remoteStream) { audioEl.srcObject = null; return; }
    audioEl.srcObject = remoteStream;
    audioEl.play().catch(() => {});
  }, [remoteStream]);

  // Duration timer — uses connectedSince from parent so it survives minimize/restore
  useEffect(() => {
    if (!isConnected || !connectedSince) {
      if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
      setDuration(0);
      return;
    }
    setDuration(Math.floor((Date.now() - connectedSince) / 1000));
    timerRef.current = setInterval(() => {
      setDuration(Math.floor((Date.now() - connectedSince) / 1000));
    }, 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [isConnected, connectedSince]);

  const toggleMute = useCallback(() => {
    localStream.getAudioTracks().forEach(t => { t.enabled = !t.enabled; });
    setIsMuted(prev => !prev);
  }, [localStream]);

  const handleMinimize = useCallback(() => {
    setIsExiting(true);
    setTimeout(() => { setIsExiting(false); onMinimize(); }, 320);
  }, [onMinimize]);

  const fmt = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;

  return ReactDOM.createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden"
      style={{ animation: isExiting ? 'nexDlgExit 0.32s cubic-bezier(0.4,0,1,1) forwards' : 'nexDlgEnter 0.38s cubic-bezier(0.22,1,0.36,1) forwards' }}
    >
      <style>{`
        @keyframes nexDlgEnter { from { opacity:0; transform:scale(1.05); } to { opacity:1; transform:scale(1); } }
        @keyframes nexDlgExit  { from { opacity:1; transform:scale(1);    } to { opacity:0; transform:scale(0.9); } }
      `}</style>

      {/* ── Background layers ─────────────────────────────────────────── */}
      <div className="absolute inset-0 bg-[#050505]" />

      {/* Brand ambient glows — matches app Dashboard */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-[#5865f2] rounded-full blur-[180px] opacity-[0.06] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-[#7113cf] rounded-full blur-[180px] opacity-[0.06] pointer-events-none" />

      {/* Blurred avatar as ambient backdrop */}
      {friend.avatar && (
        <div
          className="absolute inset-0 scale-150 opacity-[0.04] blur-[100px]"
          style={{ backgroundImage: `url(${friend.avatar})`, backgroundSize: 'cover', backgroundPosition: 'center' }}
        />
      )}

      {/* ── Minimize button ───────────────────────────────────────────── */}
      <button
        onClick={handleMinimize}
        className="absolute top-5 right-5 z-10 w-8 h-8 rounded-full bg-white/8 border border-white/10 hover:bg-white/14 flex items-center justify-center text-white/50 hover:text-white/80 transition-all"
        title="Свернуть"
      >
        <i className="bx bx-chevron-down text-lg" />
      </button>

      {/* ── Main content ──────────────────────────────────────────────── */}
      <div className="relative z-10 flex flex-col items-center gap-6 select-none px-8 w-full max-w-sm">

        {/* Avatar */}
        <div className="relative flex items-center justify-center mt-4">
          {/* Soft glow behind avatar */}
          <div
            className="absolute rounded-full"
            style={{
              width: 160, height: 160,
              background: 'radial-gradient(circle, rgba(88,65,242,0.15) 0%, transparent 70%)',
              filter: 'blur(14px)',
            }}
          />
          <div className="w-36 h-36 rounded-full overflow-hidden relative z-10 shadow-2xl">
            {friend.avatar ? (
              <img src={friend.avatar} alt="" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#5865f2] to-[#7113cf] flex items-center justify-center text-5xl font-bold text-white">
                {friend.username[0].toUpperCase()}
              </div>
            )}
          </div>
        </div>

        {/* Name */}
        <div className="text-center -mt-1">
          <h2 className="text-[26px] font-bold text-white tracking-tight leading-none">
            {friend.username}
          </h2>

          {/* Status pill */}
          <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/6 border border-white/8">
            {isConnected ? (
              <>
                <span className="w-1.5 h-1.5 rounded-full bg-[#3ba55c] animate-pulse" />
                <span className="text-[11px] font-mono text-white/60 tracking-widest">{fmt(duration)}</span>
              </>
            ) : (
              <>
                <span className="w-1.5 h-1.5 rounded-full bg-[#8a8e94] animate-pulse" />
                <span className="text-[11px] text-white/40 tracking-wide">Подключение...</span>
              </>
            )}
          </div>
        </div>

        {/* Sound wave */}
        <SoundWave active={isConnected && !isMuted} />

        {/* Controls glass panel */}
        <div
          className="w-full flex items-center justify-center gap-6 px-8 py-5 rounded-2xl"
          style={{
            background: 'rgba(255,255,255,0.04)',
            backdropFilter: 'blur(20px)',
            border: '1px solid rgba(255,255,255,0.07)',
          }}
        >
          {/* Mute */}
          <div className="flex flex-col items-center gap-1.5">
            <button
              onClick={toggleMute}
              className={`w-13 h-13 w-[52px] h-[52px] rounded-full flex items-center justify-center transition-all ${
                isMuted
                  ? 'bg-white/20 text-white ring-1 ring-white/25 shadow-lg'
                  : 'bg-white/8 text-white/55 hover:bg-white/14 hover:text-white/80'
              }`}
            >
              <i className={`bx ${isMuted ? 'bx-microphone-off' : 'bx-microphone'} text-xl`} />
            </button>
            <span className="text-[10px] text-white/30">{isMuted ? 'Вкл. звук' : 'Выкл. звук'}</span>
          </div>

          {/* End call — center, larger */}
          <div className="flex flex-col items-center gap-1.5">
            <button
              onClick={onEnd}
              className="w-16 h-16 rounded-full flex items-center justify-center text-white transition-all hover:scale-105 active:scale-95"
              style={{
                background: 'linear-gradient(135deg, #ed4245, #c93c3f)',
                boxShadow: '0 0 28px rgba(237,66,69,0.45), 0 4px 16px rgba(0,0,0,0.4)',
              }}
            >
              <i className="bx bx-phone-off text-2xl" />
            </button>
            <span className="text-[10px] text-white/30">Завершить</span>
          </div>

          {/* Minimize */}
          <div className="flex flex-col items-center gap-1.5">
            <button
              onClick={handleMinimize}
              className="w-[52px] h-[52px] rounded-full flex items-center justify-center bg-white/8 text-white/55 hover:bg-white/14 hover:text-white/80 transition-all"
            >
              <i className="bx bx-minus text-xl" />
            </button>
            <span className="text-[10px] text-white/30">Свернуть</span>
          </div>
        </div>
      </div>

      <audio ref={remoteAudioRef} autoPlay playsInline />
    </div>,
    document.body,
  );
}
