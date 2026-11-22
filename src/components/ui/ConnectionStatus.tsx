import { useState, useEffect, useRef } from 'react';
import ReactDOM from 'react-dom';
import { useWebSocket } from '../../hooks/useWebSocket';
import type { User } from '../../types/types';

type Status = 'connected' | 'reconnecting' | 'failed' | null;

interface Fragment {
  id: number;
  // position within the banner
  left: number;
  top: number;
  width: number;
  height: number;
  // absolute screen position
  absX: number;
  absY: number;
  // flight target
  tx: number;
  ty: number;
  rotate: number;
  delay: number;
  duration: number;
}

interface ConnectionStatusProps {
  user: User | null;
}

const COLORS = {
  reconnecting: {
    bg: 'rgba(11, 6, 16, 0.92)',
    border: 'rgba(255,255,255,0.08)',
    text: '#b5bac1',
    shadow: 'rgba(0,0,0,0.4)',
  },
  connected: {
    bg: 'rgba(88, 101, 242, 0.12)',
    border: 'rgba(88, 101, 242, 0.25)',
    text: '#5865f2',
    shadow: 'rgba(88, 101, 242, 0.15)',
  },
  failed: {
    bg: 'rgba(237, 66, 69, 0.12)',
    border: 'rgba(237, 66, 69, 0.25)',
    text: '#ed4245',
    shadow: 'rgba(237, 66, 69, 0.15)',
  },
} as const;

const COLS = 10;
const ROWS = 3;
const SILENT_RECONNECT_DELAY_MS = 1500;

export default function ConnectionStatus({ user }: ConnectionStatusProps) {
  const { socket } = useWebSocket(user);
  const [status, setStatus] = useState<Status>(null);
  const [attempt, setAttempt] = useState(0);
  const [entering, setEntering] = useState(false);
  const [dissolving, setDissolving] = useState(false);
  const [fragments, setFragments] = useState<Fragment[]>([]);
  const [snapshotStyle, setSnapshotStyle] = useState<React.CSSProperties>({});
  const bannerRef = useRef<HTMLDivElement>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dissolveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const enterTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectRevealTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wasDisconnectedRef = useRef(false);
  const latestAttemptRef = useRef(0);
  const statusRef = useRef<Status>(null);
  const visibleRef = useRef(false);

  const clearAllTimers = () => {
    if (hideTimerRef.current) { clearTimeout(hideTimerRef.current); hideTimerRef.current = null; }
    if (dissolveTimerRef.current) { clearTimeout(dissolveTimerRef.current); dissolveTimerRef.current = null; }
    if (enterTimerRef.current) { clearTimeout(enterTimerRef.current); enterTimerRef.current = null; }
    if (reconnectRevealTimerRef.current) { clearTimeout(reconnectRevealTimerRef.current); reconnectRevealTimerRef.current = null; }
  };

  const showStatusBanner = (nextStatus: Exclude<Status, null>) => {
    const wasVisible = visibleRef.current;
    statusRef.current = nextStatus;
    setStatus(nextStatus);
    visibleRef.current = true;

    if (!wasVisible) {
      setEntering(true);
      enterTimerRef.current = setTimeout(() => setEntering(false), 500);
    }
  };

  const doDissolve = () => {
    const el = bannerRef.current;
    const currentStatus = statusRef.current;
    if (!el || !currentStatus) {
      statusRef.current = null;
      setStatus(null);
      visibleRef.current = false;
      return;
    }

    const rect = el.getBoundingClientRect();
    const palette = COLORS[currentStatus];
    const cellW = rect.width / COLS;
    const cellH = rect.height / ROWS;
    const created: Fragment[] = [];

    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        const cx = (col + 0.5) / COLS - 0.5; // -0.5 to 0.5 from center
        const cy = (row + 0.5) / ROWS - 0.5;
        const angle = Math.atan2(cy, cx) + (Math.random() - 0.5) * 0.8;
        const dist = 80 + Math.random() * 180;

        created.push({
          id: row * COLS + col,
          left: col * cellW,
          top: row * cellH,
          width: cellW + 0.5, // slight overlap to avoid gaps
          height: cellH + 0.5,
          absX: rect.left + col * cellW,
          absY: rect.top + row * cellH,
          tx: Math.cos(angle) * dist,
          ty: Math.sin(angle) * dist + (Math.random() * 40 - 20),
          rotate: (Math.random() - 0.5) * 90,
          delay: Math.random() * 80,
          duration: 450 + Math.random() * 250,
        });
      }
    }

    // Capture the banner's visual style for cloning onto fragments
    setSnapshotStyle({
      width: rect.width,
      height: rect.height,
      backgroundColor: palette.bg,
      border: `1px solid ${palette.border}`,
      borderRadius: '0.75rem',
      boxShadow: `0 8px 32px ${palette.shadow}`,
    });

    setDissolving(true);
    setFragments(created);
    // Hide the real banner immediately by nulling status after a frame
    requestAnimationFrame(() => {
      statusRef.current = null;
      setStatus(null);
    });

    dissolveTimerRef.current = setTimeout(() => {
      setDissolving(false);
      setFragments([]);
      visibleRef.current = false;
    }, 900);
  };

  useEffect(() => {
    if (!socket || !user) return;

    const onDisconnect = () => {
      wasDisconnectedRef.current = true;
      latestAttemptRef.current = 0;
      clearAllTimers();
      setDissolving(false);
      setFragments([]);
      setAttempt(0);

      reconnectRevealTimerRef.current = setTimeout(() => {
        if (!wasDisconnectedRef.current) return;
        if (latestAttemptRef.current > 0) {
          setAttempt(latestAttemptRef.current);
        }
        showStatusBanner('reconnecting');
      }, SILENT_RECONNECT_DELAY_MS);
    };

    const onReconnectAttempt = (num: number) => {
      wasDisconnectedRef.current = true;
      latestAttemptRef.current = num;
      setAttempt(num);

      if (num >= 2 && !visibleRef.current) {
        if (reconnectRevealTimerRef.current) {
          clearTimeout(reconnectRevealTimerRef.current);
          reconnectRevealTimerRef.current = null;
        }
        showStatusBanner('reconnecting');
      }
    };

    const onConnect = () => {
      if (!wasDisconnectedRef.current) return;
      wasDisconnectedRef.current = false;
      clearAllTimers();
      setDissolving(false);
      setFragments([]);
      latestAttemptRef.current = 0;

      // Short reconnects stay silent.
      if (!visibleRef.current) {
        statusRef.current = null;
        setStatus(null);
        setAttempt(0);
        return;
      }

      showStatusBanner('connected');
      hideTimerRef.current = setTimeout(() => doDissolve(), 1200);
    };

    const onReconnectFailed = () => {
      wasDisconnectedRef.current = true;
      clearAllTimers();
      setDissolving(false);
      setFragments([]);
      showStatusBanner('failed');
    };

    socket.on('disconnect', onDisconnect);
    socket.on('reconnect_attempt', onReconnectAttempt);
    socket.on('connect', onConnect);
    socket.on('reconnect_failed', onReconnectFailed);

    return () => {
      clearAllTimers();
      socket.off('disconnect', onDisconnect);
      socket.off('reconnect_attempt', onReconnectAttempt);
      socket.off('connect', onConnect);
      socket.off('reconnect_failed', onReconnectFailed);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socket, user]);

  if (!user) return null;
  if (!status && !dissolving) return null;

  const palette = status ? COLORS[status] : COLORS.connected;

  return (
    <>
      {/* Live banner */}
      {status && (
        <div className="fixed top-16 left-0 right-0 z-40 flex justify-center pointer-events-none">
          <div
            ref={bannerRef}
            className={`
              pointer-events-auto mt-2 px-5 py-2.5 rounded-xl backdrop-blur-md
              flex items-center gap-2.5 text-sm font-medium
              ${entering ? 'animate-connEnter' : ''}
            `}
            style={{
              backgroundColor: palette.bg,
              border: `1px solid ${palette.border}`,
              color: palette.text,
              boxShadow: `0 8px 32px ${palette.shadow}`,
            }}
          >
            {status === 'reconnecting' && (
              <>
                <i className="bx bx-loader-alt bx-spin text-lg" />
                <span>Переподключение{attempt > 0 ? ` (попытка ${attempt})` : ''}...</span>
              </>
            )}
            {status === 'connected' && (
              <>
                <i className="bx bx-happy-heart-eyes text-lg" />
                <span>Подключение восстановлено</span>
              </>
            )}
            {status === 'failed' && (
              <>
                <i className="bx bx-sad text-lg" />
                <span>
                  Не удалось восстановить подключение. Перезагрузите страницу{' '}
                  <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-xs font-mono ml-0.5">F5</kbd>
                </span>
              </>
            )}
          </div>
        </div>
      )}

      {/* Dissolving fragments - each fragment is a clipped piece of the banner */}
      {dissolving && fragments.length > 0 && ReactDOM.createPortal(
        <div className="fixed inset-0 z-[41] pointer-events-none" aria-hidden>
          {fragments.map(f => (
            <div
              key={f.id}
              className="absolute animate-fragmentFly"
              style={{
                left: f.absX,
                top: f.absY,
                width: f.width,
                height: f.height,
                // Each fragment shows only its portion of the banner via clip
                overflow: 'hidden',
                '--f-tx': `${f.tx}px`,
                '--f-ty': `${f.ty}px`,
                '--f-rot': `${f.rotate}deg`,
                animationDelay: `${f.delay}ms`,
                animationDuration: `${f.duration}ms`,
              } as React.CSSProperties}
            >
              {/* Inner div is the full banner size, offset so only this cell's portion shows */}
              <div
                style={{
                  ...snapshotStyle,
                  position: 'absolute',
                  left: -f.left,
                  top: -f.top,
                }}
              />
            </div>
          ))}
        </div>,
        document.body
      )}
    </>
  );
}
