/**
 * FloatingCallWindow — persistent mini call widget for page navigation.
 *
 * Behaviour:
 *  - Hidden on /dialogs (full CallDialog in MessageDialog handles it there).
 *  - Visible on all other pages when there is an active or incoming call.
 *  - Draggable anywhere on screen via mouse or touch.
 *  - Optional Picture-in-Picture mode (Document PiP API, Chrome 116+).
 *  - Shows a reconnecting indicator when WebRTC connection drops temporarily.
 */

import React, {
  useState,
  useRef,
  useEffect,
  useCallback,
  createRef,
} from 'react';
import ReactDOM from 'react-dom';
import { useLocation } from 'react-router-dom';
import { useCallContext } from '../../contexts/CallContext';
import IncomingCallDialog from './IncomingCallDialog';

// ─── Duration hook ───────────────────────────────────────────────────────────

function useCallDuration(active: boolean): string {
  const [seconds, setSeconds] = useState(0);
  const startRef = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!active) {
      if (timerRef.current) clearInterval(timerRef.current);
      setSeconds(0);
      startRef.current = null;
      return;
    }
    startRef.current = Date.now();
    timerRef.current = setInterval(() => {
      if (startRef.current) setSeconds(Math.floor((Date.now() - startRef.current) / 1000));
    }, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [active]);

  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

// ─── PiP helpers ────────────────────────────────────────────────────────────��

declare global {
  interface Window {
    documentPictureInPicture?: {
      requestWindow(options?: {
        width?: number;
        height?: number;
        disallowReturnToOpener?: boolean;
        preferInitialWindowPlacement?: boolean;
      }): Promise<Window & typeof globalThis>;
    };
  }
}

const pipSupported = typeof window !== 'undefined' && 'documentPictureInPicture' in window;

async function openPiPWindow(
  content: HTMLElement,
  onClose: () => void,
): Promise<(Window & typeof globalThis) | null> {
  if (!window.documentPictureInPicture) return null;

  try {
    const pipWin = await window.documentPictureInPicture.requestWindow({
      width: 308,
      height: 90,
      preferInitialWindowPlacement: true,
    });

    // Copy stylesheets so Tailwind works inside PiP
    [...document.styleSheets].forEach(sheet => {
      try {
        if (sheet.href) {
          const link = pipWin.document.createElement('link');
          link.rel = 'stylesheet';
          link.href = sheet.href;
          pipWin.document.head.appendChild(link);
        } else {
          const rules = [...sheet.cssRules].map(r => r.cssText).join('');
          const style = pipWin.document.createElement('style');
          style.textContent = rules;
          pipWin.document.head.appendChild(style);
        }
      } catch {
        // cross-origin sheets — skip
      }
    });

    pipWin.document.body.style.cssText =
      'margin:0;background:#1e1f22;color:#fff;overflow:hidden;';
    pipWin.document.body.appendChild(content);
    pipWin.addEventListener('pagehide', onClose);

    return pipWin;
  } catch {
    return null;
  }
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function FloatingCallWindow() {
  const location = useLocation();
  const {
    activeCall,
    incomingCall,
    callFriend,
    isReconnecting,
    isCallMinimized,
    setCallMinimized,
    handleEndActiveCall,
    handleAcceptIncoming,
    handleDeclineIncoming,
  } = useCallContext();

  const [isMuted, setIsMuted] = useState(false);
  const [pipActive, setPipActive] = useState(false);
  const [cardExiting, setCardExiting] = useState(false);
  const pipWinRef = useRef<(Window & typeof globalThis) | null>(null);
  const pipRootRef = useRef<ReturnType<typeof ReactDOM.createRoot> | null>(null);

  // Draggable position
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const posInitRef = useRef(false);
  const dragging = useRef(false);
  const dragStart = useRef({ mouseX: 0, mouseY: 0, posX: 0, posY: 0 });

  const isConnected = activeCall?.status === 'connected';
  const duration = useCallDuration(isConnected && !pipActive);

  // On /dialogs MessageDialog shows CallDialog — we stay hidden
  const isOnDialogs = location.pathname.startsWith('/dialogs');

  // ── Initialize position — centered when call starts ───────────────────

  const centerCard = useCallback(() => {
    setPos({
      x: Math.max(0, (window.innerWidth - 220) / 2),
      y: Math.max(0, (window.innerHeight - 280) / 2),
    });
  }, []);

  useEffect(() => {
    if (activeCall && !posInitRef.current) {
      centerCard();
      posInitRef.current = true;
    }
    if (!activeCall) {
      posInitRef.current = false;
      setIsMuted(false);
      setCardExiting(false);
    }
  }, [activeCall, centerCard]);

  // Re-center when returning from PiP
  useEffect(() => {
    if (!pipActive && activeCall) {
      centerCard();
    }
  }, [pipActive, activeCall, centerCard]);

  // ── Dragging ────────────────────────────────────────────────────────────

  const onMouseDown = useCallback((e: React.MouseEvent) => {
    dragging.current = true;
    dragStart.current = {
      mouseX: e.clientX,
      mouseY: e.clientY,
      posX: pos.x,
      posY: pos.y,
    };
    e.preventDefault();
  }, [pos]);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!dragging.current) return;
      setPos({
        x: dragStart.current.posX + e.clientX - dragStart.current.mouseX,
        y: dragStart.current.posY + e.clientY - dragStart.current.mouseY,
      });
    };
    const onUp = () => { dragging.current = false; };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  // Touch drag (mobile)
  const onTouchStart = useCallback((e: React.TouchEvent) => {
    const t = e.touches[0];
    dragging.current = true;
    dragStart.current = { mouseX: t.clientX, mouseY: t.clientY, posX: pos.x, posY: pos.y };
  }, [pos]);

  useEffect(() => {
    const onMove = (e: TouchEvent) => {
      if (!dragging.current) return;
      const t = e.touches[0];
      setPos({
        x: dragStart.current.posX + t.clientX - dragStart.current.mouseX,
        y: dragStart.current.posY + t.clientY - dragStart.current.mouseY,
      });
    };
    const onEnd = () => { dragging.current = false; };
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onEnd);
    return () => {
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onEnd);
    };
  }, []);

  // ── Mute ────────────────────────────────────────────────────────────────

  const toggleMute = useCallback(() => {
    activeCall?.stream.getAudioTracks().forEach(t => { t.enabled = isMuted; });
    setIsMuted(prev => !prev);
  }, [activeCall, isMuted]);

  // ── Picture-in-Picture ──────────────────────────────────────────────────

  const openPiP = useCallback(async () => {
    if (!pipSupported || pipActive || !activeCall || !callFriend) return;

    // Animate card out first
    setCardExiting(true);
    await new Promise(r => setTimeout(r, 260));

    const container = document.createElement('div');
    container.style.cssText = 'padding:8px;font-family:system-ui,sans-serif;';

    const pipWin = await openPiPWindow(container, () => {
      pipRootRef.current?.unmount();
      pipRootRef.current = null;
      pipWinRef.current = null;
      setCardExiting(false);
      setPipActive(false);
    });

    if (!pipWin) { setCardExiting(false); return; }
    pipWinRef.current = pipWin;
    setPipActive(true);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { createRoot } = await import('react-dom/client') as any;
    const root = createRoot(container);
    pipRootRef.current = root;

    const PiPContent = () => {
      const [pipMuted, setPipMuted] = useState(isMuted);
      const [pipDuration, setPipDuration] = useState(duration);

      useEffect(() => {
        const t = setInterval(() => {
          if (activeCall?.status === 'connected') {
            const elapsed = Math.floor(
              (Date.now() - ((activeCall as unknown as { _startedAt?: number })._startedAt ?? Date.now())) / 1000
            );
            void elapsed; // duration is tracked by parent, just update the text
          }
        }, 1000);
        return () => clearInterval(t);
      }, []);

      return (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '8px 12px',
          background: '#1e1f22',
          borderRadius: 12,
          color: '#fff',
        }}>
          <div style={{
            width: 36, height: 36, borderRadius: '50%',
            background: 'linear-gradient(135deg, #5865f2, #7113cf)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 14, fontWeight: 700, flexShrink: 0,
          }}>
            {callFriend.username[0].toUpperCase()}
          </div>

          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {callFriend.username}
            </div>
            <div style={{ fontSize: 11, color: '#8a8e94' }}>
              {isReconnecting ? 'Reconnecting...' : activeCall.status === 'connected' ? duration : 'Connecting...'}
            </div>
          </div>

          <button
            onClick={() => { setPipMuted(m => !m); toggleMute(); }}
            style={{
              width: 32, height: 32, borderRadius: '50%', border: 'none', cursor: 'pointer',
              background: pipMuted ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.1)',
              color: '#fff', fontSize: 16, display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}
          >
            <i className={`bx ${pipMuted ? 'bx-microphone-off' : 'bx-microphone'}`} style={{ fontSize: 16, lineHeight: 1 }} />
          </button>

          <button
            onClick={() => { pipWin.close(); handleEndActiveCall(); }}
            style={{
              width: 32, height: 32, borderRadius: '50%', border: 'none', cursor: 'pointer',
              background: '#ed4245', color: '#fff', fontSize: 16,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}
          >
            <i className="bx bx-phone-off" style={{ fontSize: 16, lineHeight: 1 }} />
          </button>
        </div>
      );
    };

    root.render(<PiPContent />);
  }, [pipActive, activeCall, callFriend, isMuted, duration, isReconnecting, toggleMute, handleEndActiveCall]);

  // Cleanup PiP on call end
  useEffect(() => {
    if (!activeCall && pipWinRef.current) {
      pipRootRef.current?.unmount();
      pipWinRef.current.close();
      pipWinRef.current = null;
      pipRootRef.current = null;
      setPipActive(false);
    }
  }, [activeCall]);

  // ── Render ──────────────────────────────────────────────────────────────

  if (!activeCall && !incomingCall) return null;
  // On /dialogs: hide the floating bar unless the user minimized the full dialog
  if (isOnDialogs && !isCallMinimized) return null;

  return ReactDOM.createPortal(
    <>
      {/* Incoming call on other pages */}
      {incomingCall && (
        <IncomingCallDialog
          caller={incomingCall.caller}
          onAccept={handleAcceptIncoming}
          onDecline={handleDeclineIncoming}
        />
      )}

      {/* Mini floating card — hidden while PiP is active */}
      {activeCall && callFriend && !pipActive && (
        <div
          style={{
            position: 'fixed',
            left: pos.x,
            top: pos.y,
            zIndex: 9998,
            userSelect: 'none',
            touchAction: 'none',
            width: 220,
            animation: cardExiting
              ? 'nexCardExit 0.26s cubic-bezier(0.4,0,1,1) forwards'
              : 'nexCardEnter 0.4s cubic-bezier(0.34,1.56,0.64,1) forwards',
          }}
        >
          <style>{`
            @keyframes nexCardEnter {
              from { opacity: 0; transform: scale(0.82) translateY(16px); }
              to   { opacity: 1; transform: scale(1) translateY(0); }
            }
            @keyframes nexCardExit {
              from { opacity: 1; transform: scale(1) translateY(0); }
              to   { opacity: 0; transform: scale(0.78) translateY(-12px); }
            }
            @keyframes nexFloatWave {
              0%   { transform: scaleY(0.3); }
              100% { transform: scaleY(1); }
            }
            @keyframes nexFloatGlow {
              0%,100% { opacity: 0.5; }
              50%      { opacity: 1; }
            }
          `}</style>

          <div
            className="rounded-[22px] overflow-hidden"
            style={{
              background: 'rgba(10,10,14,0.96)',
              backdropFilter: 'blur(28px)',
              border: isReconnecting
                ? '1px solid rgba(237,66,69,0.4)'
                : '1px solid rgba(255,255,255,0.07)',
              boxShadow: 'none',
            }}
          >
            {/* ── Avatar hero section ── */}
            <div
              className="relative flex flex-col items-center pt-5 pb-4 cursor-grab active:cursor-grabbing overflow-hidden"
              onMouseDown={onMouseDown}
              onTouchStart={onTouchStart}
            >
              {/* Blurred avatar ambient bg */}
              {callFriend.avatar && (
                <div
                  className="absolute inset-0 scale-150 opacity-[0.12]"
                  style={{
                    backgroundImage: `url(${callFriend.avatar})`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                    filter: 'blur(20px)',
                  }}
                />
              )}
              {/* Brand glow */}
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background: isConnected
                    ? 'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(88,101,242,0.18) 0%, transparent 70%)'
                    : 'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(88,101,242,0.08) 0%, transparent 70%)',
                }}
              />

              {/* Restore pill — top right */}
              {isCallMinimized && (
                <button
                  onClick={e => {
                    e.stopPropagation();
                    setCardExiting(true);
                    setTimeout(() => { setCardExiting(false); setCallMinimized(false); }, 260);
                  }}
                  className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full flex items-center justify-center text-white/40 hover:text-white hover:bg-white/12 transition-all z-10"
                  title="Развернуть"
                >
                  <i className="bx bx-expand-alt text-xs" />
                </button>
              )}

              {/* Avatar */}
              <div className="relative z-10 flex items-center justify-center mb-3">
                <div className="w-16 h-16 rounded-full overflow-hidden" style={{ boxShadow: '0 4px 20px rgba(0,0,0,0.5)' }}>
                  {callFriend.avatar ? (
                    <img src={callFriend.avatar} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-[#5865f2] to-[#7113cf] flex items-center justify-center text-xl font-bold text-white">
                      {callFriend.username[0].toUpperCase()}
                    </div>
                  )}
                </div>
                {/* Live dot */}
                {isConnected && (
                  <span
                    className="absolute bottom-0.5 right-0.5 z-20 w-3.5 h-3.5 rounded-full bg-[#3ba55c] border-2 border-[#0a0a0e]"
                    style={{ animation: 'nexFloatGlow 2s ease-in-out infinite' }}
                  />
                )}
              </div>

              {/* Name */}
              <div className="relative z-10 text-white text-[14px] font-semibold tracking-tight">
                {callFriend.username}
              </div>

              {/* Status + timer */}
              <div className="relative z-10 flex items-center gap-1.5 mt-1">
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{
                    background: isReconnecting ? '#ed4245' : isConnected ? '#3ba55c' : '#8a8e94',
                    animation: 'nexFloatGlow 1.5s ease-in-out infinite',
                  }}
                />
                <span
                  className="text-[11px] font-mono tracking-wider"
                  style={{ color: isReconnecting ? '#ed4245' : isConnected ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.3)' }}
                >
                  {isReconnecting ? 'Переподключение...' : isConnected ? duration : 'Подключение...'}
                </span>
              </div>

              {/* Mini sound wave */}
              {isConnected && !isMuted && (
                <div className="relative z-10 flex items-end justify-center gap-[2px] h-4 mt-2">
                  {[0.4, 0.7, 1, 0.6, 0.9, 0.5, 0.8, 1, 0.6, 0.4].map((h, i) => (
                    <div
                      key={i}
                      className="w-[2px] rounded-full bg-[#5865f2]"
                      style={{
                        height: `${Math.round(h * 14)}px`,
                        opacity: 0.5 + h * 0.5,
                        animation: `nexFloatWave ${0.7 + i * 0.08}s ease-in-out infinite alternate`,
                        animationDelay: `${i * 60}ms`,
                      }}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* ── Controls ── */}
            <div
              className="flex items-center gap-1 p-2"
              style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}
            >
              {/* Mute */}
              <button
                onClick={e => { e.stopPropagation(); toggleMute(); }}
                className="flex-1 h-9 rounded-[14px] flex items-center justify-center gap-1 text-[11px] font-medium transition-all hover:scale-[1.02] active:scale-95"
                style={{
                  background: isMuted ? 'rgba(237,66,69,0.14)' : 'rgba(255,255,255,0.06)',
                  color: isMuted ? '#ed4245' : 'rgba(255,255,255,0.5)',
                  border: isMuted ? '1px solid rgba(237,66,69,0.25)' : '1px solid rgba(255,255,255,0.05)',
                }}
              >
                <i className={`bx ${isMuted ? 'bx-microphone-off' : 'bx-microphone'} text-base`} />
                <span>{isMuted ? 'Вкл.' : 'Выкл.'}</span>
              </button>

              {/* PiP */}
              {pipSupported && (
                <button
                  onClick={e => { e.stopPropagation(); void openPiP(); }}
                  className="w-9 h-9 rounded-[14px] flex items-center justify-center transition-all hover:scale-[1.02] active:scale-95"
                  style={{
                    background: 'rgba(255,255,255,0.06)',
                    color: 'rgba(255,255,255,0.4)',
                    border: '1px solid rgba(255,255,255,0.05)',
                  }}
                  title="Pop out"
                >
                  <i className="bx bx-window-open text-base" />
                </button>
              )}

              {/* End call */}
              <button
                onClick={e => { e.stopPropagation(); void handleEndActiveCall(); }}
                className="flex-1 h-9 rounded-[14px] flex items-center justify-center gap-1 text-[11px] font-medium text-white transition-all hover:scale-[1.02] active:scale-95"
                style={{
                  background: 'linear-gradient(135deg, #ed4245, #c93c3f)',
                  boxShadow: '0 0 18px rgba(237,66,69,0.4)',
                  border: '1px solid rgba(237,66,69,0.3)',
                }}
              >
                <i className="bx bx-phone-off text-base" />
                <span>Сброс</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>,
    document.body,
  );
}
