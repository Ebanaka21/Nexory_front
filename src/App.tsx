// src/App.tsx
import React, { useEffect, useState, Suspense, lazy, useMemo } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, useSearchParams } from "react-router-dom";
import Header from "./app/ui/Header";
import { NxSidebar } from "./components/nx/NxSidebar";
import AuthModal from "./components/modal/Auth.Modal";
import StartScreen from "./components/startscreen/StartScreen";
import NotFound from "./components/errors/NotFound";
import Forbidden from "./components/errors/Forbidden";
import NotificationManager from "./components/notifications/NotificationManager";
import ConnectionStatus from "./components/ui/ConnectionStatus";
import api from "./api/axios";
import { checkAuth, logout } from "./utils/auth";
import { FriendsProvider, useFriends } from "./contexts/FriendsContext";
import { NotificationsProvider } from "./contexts/NotificationsContext";
import { ThemeProvider } from "./contexts/ThemeContext";
import { LocaleProvider } from "./contexts/LocaleContext";
import { useWebSocket } from "./hooks/useWebSocket";
import { CallProvider } from "./contexts/CallContext";
import FloatingCallWindow from "./components/calls/FloatingCallWindow";
import type { User } from "./types/types";

// Lazy loading компонентов для оптимизации bundle size
const Profile = lazy(() => import("./components/profile/Profile"));
const Dashboard = lazy(() => import("./components/dashboard/Dashboard"));
const Home = lazy(() => import("./components/home/Home"));
const Dialogs = lazy(() => import("./components/dialogs/Dialogs"));
const Donate = lazy(() => import("./components/donate/Donate"));
const Settings = lazy(() => import("./components/settings/Settings"));

function AppContent() {
  const [searchParams] = useSearchParams();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [showAuth, setShowAuth] = useState<"login" | "register" | null>(null);
  const [currentView, setCurrentView] = useState<"chat" | "profile">("chat");
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    // Инициализируем состояние в зависимости от размера экрана
    // На планшетах (640-768px) sidebar тоже скрыт по умолчанию
    return window.innerWidth >= 768;
  });


  useEffect(() => {
    console.log('Starting auth check...');
    checkAuth().then((u) => {
      console.log('Auth check result:', u);
      setUser(u);
      setLoading(false);
    }).catch((error) => {
      console.log('Auth check failed:', error);
      setLoading(false);
    });

    // Обработчик изменения размера окна
    const handleResize = () => {
      const isDesktop = window.innerWidth >= 768;
      setSidebarOpen(isDesktop);
    };

    // Обработчик закрытия sidebar из Dashboard
    const handleCloseSidebar = () => {
      setSidebarOpen(false);
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('closeSidebar', handleCloseSidebar);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('closeSidebar', handleCloseSidebar);
    };
  }, []);

  // Сохраняем состояние view в localStorage
  useEffect(() => {
    localStorage.setItem("currentView", currentView);
  }, [currentView]);

  // Восстанавливаем состояние view при загрузке
  useEffect(() => {
    const savedView = localStorage.getItem("currentView") as "chat" | "profile";
    if (savedView && (savedView === "chat" || savedView === "profile")) {
      setCurrentView(savedView);
    }
  }, []);

  const friendsProviderUser = useMemo(
    () => (user?.id ? { id: user.id, username: user.username || '' } : null),
    [user?.id, user?.username]
  );

  if (loading) {
    console.log('Still loading...');
    return <div className="min-h-screen flex items-center justify-center bg-black text-white">Загрузка…</div>;
  }

  console.log('App rendered, user:', user);
  if (!user) {
    console.log('User is null, showing StartScreen');
  }

  const handleLogout = () => {
    void logout();
    setUser(null);
    setCurrentView("chat");
  };

  return (
    <LocaleProvider defaultLocale="ru">
      <ThemeProvider defaultTheme="dark">
        <NotificationsProvider userId={user?.id || null}>
          <FriendsProvider user={friendsProviderUser}>
            <AppWithFriends
              user={user}
              searchParams={searchParams}
              showAuth={showAuth}
              setShowAuth={setShowAuth}
              sidebarOpen={sidebarOpen}
              setSidebarOpen={setSidebarOpen}
              onLogout={handleLogout}
              setUser={setUser}
            />
          </FriendsProvider>
        </NotificationsProvider>
      </ThemeProvider>
    </LocaleProvider>
  );
}

interface AppWithFriendsProps {
  user: User | null;
  searchParams: URLSearchParams;
  showAuth: "login" | "register" | null;
  setShowAuth: React.Dispatch<React.SetStateAction<"login" | "register" | null>>;
  sidebarOpen: boolean;
  setSidebarOpen: React.Dispatch<React.SetStateAction<boolean>>;
  onLogout: () => void;
  setUser: React.Dispatch<React.SetStateAction<User | null>>;
}

function AppWithFriends({ user, searchParams, showAuth, setShowAuth, sidebarOpen, setSidebarOpen, onLogout, setUser }: AppWithFriendsProps) {
  const { refreshFriends } = useFriends();
  const { subscribe } = useWebSocket(user);
  const location = useLocation();

  const handleLogoutWithClear = () => {
    // Очищаем состояние друзей перед logout
    refreshFriends();
    onLogout();
  };

  useEffect(() => {
    if (!user?.id) return;
    let disposed = false;
    let checking = false;

    const verifyCurrentSession = async () => {
      if (disposed || checking) return;
      checking = true;
      try {
        const { data } = await api.get("/v2/devices");
        const devices = Array.isArray(data?.devices) ? data.devices : [];
        const hasCurrent = devices.some((d: { is_current?: boolean }) => Boolean(d?.is_current));
        if (!hasCurrent && !disposed) {
          await logout();
          setUser(null);
        }
      } catch (error: unknown) {
        const status = Number((error as { response?: { status?: number } })?.response?.status || 0);
        // Session is already invalid on backend.
        if ((status === 401 || status === 403) && !disposed) {
          await logout();
          setUser(null);
          return;
        }
      } finally {
        checking = false;
      }
    };

    const unsubSessionRevoked = subscribe("session:revoked", () => {
      void verifyCurrentSession();
    });

    const unsubDevicesUpdated = subscribe("devices:updated", (payload) => {
      const action = (
        typeof payload === "object" &&
        payload !== null &&
        "action" in payload
      )
        ? String((payload as { action?: unknown }).action ?? "")
        : "";
      if (action === "revoked" || action === "revoked_all") {
        void verifyCurrentSession();
      }
    });

    return () => {
      disposed = true;
      unsubSessionRevoked();
      unsubDevicesUpdated();
    };
  }, [setUser, subscribe, user?.id]);

  const isErrorRoute = location.pathname === "/404" || location.pathname === "/403";
  const isPublicScrollableRoute = (!user && !isErrorRoute) || location.pathname === "/donate";

  const routes = (
    <Routes>
      <Route
        path="/"
        element={
          user ? (
            <Dashboard sidebarOpen={sidebarOpen} initialTab={searchParams.get("tab") as "friends" | "dialogs" | "requests" | null} />
          ) : (
            <StartScreen onOpenLogin={() => setShowAuth("login")} onOpenRegister={() => setShowAuth("register")} />
          )
        }
      />
      <Route path="/home" element={user ? <Home /> : <Navigate to="/" replace />} />
      <Route path="/dialogs" element={user ? <Dialogs sidebarOpen={sidebarOpen} currentUser={user} /> : <Navigate to="/" replace />} />
      <Route path="/profile/:displayName?" element={user ? <Profile /> : <Navigate to="/" replace />} />
      <Route path="/profile" element={user ? <Navigate to={`/profile/${user.display_name || user.username}`} replace /> : <Navigate to="/" replace />} />
      <Route path="/me" element={user ? <Navigate to={`/profile/${user.display_name || user.username}`} replace /> : <Navigate to="/" replace />} />
      <Route path="/chat" element={<Navigate to="/dialogs" replace />} />
      <Route path="/settings" element={user ? <Settings /> : <Navigate to="/" replace />} />
      <Route path="/donate" element={<Donate />} />
      <Route path="/404" element={<NotFound />} />
      <Route path="/403" element={<Forbidden />} />
      <Route path="*" element={<Navigate to="/404" replace />} />
    </Routes>
  );

  // ── Authenticated layout: NxSidebar on the left ──────────────────
  if (user && !isPublicScrollableRoute) {
    return (
      <CallProvider user={user}>
        <div
          style={{
            width: "100vw",
            height: "100vh",
            display: "flex",
            overflow: "hidden",
            position: "relative",
            background: "var(--nx-canvas)",
            color: "var(--nx-text)",
            fontFamily: "var(--nx-font)",
          }}
        >
          <div className="nx-noise" />

          <FloatingCallWindow />
          <ConnectionStatus user={user} />

          <NxSidebar user={user} onLogout={handleLogoutWithClear} />

          <main
            style={{
              flex: 1,
              minWidth: 0,
              height: "100%",
              position: "relative",
              display: "flex",
              flexDirection: "column",
              zIndex: 10,
              overflow: "hidden",
            }}
          >
            <Suspense fallback={
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", color: "var(--nx-text-muted)" }}>
                Загрузка...
              </div>
            }>
              {routes}
            </Suspense>
          </main>

          {showAuth && (
            <AuthModal
              onClose={() => setShowAuth(null)}
              onSuccess={(u: User) => { setUser(u); setShowAuth(null); }}
              initialMode={showAuth}
            />
          )}
          <NotificationManager user={{ id: user.id || 0, username: user.username || "" }} />
        </div>
      </CallProvider>
    );
  }

  // ── Public / unauthenticated layout: top Header ───────────────
  const appContainerClass = isPublicScrollableRoute
    ? "min-h-screen bg-black text-gray-100 flex flex-col"
    : "h-screen bg-black text-gray-100 flex flex-col";
  const mainClass = isPublicScrollableRoute
    ? "flex-1 pt-16 overflow-y-auto overflow-x-hidden"
    : "flex-1 min-h-0 overflow-hidden pt-16";

  return (
    <CallProvider user={user}>
      <div className={appContainerClass}>
        <FloatingCallWindow />
        <Header
          user={user}
          onOpenLogin={() => setShowAuth("login")}
          onOpenRegister={() => setShowAuth("register")}
          onLogout={handleLogoutWithClear}
          onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
        />
        <ConnectionStatus user={user} />
        <main className={mainClass}>
          <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-black text-white">Загрузка...</div>}>
            {routes}
          </Suspense>
        </main>
        {showAuth && (
          <AuthModal
            onClose={() => setShowAuth(null)}
            onSuccess={(u: User) => { setUser(u); setShowAuth(null); }}
            initialMode={showAuth}
          />
        )}
        <NotificationManager user={user ? { id: user.id || 0, username: user.username || "" } : null} />
      </div>
    </CallProvider>
  );
}

export default function App() {
  return (
    <Router>
      <AppContent />
    </Router>
  );
}
