import { useEffect } from 'react';
import ReactDOM from 'react-dom';

interface IncomingCallDialogProps {
  caller: { id: number; username: string; avatar?: string | null };
  onAccept: () => void;
  onDecline: () => void;
}

export default function IncomingCallDialog({ caller, onAccept, onDecline }: IncomingCallDialogProps) {
  // Auto-decline after 30 seconds
  useEffect(() => {
    const t = setTimeout(onDecline, 30000);
    return () => clearTimeout(t);
  }, [onDecline]);

  return ReactDOM.createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden">

      {/* ── Background ───────────────────────────────────────────────── */}
      <div className="absolute inset-0 bg-[#050505]" />

      {/* Brand ambient glows — matches app Dashboard */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-[#5865f2] rounded-full blur-[180px] opacity-[0.06] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-[#7113cf] rounded-full blur-[180px] opacity-[0.06] pointer-events-none" />

      {/* Green incoming glow accent */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: 'radial-gradient(ellipse 50% 40% at 50% 38%, rgba(59,165,92,0.09) 0%, transparent 70%)',
        }}
      />

      {/* Blurred avatar ambient */}
      {caller.avatar && (
        <div
          className="absolute inset-0 scale-150 opacity-[0.04] blur-[100px]"
          style={{ backgroundImage: `url(${caller.avatar})`, backgroundSize: 'cover', backgroundPosition: 'center' }}
        />
      )}

      {/* ── Content ──────────────────────────────────────────────────── */}
      <div className="relative z-10 flex flex-col items-center gap-6 select-none px-8 w-full max-w-sm">

        {/* Avatar + rings */}
        <div className="relative flex items-center justify-center mt-4">
          {/* Green pulse rings */}
          <div
            className="absolute rounded-full border border-[#3ba55c]/20 animate-ping"
            style={{ width: 220, height: 220, animationDuration: '1.6s' }}
          />
          <div
            className="absolute rounded-full border border-[#3ba55c]/25 animate-ping"
            style={{ width: 182, height: 182, animationDuration: '1.6s', animationDelay: '0.4s' }}
          />

          {/* Inner glow */}
          <div
            className="absolute rounded-full"
            style={{
              width: 160, height: 160,
              background: 'radial-gradient(circle, rgba(59,165,92,0.18) 0%, transparent 70%)',
              filter: 'blur(8px)',
            }}
          />

          {/* Spinning conic border */}
          <div
            className="absolute rounded-full"
            style={{
              width: 154, height: 154,
              background: 'conic-gradient(from 0deg, #3ba55c, #5865f2, #3ba55c)',
              padding: 2,
              borderRadius: '50%',
              animation: 'nexIncomingSpin 4s linear infinite',
            }}
          />
          <style>{`@keyframes nexIncomingSpin { to { transform: rotate(360deg); } }`}</style>

          {/* Avatar */}
          <div className="w-36 h-36 rounded-full overflow-hidden relative z-10 shadow-2xl">
            {caller.avatar ? (
              <img src={caller.avatar} alt="" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#5865f2] to-[#7113cf] flex items-center justify-center text-5xl font-bold text-white">
                {caller.username[0].toUpperCase()}
              </div>
            )}
          </div>
        </div>

        {/* Name + label */}
        <div className="text-center -mt-1">
          <h2 className="text-[26px] font-bold text-white tracking-tight leading-none">
            {caller.username}
          </h2>
          <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/6 border border-white/8">
            <i className="bx bx-phone-incoming text-[#3ba55c] text-xs" />
            <span className="text-[11px] text-white/50 tracking-wide">Входящий голосовой звонок</span>
          </div>
        </div>

        {/* Controls glass panel */}
        <div
          className="w-full flex items-center justify-center gap-10 px-10 py-5 rounded-2xl"
          style={{
            background: 'rgba(255,255,255,0.04)',
            backdropFilter: 'blur(20px)',
            border: '1px solid rgba(255,255,255,0.07)',
          }}
        >
          {/* Decline */}
          <div className="flex flex-col items-center gap-1.5">
            <button
              onClick={onDecline}
              className="w-16 h-16 rounded-full flex items-center justify-center text-white transition-all hover:scale-105 active:scale-95"
              style={{
                background: 'linear-gradient(135deg, #ed4245, #c93c3f)',
                boxShadow: '0 0 28px rgba(237,66,69,0.40), 0 4px 16px rgba(0,0,0,0.4)',
              }}
            >
              <i className="bx bx-phone-off text-2xl" />
            </button>
            <span className="text-[10px] text-white/30">Отклонить</span>
          </div>

          {/* Accept */}
          <div className="flex flex-col items-center gap-1.5">
            <button
              onClick={onAccept}
              className="w-16 h-16 rounded-full flex items-center justify-center text-white transition-all hover:scale-105 active:scale-95"
              style={{
                background: 'linear-gradient(135deg, #3ba55c, #2d8d4e)',
                boxShadow: '0 0 28px rgba(59,165,92,0.40), 0 4px 16px rgba(0,0,0,0.4)',
                animation: 'nexAcceptPulse 2s ease-in-out infinite',
              }}
            >
              <i className="bx bx-phone text-2xl" />
            </button>
            <style>{`@keyframes nexAcceptPulse { 0%,100% { box-shadow: 0 0 28px rgba(59,165,92,0.40), 0 4px 16px rgba(0,0,0,0.4); } 50% { box-shadow: 0 0 44px rgba(59,165,92,0.65), 0 4px 16px rgba(0,0,0,0.4); } }`}</style>
            <span className="text-[10px] text-white/30">Принять</span>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
