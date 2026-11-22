import React, { useState, useRef, useEffect, lazy, Suspense } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import type { User } from "../../types/types";
import { NxIcons } from "./NxIcons";
import NotificationDropdown from "../notifications/NotificationDropdown";

const SearchModal = lazy(() =>
  import("../search/SearchBar").then((m) => ({ default: m.SearchModal }))
);

// ─── Logo SVG ────────────────────────────────────────────────────
function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size * (237 / 217)}
      viewBox="0 0 217 237"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M131.226 73.6494C136.263 58.8803 135.683 46.5971 130.588 36.4614"
        stroke="#9356E4"
        strokeWidth="5"
      />
      <path
        d="M103.184 67.9244C108.221 53.1561 107.641 40.8734 102.546 30.7383"
        stroke="#9356E4"
        strokeWidth="5"
      />
      <path
        d="M185 211.75L45.25 76.25L53.75 79.75L54.5 205.25H25V17H26.25L164 152.5L157.25 150.5L156.75 23.25H185.75V211.75H185Z"
        fill="#9356E4"
      />
    </svg>
  );
}

// ─── Avatar ──────────────────────────────────────────────────────
const GRADS = ["nx-grad-a", "nx-grad-b", "nx-grad-c", "nx-grad-d", "nx-grad-e", "nx-grad-f"];
function avatarTint(name = "?") {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) | 0;
  return GRADS[Math.abs(h) % GRADS.length];
}

function NxAvatar({ user, size = 36 }: { user: User; size?: number }) {
  const name = user.display_name || user.username || "?";
  const initial = name.trim().charAt(0).toUpperCase();
  return (
    <div style={{ position: "relative", width: size, height: size }}>
      <div
        className={user.avatar ? "" : avatarTint(name)}
        style={{
          width: size,
          height: size,
          borderRadius: "50%",
          background: user.avatar ? `center/cover no-repeat url("${user.avatar}")` : undefined,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "#fff",
          fontWeight: 600,
          fontSize: size * 0.38,
          boxShadow: "inset 0 1px 0 rgba(255,255,255,0.12), 0 1px 2px rgba(0,0,0,0.4)",
        }}
      >
        {!user.avatar && initial}
      </div>
      {/* Online dot */}
      <div
        style={{
          position: "absolute",
          right: -2,
          bottom: -2,
          width: 10,
          height: 10,
          borderRadius: "50%",
          border: "2px solid var(--nx-canvas)",
          background: "var(--nx-success)",
        }}
      />
    </div>
  );
}

// ─── Rail button ─────────────────────────────────────────────────
interface RailBtnProps {
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  badge?: number;
  onClick: () => void;
}

function RailBtn({ icon, label, active, badge, onClick }: RailBtnProps) {
  return (
    <div style={{ position: "relative", display: "flex", alignItems: "center" }} title={label}>
      {active && (
        <span
          style={{
            position: "absolute",
            left: -10,
            top: "50%",
            transform: "translateY(-50%)",
            width: 3,
            height: 22,
            borderRadius: 999,
            background: "var(--nx-accent)",
            boxShadow: "0 0 12px var(--nx-accent)",
          }}
        />
      )}
      <button
        onClick={onClick}
        className="nx-rail-btn"
        style={{
          width: 40,
          height: 40,
          borderRadius: 14,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: active ? "rgba(255,255,255,0.10)" : "transparent",
          border: 0,
          color: active ? "#fff" : "var(--nx-text-muted)",
          cursor: "pointer",
          transition: "background 0.18s, transform 0.2s",
          position: "relative",
          boxShadow: active ? "inset 0 0 0 1px rgba(255,255,255,0.06)" : "none",
        }}
      >
        {icon}
        {badge !== undefined && badge > 0 && (
          <span
            style={{
              position: "absolute",
              top: -3,
              right: -3,
              minWidth: 18,
              height: 18,
              borderRadius: 999,
              background: "var(--nx-danger)",
              border: "3px solid var(--nx-canvas)",
              color: "#fff",
              fontSize: 10,
              fontWeight: 700,
              padding: "0 4px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {badge > 99 ? "99+" : badge}
          </span>
        )}
      </button>
    </div>
  );
}

function Divider() {
  return (
    <div style={{ height: 1, width: 28, background: "var(--nx-line)", flexShrink: 0 }} />
  );
}

// ─── User popup (replaces old header dropdown) ───────────────────
interface UserPopupProps {
  user: User;
  onProfile: () => void;
  onLogout: () => void;
  onClose: () => void;
}

function UserPopup({ user, onProfile, onLogout, onClose }: UserPopupProps) {
  const name = user.display_name || user.username || "?";
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [onClose]);

  return (
    <div
      ref={ref}
      style={{
        position: "absolute",
        left: "calc(100% + 12px)",
        bottom: 0,
        width: 240,
        background: "rgba(18,18,26,0.96)",
        border: "1px solid var(--nx-line-strong)",
        borderRadius: "var(--nx-r-xl)",
        backdropFilter: "blur(40px) saturate(140%)",
        WebkitBackdropFilter: "blur(40px) saturate(140%)",
        boxShadow: "0 24px 80px rgba(0,0,0,0.55)",
        overflow: "hidden",
        zIndex: 100,
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: "16px 18px 12px",
          borderBottom: "1px solid var(--nx-line)",
          background: "rgba(255,255,255,0.03)",
        }}
      >
        <div style={{ fontWeight: 600, fontSize: 15, color: "#fff", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {name}
        </div>
        <div style={{ fontSize: 12, color: "var(--nx-text-muted)", marginTop: 2 }}>
          @{user.username}
        </div>
      </div>

      {/* Items */}
      <div style={{ padding: "8px" }}>
        {[
          { icon: <NxIcons.user size={16} />, label: "Профиль", action: onProfile },
        ].map((item) => (
          <button
            key={item.label}
            onClick={() => { item.action(); onClose(); }}
            style={{
              width: "100%",
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "10px 12px",
              background: "transparent",
              border: 0,
              borderRadius: 12,
              color: "var(--nx-text)",
              fontSize: 14,
              cursor: "pointer",
              textAlign: "left",
              transition: "background 0.15s",
              fontFamily: "var(--nx-font)",
            }}
            onMouseOver={(e) => (e.currentTarget.style.background = "rgba(255,255,255,0.06)")}
            onMouseOut={(e) => (e.currentTarget.style.background = "transparent")}
          >
            {item.icon}
            {item.label}
          </button>
        ))}

        <div style={{ height: 1, background: "var(--nx-line)", margin: "4px 0" }} />

        <button
          onClick={() => { onLogout(); onClose(); }}
          style={{
            width: "100%",
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "10px 12px",
            background: "transparent",
            border: 0,
            borderRadius: 12,
            color: "var(--nx-danger)",
            fontSize: 14,
            cursor: "pointer",
            textAlign: "left",
            transition: "background 0.15s",
            fontFamily: "var(--nx-font)",
          }}
          onMouseOver={(e) => (e.currentTarget.style.background = "var(--nx-danger-soft)")}
          onMouseOut={(e) => (e.currentTarget.style.background = "transparent")}
        >
          <NxIcons.logOut size={16} />
          Выйти
        </button>
      </div>
    </div>
  );
}

// ─── Main Sidebar ─────────────────────────────────────────────────
interface NxSidebarProps {
  user: User;
  onLogout: () => void;
  friendRequestCount?: number;
  unreadMessagesCount?: number;
}

export const NxSidebar: React.FC<NxSidebarProps> = ({
  user,
  onLogout,
  friendRequestCount = 0,
  unreadMessagesCount = 0,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [showSearch, setShowSearch] = useState(false);
  const [showUserPopup, setShowUserPopup] = useState(false);

  const path = location.pathname;
  const is = (p: string) => path === p || path.startsWith(p + "/");

  // Ctrl+K shortcut
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        setShowSearch(true);
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, []);

  const navMain = [
    {
      id: "friends",
      icon: <NxIcons.users size={20} />,
      label: "Друзья",
      path: "/",
      badge: friendRequestCount,
    },
    {
      id: "messages",
      icon: <NxIcons.messages size={20} />,
      label: "Сообщения",
      path: "/dialogs",
      badge: unreadMessagesCount,
    },
  ];

  const navBottom = [
    {
      id: "search",
      icon: <NxIcons.search size={20} />,
      label: "Поиск (⌘K)",
      action: () => setShowSearch(true),
    },
    {
      id: "settings",
      icon: <NxIcons.settings size={20} />,
      label: "Настройки",
      path: "/settings",
    },
  ];

  return (
    <>
      <nav
        style={{
          width: 80,
          height: "100%",
          padding: 16,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          position: "relative",
          zIndex: 30,
          flexShrink: 0,
        }}
      >
        <div
          style={{
            flex: 1,
            width: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 10,
            padding: "16px 0",
            background: "rgba(22, 18, 32, 0.70)",
            backdropFilter: "blur(24px) saturate(140%)",
            WebkitBackdropFilter: "blur(24px) saturate(140%)",
            border: "1px solid var(--nx-line)",
            borderRadius: 24,
            boxShadow: "0 20px 60px rgba(0, 0, 0, 0.35)",
            overflow: "hidden",
          }}
        >
          {/* Logo */}
          <button
            onClick={() => navigate("/")}
            style={{
              width: 44,
              height: 44,
              background: "transparent",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              border: 0,
              cursor: "pointer",
              padding: 0,
              flexShrink: 0,
            }}
            title="Nexory"
          >
            <Logo size={30} />
          </button>

          <Divider />

          {/* Main nav */}
          {navMain.map((item) => (
            <RailBtn
              key={item.id}
              icon={item.icon}
              label={item.label}
              active={
                item.path === "/"
                  ? path === "/" || (path.startsWith("/?") )
                  : is(item.path)
              }
              badge={item.badge}
              onClick={() => navigate(item.path)}
            />
          ))}

          {/* Spacer */}
          <div style={{ flex: 1 }} />

          {/* Bottom nav */}
          {/* Notifications */}
          <div style={{ position: "relative" }}>
            <NotificationDropdown />
          </div>

          {navBottom.map((item) => (
            <RailBtn
              key={item.id}
              icon={item.icon}
              label={item.label}
              active={"path" in item ? is(item.path as string) : false}
              onClick={"action" in item ? item.action! : () => navigate(item.path as string)}
            />
          ))}

          <Divider />

          {/* User avatar */}
          <div style={{ position: "relative", flexShrink: 0 }}>
            <button
              onClick={() => setShowUserPopup((v) => !v)}
              style={{
                padding: 0,
                background: "transparent",
                border: showUserPopup ? "2px solid var(--nx-accent)" : "2px solid transparent",
                borderRadius: "50%",
                cursor: "pointer",
                display: "flex",
                transition: "border-color 0.18s",
              }}
              title={user.display_name || user.username}
            >
              <NxAvatar user={user} size={36} />
            </button>

            {showUserPopup && (
              <UserPopup
                user={user}
                onProfile={() => navigate(`/profile/${user.display_name || user.username}`)}
                onLogout={onLogout}
                onClose={() => setShowUserPopup(false)}
              />
            )}
          </div>
        </div>
      </nav>

      {showSearch && (
        <Suspense fallback={null}>
          <SearchModal isOpen={showSearch} onClose={() => setShowSearch(false)} />
        </Suspense>
      )}
    </>
  );
};

export default NxSidebar;
