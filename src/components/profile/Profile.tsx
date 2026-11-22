import React, { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import type { User } from "../../types/types";
import api from "../../api/axios";
import { logout } from "../../utils/auth";
import { useTheme } from "../../contexts/ThemeContext";
import { useLocale } from "../../contexts/LocaleContext";
import { useWebSocket } from "../../hooks/useWebSocket";
import QRCode from "qrcode";
import { qrLoginApi, type SourceQRChallengeResponse } from "../../api/qrLogin";

interface Friend {
  id: number;
  username: string;
  display_name?: string;
  status: 'online' | 'offline' | 'away';
  avatar?: string;
  last_seen_at?: string;
  custom_status?: string;
}

interface BlockedUser {
  id: number;
  username: string;
  display_name?: string;
  status: 'online' | 'offline' | 'away';
  last_seen_at?: string;
  custom_status?: string;
}

interface MutualFriend {
  id: number;
  username: string;
  display_name?: string;
  status: 'online' | 'offline' | 'away';
  avatar?: string;
  last_seen_at?: string;
  custom_status?: string;
}

interface RecommendedUser {
  id: number;
  username: string;
  display_name?: string;
  status: 'online' | 'offline' | 'away';
  avatar?: string;
  last_seen_at?: string;
  custom_status?: string;
  mutual_count: number;
}

interface Session {
  session_id: string | null;
  device_name: string | null;
  browser: string | null;
  os: string | null;
  ip_address: string | null;
  last_used_at: string | null;
  created_at: string;
  is_current: boolean;
  /** legacy only */
  _legacy_token_id?: number;
}

type TabId = 'profile' | 'security' | 'privacy' | 'sessions' | 'blocked' | 'account';

const NAV_SECTIONS = [
  {
    title: 'Пользователь',
    items: [
      { id: 'profile' as TabId, label: 'Мой профиль', icon: 'bx-user' },
    ],
  },
  {
    title: 'Настройки',
    items: [
      { id: 'security' as TabId, label: 'Безопасность', icon: 'bx-shield' },
      { id: 'privacy' as TabId, label: 'Приватность', icon: 'bx-lock-alt' },
      { id: 'sessions' as TabId, label: 'Устройства', icon: 'bx-devices' },
      { id: 'blocked' as TabId, label: 'Чёрный список', icon: 'bx-block' },
    ],
  },
  {
    title: '',
    items: [
      { id: 'account' as TabId, label: 'Аккаунт', icon: 'bx-cog' },
    ],
  },
];

export default function Profile() {
  const { displayName: urlDisplayName } = useParams<{ displayName: string }>();
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();
  const { locale, setLocale } = useLocale();

  const [userData, setUserData] = useState<User | null>(null);
  const [isOwnProfile, setIsOwnProfile] = useState(true);
  const [loading, setLoading] = useState(true);
  const [friends, setFriends] = useState<Friend[]>([]);
  const [blockedUsers, setBlockedUsers] = useState<BlockedUser[]>([]);
  const [activeTab, setActiveTab] = useState<TabId>('profile');
  const [displayNameInput, setDisplayNameInput] = useState("");
  const [bioInput, setBioInput] = useState("");
  const [customStatusInput, setCustomStatusInput] = useState("");
  const [avatarLoading, setAvatarLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordMsg, setPasswordMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Sessions state
  const [sessions, setSessions] = useState<Session[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [revokingSessionKey, setRevokingSessionKey] = useState<string | null>(null);
  const [sourceQrChallenge, setSourceQrChallenge] = useState<SourceQRChallengeResponse | null>(null);
  const [sourceQrDataUrl, setSourceQrDataUrl] = useState("");
  const [sourceQrError, setSourceQrError] = useState("");
  const [sourceQrLoading, setSourceQrLoading] = useState(false);
  const [sourceQrOptions, setSourceQrOptions] = useState<string[]>([]);
  const [sourceQrTargetDevice, setSourceQrTargetDevice] = useState<string>("");
  const [sourceQrApprovingCode, setSourceQrApprovingCode] = useState<string | null>(null);

  // Delete account
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");

  // Privacy state
  const [privacyVisibility, setPrivacyVisibility] = useState("friends");
  const [showActivity, setShowActivity] = useState(true);
  const [geoOptIn, setGeoOptIn] = useState(false);
  const [notificationSoundEnabled, setNotificationSoundEnabled] = useState(() => localStorage.getItem('notification_sound_enabled') !== 'false');
  const [privacySaving, setPrivacySaving] = useState(false);
  const [mutualFriends, setMutualFriends] = useState<MutualFriend[]>([]);
  const [recommendations, setRecommendations] = useState<RecommendedUser[]>([]);
  const [addingRecommendationId, setAddingRecommendationId] = useState<number | null>(null);

  const formatPresence = (status?: string, lastSeenAt?: string) => {
    if (status === 'online') return 'В сети';
    if (status === 'away') return 'Отошёл';
    if (!lastSeenAt) return 'Не в сети';

    const deltaMs = Date.now() - new Date(lastSeenAt).getTime();
    if (Number.isNaN(deltaMs) || deltaMs < 0) return 'Не в сети';

    const mins = Math.floor(deltaMs / 60000);
    if (mins < 1) return 'Был(а) в сети только что';
    if (mins < 60) return `Был(а) в сети ${mins} мин назад`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `Был(а) в сети ${hours} ч назад`;
    const days = Math.floor(hours / 24);
    return `Был(а) в сети ${days} дн назад`;
  };

  useEffect(() => {
    api.get("/users/me").then(({ data }) => {
      // API returns { success: true, user: { ... } }; extract the actual user object
      const me = data?.user ?? data;
      if (!urlDisplayName || urlDisplayName === me.username || urlDisplayName === me.display_name) {
        setUserData(me);
        setDisplayNameInput(me.display_name || me.username || "");
        setBioInput(me.bio || "");
        setCustomStatusInput(me.custom_status || "");
        setPrivacyVisibility(me.presence_visibility || "friends");
        setShowActivity(me.show_activity !== false);
        setGeoOptIn(me.geo_opt_in === true);
        setNotificationSoundEnabled(me.notification_sound_enabled !== false);
        localStorage.setItem('notification_sound_enabled', me.notification_sound_enabled === false ? 'false' : 'true');
        setIsOwnProfile(true);
      } else {
        setIsOwnProfile(false);
        api.get(`/search`, { params: { q: urlDisplayName, type: 'users' } }).then(({ data: searchData }) => {
          if (searchData.users?.length > 0) {
            const found = searchData.users.find((u: any) =>
              u.username === urlDisplayName || u.display_name === urlDisplayName
            ) || searchData.users[0];
            setUserData(found as User);
            setDisplayNameInput(found.display_name || found.username || "");
            setBioInput(found.bio || "");
            setCustomStatusInput(found.custom_status || "");
          }
        }).catch(console.error);
      }
      setLoading(false);
    }).catch(() => setLoading(false));

    api.get("/friends/all").then(({ data }) => {
      if (data.success && data.data) {
        setFriends(data.data.friends.map((f: any) => ({
          id: f.id, username: f.username, display_name: f.display_name,
          status: f.status || 'offline', avatar: f.avatar,
          last_seen_at: f.last_seen_at, custom_status: f.custom_status,
        })));
      }
    }).catch(console.error);

    api.get("/friends/blocked").then(({ data }) => {
      if (data.success) {
        setBlockedUsers((data.blocked || []).map((u: any) => ({
          id: u.id, username: u.username,
          display_name: u.display_name || u.username,
          status: u.status || 'offline',
          last_seen_at: u.last_seen_at,
          custom_status: u.custom_status,
        })));
      }
    }).catch(console.error);
  }, [urlDisplayName]);

  useEffect(() => {
    if (isOwnProfile || !userData?.id) {
      setMutualFriends([]);
      return;
    }

    api.get(`/friends/mutual/${userData.id}`).then(({ data }) => {
      if (data.success) {
        setMutualFriends((data.mutual_friends || []).map((u: any) => ({
          id: u.id,
          username: u.username,
          display_name: u.display_name || u.username,
          status: u.status || 'offline',
          avatar: u.avatar,
          last_seen_at: u.last_seen_at,
          custom_status: u.custom_status,
        })));
      }
    }).catch(() => setMutualFriends([]));
  }, [isOwnProfile, userData?.id]);

  useEffect(() => {
    if (!isOwnProfile) {
      setRecommendations([]);
      return;
    }

    api.get('/friends/recommendations', { params: { limit: 8 } }).then(({ data }) => {
      if (data.success) {
        setRecommendations((data.recommendations || []).map((u: any) => ({
          id: u.id,
          username: u.username,
          display_name: u.display_name || u.username,
          status: u.status || 'offline',
          avatar: u.avatar,
          last_seen_at: u.last_seen_at,
          custom_status: u.custom_status,
          mutual_count: Number(u.mutual_count || 0),
        })));
      }
    }).catch(() => setRecommendations([]));
  }, [isOwnProfile, friends.length]);

  const handleAddRecommendation = async (recommendedUser: RecommendedUser) => {
    try {
      setAddingRecommendationId(recommendedUser.id);
      const { data } = await api.post('/friends/send', { username: recommendedUser.username });
      if (data.success && data.friend) {
        const newFriend: Friend = {
          id: data.friend.id,
          username: data.friend.username,
          display_name: data.friend.display_name || data.friend.username,
          status: data.friend.status || 'offline',
          avatar: data.friend.avatar,
          last_seen_at: data.friend.last_seen_at,
          custom_status: data.friend.custom_status,
        };
        setFriends(prev => prev.some(f => f.id === newFriend.id) ? prev : [...prev, newFriend]);
        setRecommendations(prev => prev.filter(u => u.id !== recommendedUser.id));
      }
    } catch {
      alert('Не удалось добавить пользователя в избранное');
    } finally {
      setAddingRecommendationId(null);
    }
  };

  const handleAvatarUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) return alert('Выберите изображение');
    if (file.size > 5 * 1024 * 1024) return alert('Макс. размер: 5MB');

    setAvatarLoading(true);
    try {
      const formData = new FormData();
      formData.append('avatar', file);
      const response = await api.post('/users/me/avatar', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const avatarUrl = response.data.avatar_url || response.data.data?.avatar_url;
      setUserData(prev => prev ? { ...prev, avatar: avatarUrl } : null);
    } catch {
      alert('Ошибка загрузки аватара');
    } finally {
      setAvatarLoading(false);
    }
  };

  const handleSaveProfile = async () => {
    setSaving(true);
    try {
      const res = await api.put("/users/me", {
        display_name: displayNameInput,
        bio: bioInput,
        custom_status: customStatusInput,
        notification_sound_enabled: notificationSoundEnabled,
        timezone: userData?.timezone,
        language: locale,
        theme_color: userData?.theme_color,
      });
      if (res.data.data) {
        setUserData(res.data.data);
      }
      localStorage.setItem('notification_sound_enabled', notificationSoundEnabled ? 'true' : 'false');
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2000);
    } catch {
      alert("Ошибка сохранения");
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword) return;
    if (newPassword !== confirmPassword) { setPasswordMsg({ type: 'error', text: 'Пароли не совпадают' }); return; }
    if (newPassword.length < 6) { setPasswordMsg({ type: 'error', text: 'Минимум 6 символов' }); return; }
    try {
      await api.put("/users/me/password", {
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword(""); setNewPassword(""); setConfirmPassword("");
      setPasswordMsg({ type: 'success', text: 'Пароль успешно изменён' });
      setTimeout(() => setPasswordMsg(null), 3000);
    } catch (err: any) {
      setPasswordMsg({ type: 'error', text: err.response?.data?.message || 'Ошибка смены пароля' });
      setTimeout(() => setPasswordMsg(null), 3000);
    }
  };

  // Sessions / Devices
  const wsUser = userData?.id ? { id: userData.id, username: userData.username || "" } : null;
  const { subscribe } = useWebSocket(wsUser as User | null);

  const loadSessions = useCallback(async () => {
    setSessionsLoading(true);
    try {
      const { data } = await api.get("/v2/devices");
      setSessions(data.devices || []);
    } catch { /* ignore */ }
    finally { setSessionsLoading(false); }
  }, []);

  useEffect(() => {
    if (activeTab === 'sessions') loadSessions();
  }, [activeTab, loadSessions]);

  useEffect(() => {
    if (!userData?.id) return;

    const reloadSessions = () => {
      if (activeTab === 'sessions') {
        void loadSessions();
      }
    };

    const unsubDevicesUpdated = subscribe('devices:updated', reloadSessions);
    const unsubSessionRevoked = subscribe('session:revoked', reloadSessions);

    return () => {
      unsubDevicesUpdated();
      unsubSessionRevoked();
    };
  }, [activeTab, loadSessions, subscribe, userData?.id]);

  const handleRevokeSession = async (session: Session) => {
    const key = session.session_id
      ?? (session._legacy_token_id !== undefined ? `legacy-${session._legacy_token_id}` : null);
    if (!key || revokingSessionKey === key) return;

    setRevokingSessionKey(key);
    try {
      if (session.session_id) {
        await api.delete(`/v2/devices/${session.session_id}`);
        setSessions(prev => prev.filter(s => s.session_id !== session.session_id));
      } else if (session._legacy_token_id !== undefined) {
        await api.delete(`/v2/tokens/${session._legacy_token_id}`);
        setSessions(prev => prev.filter(s => s._legacy_token_id !== session._legacy_token_id));
      }
    } catch (error: unknown) {
      const status = Number((error as { response?: { status?: number } })?.response?.status || 0);
      // Session may already be revoked in another tab/device.
      if (status === 404) {
        if (session.session_id) {
          setSessions(prev => prev.filter(s => s.session_id !== session.session_id));
        } else if (session._legacy_token_id !== undefined) {
          setSessions(prev => prev.filter(s => s._legacy_token_id !== session._legacy_token_id));
        }
        return;
      }
      alert("Ошибка завершения сессии");
    } finally {
      setRevokingSessionKey(null);
    }
  };

  const handleRevokeAll = async () => {
    try {
      await api.post("/v2/logout-all");
      loadSessions();
    } catch { alert("Ошибка"); }
  };

  const resetSourceQrChallenge = useCallback(() => {
    setSourceQrChallenge(null);
    setSourceQrDataUrl("");
    setSourceQrError("");
    setSourceQrOptions([]);
    setSourceQrTargetDevice("");
    setSourceQrApprovingCode(null);
    setSourceQrLoading(false);
  }, []);

  const getQrErrorMessage = (error: unknown): string | undefined => {
    const maybe = error as { response?: { data?: { message?: string } } };
    return maybe.response?.data?.message;
  };

  const qrStatusLabel = (status?: string): string => {
    switch (status) {
      case "awaiting_source_scan":
        return "Ожидает сканирования доверенным устройством";
      case "awaiting_target_scan":
        return "Ожидает сканирования устройством входа";
      case "awaiting_source_confirmation":
        return "Ожидает подтверждения кода";
      case "approved":
        return "Подтверждено";
      case "rejected":
        return "Отклонено";
      case "expired":
        return "Истек";
      default:
        return status || "Неизвестно";
    }
  };

  const startSourceQrChallenge = useCallback(async () => {
    setSourceQrLoading(true);
    setSourceQrError("");
    setSourceQrOptions([]);
    setSourceQrTargetDevice("");
    try {
      const { data } = await qrLoginApi.createSourceChallenge();
      setSourceQrChallenge(data);
      const dataUrl = await QRCode.toDataURL(data.qr_payload, {
        width: 320,
        margin: 2,
        errorCorrectionLevel: "H",
        color: { dark: "#ffffff", light: "#000000" },
      });
      setSourceQrDataUrl(dataUrl);
    } catch (error: unknown) {
      setSourceQrError(getQrErrorMessage(error) || "Не удалось создать QR для входа");
    } finally {
      setSourceQrLoading(false);
    }
  }, []);

  const approveSourceQrChallenge = async (selectedCode: string) => {
    if (!sourceQrChallenge || !selectedCode) return;

    setSourceQrApprovingCode(selectedCode);
    setSourceQrError("");
    try {
      await qrLoginApi.approveChallenge(
        sourceQrChallenge.challenge_id,
        sourceQrChallenge.challenge_token,
        selectedCode
      );
      setSourceQrOptions([]);
    } catch (error: unknown) {
      setSourceQrError(getQrErrorMessage(error) || "Не удалось подтвердить вход");
    } finally {
      setSourceQrApprovingCode(null);
    }
  };

  useEffect(() => {
    const challengeId = sourceQrChallenge?.challenge_id;
    if (!challengeId) return;
    let active = true;
    let timer: number | null = null;

    const stopPolling = () => {
      if (timer !== null) {
        window.clearInterval(timer);
        timer = null;
      }
    };

    const poll = async () => {
      try {
        const { data } = await qrLoginApi.pollSourceChallenge(challengeId);
        if (!active) return;
        setSourceQrChallenge((prev) => {
          if (!prev || prev.challenge_id !== challengeId || prev.status === data.status) return prev;
          return { ...prev, status: data.status };
        });

        if (data.target_device_name) {
          setSourceQrTargetDevice(data.target_device_name);
        }

        if (data.status === "awaiting_source_confirmation") {
          setSourceQrOptions(Array.isArray(data.options) ? data.options : []);
          return;
        }

        if (data.status === "approved") {
          setSourceQrOptions([]);
          setSourceQrError("");
          stopPolling();
          return;
        }

        if (data.status === "expired" || data.status === "rejected") {
          setSourceQrOptions([]);
          if (data.status === "expired") {
            setSourceQrError("QR-код устарел. Обновляю...");
            stopPolling();
            void startSourceQrChallenge();
          } else {
            setSourceQrError("Вход был отклонен.");
            stopPolling();
          }
        }

      } catch (error: unknown) {
        if (!active) return;
        const msg = getQrErrorMessage(error);
        if (msg) setSourceQrError(msg);
      }
    };

    poll();
    timer = window.setInterval(poll, Math.max(1000, sourceQrChallenge?.poll_interval_ms || 2000));

    return () => {
      active = false;
      stopPolling();
    };
  }, [sourceQrChallenge?.challenge_id, sourceQrChallenge?.poll_interval_ms, startSourceQrChallenge]);

  useEffect(() => {
    if (!sourceQrChallenge) return;
    const expiresAtMs = new Date(sourceQrChallenge.expires_at).getTime();
    if (!Number.isFinite(expiresAtMs)) return;

    const refreshAfterMs = Math.max(0, expiresAtMs - Date.now() - 1200);
    const timer = window.setTimeout(() => {
      void startSourceQrChallenge();
    }, refreshAfterMs);

    return () => window.clearTimeout(timer);
  }, [sourceQrChallenge, sourceQrChallenge?.challenge_id, sourceQrChallenge?.expires_at, startSourceQrChallenge]);

  // Delete account
  const handleDeleteAccount = async () => {
    try {
      await api.delete("/users/me", { data: { password: deletePassword } });
      await logout();
      window.location.href = '/';
    } catch (err: any) {
      alert(err.response?.data?.message || "Ошибка удаления аккаунта");
    }
  };

  // Privacy save
  const handleSavePrivacy = async () => {
    setPrivacySaving(true);
    try {
      await api.put("/users/me", {
        presence_visibility: privacyVisibility,
        show_activity: showActivity,
        geo_opt_in: geoOptIn,
        notification_sound_enabled: notificationSoundEnabled,
      });
      localStorage.setItem('notification_sound_enabled', notificationSoundEnabled ? 'true' : 'false');
    } catch { /* ignore */ }
    finally { setPrivacySaving(false); }
  };

  const handleLogout = async () => {
    await logout();
    window.location.href = '/';
  };

  // Language change — sync with LocaleContext
  const handleLanguageChange = (lang: string) => {
    setLocale(lang as 'ru' | 'en');
    setUserData(prev => prev ? { ...prev, language: lang } : null);
  };

  if (loading) return (
    <div className="h-full flex items-center justify-center bg-[var(--bg-primary)]">
      <div className="w-12 h-12 border-3 border-[#5865f2]/30 border-t-[#5865f2] rounded-full animate-spin" />
    </div>
  );

  const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/api\/?$/, '');
  const avatarUrl = userData?.avatar
    ? (userData.avatar.startsWith('http') ? userData.avatar : `${API_BASE}${userData.avatar}`)
    : null;

  const onlineFriends = friends.filter(f => f.status === 'online').length;

  return (
    <div className="h-full flex bg-[var(--bg-primary)] text-[var(--text-secondary)] overflow-hidden relative">
      {/* BG effects */}
      <div className="absolute top-[-10%] left-[-5%] w-[30%] h-[40%] bg-[#5865f2] rounded-full blur-[200px] opacity-[0.04] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-5%] w-[25%] h-[35%] bg-[#7113cf] rounded-full blur-[200px] opacity-[0.03] pointer-events-none" />

      {/* LEFT SIDEBAR NAV */}
      <div className="w-[280px] shrink-0 h-full flex flex-col py-6 pl-6 pr-2">
        <div className="flex-1 overflow-y-auto custom-scrollbar">
          <div className="bg-[var(--bg-secondary)]/60 backdrop-blur-2xl border border-[var(--border-color)] rounded-[28px] p-4 h-full flex flex-col">

            {/* Mini profile card */}
            <div className="mb-6 p-3 rounded-[20px] bg-white/[0.03] border border-white/[0.04]">
              <div className="flex items-center gap-3">
                <div className="relative shrink-0">
                  {avatarUrl ? (
                    <img src={avatarUrl} alt="" className="w-10 h-10 rounded-[14px] object-cover" />
                  ) : (
                    <div className="w-10 h-10 rounded-[14px] bg-gradient-to-tr from-[#5865f2] to-[#7113cf] flex items-center justify-center font-bold text-white text-sm">
                      {(userData?.username || 'U').charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-[#3ba55c] border-2 border-[var(--bg-secondary)] rounded-full" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[var(--text-primary)] truncate">{userData?.display_name || userData?.username}</p>
                  <p className="text-[11px] text-[var(--text-muted)] truncate">
                    {userData?.custom_status?.trim() || formatPresence(userData?.status, userData?.last_seen_at)}
                  </p>
                </div>
              </div>
            </div>

            {/* Nav sections */}
            <nav className="flex-1 space-y-5">
              {NAV_SECTIONS.map((section, si) => (
                <div key={si}>
                  {section.title && (
                    <p className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider mb-2 px-3">{section.title}</p>
                  )}
                  <div className="space-y-0.5">
                    {section.items.filter(item => isOwnProfile || item.id === 'profile').map(item => (
                      <button
                        key={item.id}
                        onClick={() => setActiveTab(item.id)}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-[14px] text-sm font-medium transition-all duration-200
                          ${activeTab === item.id
                            ? 'bg-white/[0.08] text-[var(--text-primary)] shadow-sm'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-white/[0.04]'
                          }`}
                      >
                        <i className={`bx ${item.icon} text-lg ${activeTab === item.id ? 'text-[var(--accent-color)]' : ''}`} />
                        {item.label}
                        {item.id === 'blocked' && blockedUsers.length > 0 && (
                          <span className="ml-auto text-[10px] bg-[#f23f43]/20 text-[#f23f43] px-1.5 py-0.5 rounded-full font-bold">{blockedUsers.length}</span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </nav>

            {/* Logout */}
            {isOwnProfile && (
              <div className="mt-4 pt-4 border-t border-[var(--border-color)]">
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-[14px] text-sm font-medium text-[#f23f43] hover:bg-[#f23f43]/10 transition-colors"
                >
                  <i className="bx bx-log-out text-lg" />
                  Выйти
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* RIGHT CONTENT */}
      <div className="flex-1 h-full overflow-y-auto custom-scrollbar py-6 pr-6 pl-2">
        <div className="max-w-[720px]">

          {/* ===== PROFILE TAB ===== */}
          {activeTab === 'profile' && (
            <div className="space-y-5 animate-in fade-in duration-300">
              {/* Banner + Avatar Card */}
              <div className="bg-[var(--bg-secondary)]/60 backdrop-blur-2xl border border-[var(--border-color)] rounded-[28px] overflow-hidden">
                <div className="h-32 bg-gradient-to-r from-[#5865f2] to-[#7113cf] relative">
                  <div className="absolute inset-0 bg-black/20" />
                </div>

                <div className="px-6 pb-6 relative">
                  <div className="flex items-end gap-5 -mt-12">
                    <div className="relative group shrink-0">
                      {avatarLoading ? (
                        <div className="w-24 h-24 rounded-[24px] bg-[var(--bg-secondary)] border-4 border-[var(--bg-secondary)] flex items-center justify-center">
                          <i className="bx bx-loader-alt bx-spin text-2xl text-[var(--accent-color)]" />
                        </div>
                      ) : avatarUrl ? (
                        <img src={avatarUrl} alt="" className="w-24 h-24 rounded-[24px] object-cover border-4 border-[var(--bg-secondary)] shadow-xl" />
                      ) : (
                        <div className="w-24 h-24 rounded-[24px] bg-gradient-to-tr from-[#5865f2] to-[#7113cf] flex items-center justify-center text-3xl font-bold text-white border-4 border-[var(--bg-secondary)] shadow-xl">
                          {(userData?.username || 'U').charAt(0).toUpperCase()}
                        </div>
                      )}
                      {isOwnProfile && (
                        <label className="absolute inset-0 rounded-[24px] bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer">
                          <i className="bx bx-camera text-2xl text-white" />
                          <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
                        </label>
                      )}
                    </div>

                    <div className="flex-1 min-w-0 pb-1">
                      <h1 className="text-2xl font-bold text-[var(--text-primary)] truncate">{userData?.display_name || userData?.username}</h1>
                      <p className="text-sm text-[var(--text-muted)]">@{userData?.username}</p>
                      {userData?.custom_status && (
                        <p className="text-xs text-[var(--text-muted)] mt-1 truncate">{userData.custom_status}</p>
                      )}
                    </div>

                    {isOwnProfile && (
                      <button
                        onClick={() => navigator.clipboard.writeText(window.location.href)}
                        className="shrink-0 px-4 py-2 bg-white/5 hover:bg-white/10 border border-[var(--border-color)] rounded-xl text-sm text-[var(--text-primary)] transition-colors"
                      >
                        <i className="bx bx-link mr-1.5" />Копировать ссылку
                      </button>
                    )}
                  </div>

                  <div className="flex gap-6 mt-5 px-1">
                    <div className="text-center">
                      <div className="text-xl font-bold text-[var(--text-primary)]">{friends.length}</div>
                      <div className="text-xs text-[var(--text-muted)]">Друзей</div>
                    </div>
                    <div className="text-center">
                      <div className="text-xl font-bold text-[#3ba55c]">{onlineFriends}</div>
                      <div className="text-xs text-[var(--text-muted)]">В сети</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Edit Profile Fields */}
              {isOwnProfile && (
                <div className="bg-[var(--bg-secondary)]/60 backdrop-blur-2xl border border-[var(--border-color)] rounded-[28px] p-6 space-y-5">
                  <h3 className="text-lg font-bold text-[var(--text-primary)]">Редактировать профиль</h3>

                  <div>
                    <label className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-2 block">Отображаемое имя</label>
                    <input type="text" value={displayNameInput} onChange={(e) => setDisplayNameInput(e.target.value)}
                      className="w-full bg-[var(--bg-primary)]/50 border border-[var(--border-color)] rounded-2xl px-4 py-3 text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none focus:border-[var(--accent-color)]/50 transition-colors"
                      placeholder="Ваше имя" />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-2 block">О себе</label>
                    <textarea value={bioInput} onChange={(e) => setBioInput(e.target.value)}
                      className="w-full bg-[var(--bg-primary)]/50 border border-[var(--border-color)] rounded-2xl px-4 py-3 text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none focus:border-[var(--accent-color)]/50 transition-colors resize-none"
                      placeholder="Расскажите о себе..." rows={3} maxLength={500} />
                    <p className="text-[11px] text-[var(--text-muted)] mt-1 text-right">{bioInput.length}/500</p>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-2 block">Кастомный статус</label>
                    <input type="text" value={customStatusInput} onChange={(e) => setCustomStatusInput(e.target.value)}
                      className="w-full bg-[var(--bg-primary)]/50 border border-[var(--border-color)] rounded-2xl px-4 py-3 text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none focus:border-[var(--accent-color)]/50 transition-colors"
                      placeholder="Например: ☕ На созвоне" maxLength={140} />
                    <p className="text-[11px] text-[var(--text-muted)] mt-1 text-right">{customStatusInput.length}/140</p>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-2 block">Язык</label>
                      <select value={locale} onChange={(e) => handleLanguageChange(e.target.value)}
                        className="w-full bg-[var(--bg-primary)]/50 border border-[var(--border-color)] rounded-2xl px-4 py-3 text-[var(--text-primary)] outline-none focus:border-[var(--accent-color)]/50 transition-colors appearance-none cursor-pointer">
                        <option value="ru">Русский</option>
                        <option value="en">English</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-2 block">Тема оформления</label>
                      <select value={theme} onChange={(e) => setTheme(e.target.value as any)}
                        className="w-full bg-[var(--bg-primary)]/50 border border-[var(--border-color)] rounded-2xl px-4 py-3 text-[var(--text-primary)] outline-none focus:border-[var(--accent-color)]/50 transition-colors appearance-none cursor-pointer">
                        <option value="dark">Тёмная</option>
                        <option value="light">Светлая</option>
                        <option value="system">Системная</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-2 block">Email</label>
                    <div className="relative">
                      <input type="email" value={userData?.email || ""} readOnly
                        className="w-full bg-[var(--bg-primary)]/30 border border-[var(--border-color)] rounded-2xl px-4 py-3 text-[var(--text-muted)] cursor-not-allowed" />
                      <i className="bx bx-lock-alt absolute right-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-2">
                    {saveSuccess && <span className="text-sm text-[#3ba55c] animate-in fade-in"><i className="bx bx-check mr-1" />Сохранено</span>}
                    <button onClick={handleSaveProfile} disabled={saving}
                      className="px-6 py-2.5 bg-[var(--accent-color)] hover:bg-[var(--accent-hover)] disabled:opacity-50 text-white rounded-xl font-medium transition-colors text-sm">
                      {saving ? <i className="bx bx-loader-alt bx-spin mr-1" /> : null}
                      Сохранить
                    </button>
                  </div>
                </div>
              )}

              {/* Friends list */}
              {friends.length > 0 && (
                <div className="bg-[var(--bg-secondary)]/60 backdrop-blur-2xl border border-[var(--border-color)] rounded-[28px] p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-bold text-[var(--text-primary)]">Друзья</h3>
                    <span className="text-xs text-[var(--text-muted)] bg-white/5 px-2.5 py-1 rounded-full">{friends.length}</span>
                  </div>
                  <div className="space-y-1 max-h-[300px] overflow-y-auto custom-scrollbar">
                    {friends.map(f => (
                      <div key={f.id} onClick={() => navigate(`/profile/${f.username}`)}
                        className="flex items-center gap-3 p-3 rounded-[16px] hover:bg-white/[0.04] transition-colors cursor-pointer">
                        <div className="relative shrink-0">
                          {f.avatar ? (
                            <img src={f.avatar.startsWith('http') ? f.avatar : `${API_BASE}${f.avatar}`} alt="" className="w-10 h-10 rounded-[14px] object-cover" />
                          ) : (
                            <div className="w-10 h-10 rounded-[14px] bg-gradient-to-tr from-[#5865f2] to-[#7113cf] flex items-center justify-center text-sm font-bold text-white">
                              {(f.display_name || f.username).charAt(0).toUpperCase()}
                            </div>
                          )}
                          {f.status === 'online' && (
                            <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-[#3ba55c] border-2 border-[var(--bg-secondary)] rounded-full" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-[var(--text-primary)] truncate">{f.display_name || f.username}</p>
                          <p className="text-[11px] text-[var(--text-muted)]">
                            {f.custom_status?.trim() || formatPresence(f.status, f.last_seen_at)}
                          </p>
                        </div>
                        <button onClick={(e) => { e.stopPropagation(); navigate(`/dialogs?friend=${f.username}`); }}
                          className="shrink-0 w-8 h-8 rounded-xl hover:bg-white/10 flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors">
                          <i className="bx bx-message-rounded text-lg" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {isOwnProfile && recommendations.length > 0 && (
                <div className="bg-[var(--bg-secondary)]/60 backdrop-blur-2xl border border-[var(--border-color)] rounded-[28px] p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-bold text-[var(--text-primary)]">Возможно вы знакомы</h3>
                    <span className="text-xs text-[var(--text-muted)] bg-white/5 px-2.5 py-1 rounded-full">{recommendations.length}</span>
                  </div>
                  <div className="space-y-1 max-h-[260px] overflow-y-auto custom-scrollbar">
                    {recommendations.map((u) => (
                      <div key={u.id} className="flex items-center gap-3 p-3 rounded-[16px] hover:bg-white/[0.04] transition-colors">
                        <div className="relative shrink-0 cursor-pointer" onClick={() => navigate(`/profile/${u.username}`)}>
                          {u.avatar ? (
                            <img src={u.avatar.startsWith('http') ? u.avatar : `${API_BASE}${u.avatar}`} alt="" className="w-10 h-10 rounded-[14px] object-cover" />
                          ) : (
                            <div className="w-10 h-10 rounded-[14px] bg-gradient-to-tr from-[#5865f2] to-[#7113cf] flex items-center justify-center text-sm font-bold text-white">
                              {(u.display_name || u.username).charAt(0).toUpperCase()}
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1 cursor-pointer" onClick={() => navigate(`/profile/${u.username}`)}>
                          <p className="text-sm font-medium text-[var(--text-primary)] truncate">{u.display_name || u.username}</p>
                          <p className="text-[11px] text-[var(--text-muted)]">
                            {u.mutual_count > 0 ? `${u.mutual_count} общ. контактов` : (u.custom_status?.trim() || formatPresence(u.status, u.last_seen_at))}
                          </p>
                        </div>
                        <button
                          onClick={() => handleAddRecommendation(u)}
                          disabled={addingRecommendationId === u.id}
                          className="shrink-0 px-3 py-1.5 rounded-lg bg-[var(--accent-color)]/15 hover:bg-[var(--accent-color)]/25 disabled:opacity-60 text-xs text-[var(--accent-color)] transition-colors"
                        >
                          {addingRecommendationId === u.id ? '...' : 'В избранное'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {!isOwnProfile && mutualFriends.length > 0 && (
                <div className="bg-[var(--bg-secondary)]/60 backdrop-blur-2xl border border-[var(--border-color)] rounded-[28px] p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-bold text-[var(--text-primary)]">Общие друзья</h3>
                    <span className="text-xs text-[var(--text-muted)] bg-white/5 px-2.5 py-1 rounded-full">{mutualFriends.length}</span>
                  </div>
                  <div className="space-y-1 max-h-[260px] overflow-y-auto custom-scrollbar">
                    {mutualFriends.map(f => (
                      <div key={f.id} onClick={() => navigate(`/profile/${f.username}`)}
                        className="flex items-center gap-3 p-3 rounded-[16px] hover:bg-white/[0.04] transition-colors cursor-pointer">
                        <div className="relative shrink-0">
                          {f.avatar ? (
                            <img src={f.avatar.startsWith('http') ? f.avatar : `${API_BASE}${f.avatar}`} alt="" className="w-10 h-10 rounded-[14px] object-cover" />
                          ) : (
                            <div className="w-10 h-10 rounded-[14px] bg-gradient-to-tr from-[#5865f2] to-[#7113cf] flex items-center justify-center text-sm font-bold text-white">
                              {(f.display_name || f.username).charAt(0).toUpperCase()}
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-[var(--text-primary)] truncate">{f.display_name || f.username}</p>
                          <p className="text-[11px] text-[var(--text-muted)]">{f.custom_status?.trim() || formatPresence(f.status, f.last_seen_at)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ===== SECURITY TAB ===== */}
          {activeTab === 'security' && (
            <div className="space-y-5 animate-in fade-in duration-300">
              <div className="bg-[var(--bg-secondary)]/60 backdrop-blur-2xl border border-[var(--border-color)] rounded-[28px] p-6 space-y-5">
                <h3 className="text-lg font-bold text-[var(--text-primary)]">Смена пароля</h3>

                <div>
                  <label className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-2 block">Текущий пароль</label>
                  <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full bg-[var(--bg-primary)]/50 border border-[var(--border-color)] rounded-2xl px-4 py-3 text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none focus:border-[var(--accent-color)]/50 transition-colors"
                    placeholder="--------" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-2 block">Новый пароль</label>
                  <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full bg-[var(--bg-primary)]/50 border border-[var(--border-color)] rounded-2xl px-4 py-3 text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none focus:border-[var(--accent-color)]/50 transition-colors"
                    placeholder="Минимум 6 символов" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-2 block">Подтвердите пароль</label>
                  <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full bg-[var(--bg-primary)]/50 border border-[var(--border-color)] rounded-2xl px-4 py-3 text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none focus:border-[var(--accent-color)]/50 transition-colors"
                    placeholder="Повторите новый пароль" />
                  {newPassword && confirmPassword && newPassword !== confirmPassword && (
                    <p className="text-xs text-[#f23f43] mt-1.5">Пароли не совпадают</p>
                  )}
                </div>

                {passwordMsg && (
                  <p className={`text-sm ${passwordMsg.type === 'success' ? 'text-[#3ba55c]' : 'text-[#f23f43]'}`}>
                    {passwordMsg.text}
                  </p>
                )}

                <div className="flex justify-end pt-1">
                  <button onClick={handleChangePassword}
                    disabled={!currentPassword || !newPassword || newPassword !== confirmPassword}
                    className="px-6 py-2.5 bg-[var(--accent-color)] hover:bg-[var(--accent-hover)] disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl font-medium transition-colors text-sm">
                    Изменить пароль
                  </button>
                </div>
              </div>

              <div className="bg-[var(--bg-secondary)]/60 backdrop-blur-2xl border border-[var(--border-color)] rounded-[28px] p-6">
                <h3 className="text-lg font-bold text-[var(--text-primary)] mb-4">Двухфакторная аутентификация</h3>
                <div className="flex items-center justify-between p-4 rounded-[18px] bg-white/[0.03] border border-white/[0.04]">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-[14px] bg-[var(--accent-color)]/15 flex items-center justify-center">
                      <i className="bx bx-shield-quarter text-xl text-[var(--accent-color)]" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-[var(--text-primary)]">TOTP Аутентификатор</p>
                      <p className="text-[11px] text-[var(--text-muted)]">Google Authenticator / Authy</p>
                    </div>
                  </div>
                  <span className="px-4 py-2 bg-white/5 border border-[var(--border-color)] rounded-xl text-sm text-[var(--text-muted)]">
                    Скоро
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* ===== PRIVACY TAB ===== */}
          {activeTab === 'privacy' && (
            <div className="space-y-5 animate-in fade-in duration-300">
              <div className="bg-[var(--bg-secondary)]/60 backdrop-blur-2xl border border-[var(--border-color)] rounded-[28px] p-6 space-y-5">
                <h3 className="text-lg font-bold text-[var(--text-primary)]">Видимость присутствия</h3>
                <div className="space-y-2">
                  {[
                    { value: 'public', label: 'Все', desc: 'Ваш статус виден всем', icon: 'bx-globe' },
                    { value: 'friends', label: 'Только друзья', desc: 'Статус виден только друзьям', icon: 'bx-group' },
                    { value: 'off', label: 'Никто', desc: 'Статус скрыт от всех', icon: 'bx-hide' },
                  ].map(opt => (
                    <label key={opt.value} onClick={() => setPrivacyVisibility(opt.value)}
                      className="flex items-center gap-4 p-4 rounded-[18px] bg-white/[0.02] hover:bg-white/[0.04] border border-white/[0.04] cursor-pointer transition-colors">
                      <input type="radio" name="presence_visibility" value={opt.value}
                        checked={privacyVisibility === opt.value} onChange={() => setPrivacyVisibility(opt.value)}
                        className="accent-[var(--accent-color)] w-4 h-4" />
                      <div className="w-9 h-9 rounded-[12px] bg-[var(--accent-color)]/10 flex items-center justify-center shrink-0">
                        <i className={`bx ${opt.icon} text-lg text-[var(--accent-color)]`} />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-[var(--text-primary)]">{opt.label}</p>
                        <p className="text-[11px] text-[var(--text-muted)]">{opt.desc}</p>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              <div className="bg-[var(--bg-secondary)]/60 backdrop-blur-2xl border border-[var(--border-color)] rounded-[28px] p-6 space-y-3">
                <h3 className="text-lg font-bold text-[var(--text-primary)] mb-2">Активность</h3>
                {[
                  { label: 'Показывать активность', desc: 'Другие увидят чем вы занимаетесь', checked: showActivity, toggle: () => setShowActivity(!showActivity) },
                  { label: 'Геолокация', desc: 'Разрешить определение местоположения', checked: geoOptIn, toggle: () => setGeoOptIn(!geoOptIn) },
                  { label: 'Звук уведомлений', desc: 'Воспроизводить звук при новых уведомлениях', checked: notificationSoundEnabled, toggle: () => setNotificationSoundEnabled(!notificationSoundEnabled) },
                ].map(item => (
                  <div key={item.label} onClick={item.toggle}
                    className="flex items-center justify-between p-4 rounded-[18px] bg-white/[0.02] hover:bg-white/[0.04] border border-white/[0.04] cursor-pointer transition-colors">
                    <div>
                      <p className="text-sm font-medium text-[var(--text-primary)]">{item.label}</p>
                      <p className="text-[11px] text-[var(--text-muted)]">{item.desc}</p>
                    </div>
                    <div className={`w-11 h-6 rounded-full transition-colors relative ${item.checked ? 'bg-[var(--accent-color)]' : 'bg-[#4e5058]'}`}>
                      <div className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${item.checked ? 'left-[22px]' : 'left-0.5'}`} />
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end">
                <button onClick={handleSavePrivacy} disabled={privacySaving}
                  className="px-6 py-2.5 bg-[var(--accent-color)] hover:bg-[var(--accent-hover)] disabled:opacity-50 text-white rounded-xl font-medium transition-colors text-sm">
                  {privacySaving ? <i className="bx bx-loader-alt bx-spin mr-1" /> : null}
                  Сохранить
                </button>
              </div>
            </div>
          )}

          {/* ===== SESSIONS TAB ===== */}
          {activeTab === 'sessions' && (
            <div className="space-y-5 animate-in fade-in duration-300">
              <div className="bg-[var(--bg-secondary)]/60 backdrop-blur-2xl border border-[var(--border-color)] rounded-[28px] p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-bold text-[var(--text-primary)]">Устройства</h3>
                  <button onClick={loadSessions} className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors">
                    <i className="bx bx-refresh text-lg" />
                  </button>
                </div>

                <div className="mb-5 rounded-[18px] border border-[var(--border-color)] bg-white/[0.02] p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[var(--text-primary)]">Вход по QR на другом устройстве</p>
                      <p className="text-[11px] text-[var(--text-muted)] mt-1">
                        Покажите этот QR на авторизованном устройстве, затем подтвердите вход выбором правильного кода.
                      </p>
                    </div>
                    <button
                      onClick={startSourceQrChallenge}
                      disabled={sourceQrLoading}
                      className="px-3 py-1.5 rounded-lg bg-[var(--accent-color)]/15 hover:bg-[var(--accent-color)]/25 text-[var(--accent-color)] text-xs font-semibold disabled:opacity-50"
                    >
                      {sourceQrLoading ? 'Подготовка...' : sourceQrChallenge ? 'Обновить QR' : 'Показать QR'}
                    </button>
                  </div>

                  {sourceQrError && (
                    <p className="text-[11px] text-[#f23f43] mt-3">{sourceQrError}</p>
                  )}

                  {sourceQrChallenge && (
                    <div className="mt-4">
                      <div className="rounded-xl border border-white/[0.07] bg-black/30 p-3">
                        {sourceQrDataUrl ? (
                          <img
                            src={sourceQrDataUrl}
                            alt="Источник входа по QR"
                            className="w-[220px] h-[220px] rounded-lg border border-white/[0.08] bg-black mx-auto"
                          />
                        ) : (
                          <div className="h-[220px] flex items-center justify-center text-[var(--text-muted)] text-sm">
                            Генерация QR...
                          </div>
                        )}
                        <div className="mt-3 text-center">
                          <p className="text-[11px] text-[var(--text-muted)]">
                            Статус: <span className="text-[var(--text-primary)]">{qrStatusLabel(sourceQrChallenge.status)}</span>
                          </p>
                          {sourceQrTargetDevice && (
                            <p className="text-[11px] text-[var(--text-muted)] mt-1">
                              Целевое устройство: <span className="text-[var(--text-primary)]">{sourceQrTargetDevice}</span>
                            </p>
                          )}
                        </div>
                        <button
                          onClick={resetSourceQrChallenge}
                          className="w-full mt-3 py-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-sm text-[var(--text-primary)]"
                        >
                          Закрыть QR
                        </button>
                      </div>

                      {sourceQrOptions.length > 0 && (
                        <div className="mt-4">
                          <p className="text-xs uppercase tracking-wide text-[var(--text-muted)] mb-2">
                            Выберите код, показанный на устройстве входа
                          </p>
                          <div className="grid grid-cols-3 gap-2">
                            {sourceQrOptions.map((code) => (
                              <button
                                key={code}
                                onClick={() => approveSourceQrChallenge(code)}
                                disabled={Boolean(sourceQrApprovingCode)}
                                className="rounded-lg border border-[var(--border-color)] bg-white/[0.03] hover:bg-white/[0.08] py-2 text-[var(--text-primary)] font-semibold disabled:opacity-50"
                              >
                                {sourceQrApprovingCode === code ? '...' : code}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {sessionsLoading ? (
                  <div className="flex justify-center py-8">
                    <div className="w-8 h-8 border-2 border-[var(--accent-color)]/30 border-t-[var(--accent-color)] rounded-full animate-spin" />
                  </div>
                ) : (
                  <div className="space-y-2">
                    {sessions.map((session, idx) => {
                      const key = session.session_id ?? String(session._legacy_token_id ?? idx);
                      const isMobile = /Android|iOS|iPadOS/i.test(session.os ?? '');
                      const isApp = /Mobile App|Expo/i.test(session.browser ?? '');
                      const icon = isApp ? 'bx-mobile-alt' : isMobile ? 'bx-mobile' : 'bx-desktop';
                      const deviceLabel = session.device_name
                        || (session.os ? session.os : null)
                        || 'Устройство';
                      const subtitle = [session.browser, session.ip_address].filter(Boolean).join(' · ');
                      const timeLabel = session.last_used_at
                        ? `Активно: ${new Date(session.last_used_at).toLocaleString('ru-RU', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}`
                        : `Создано: ${new Date(session.created_at).toLocaleString('ru-RU', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}`;
                      return (
                        <div key={key}
                          className={`flex items-center gap-4 p-4 rounded-[18px] ${session.is_current ? 'bg-[var(--accent-color)]/5 border border-[var(--accent-color)]/20' : 'bg-white/[0.02] border border-white/[0.04]'}`}>
                          <div className={`w-10 h-10 rounded-[14px] flex items-center justify-center shrink-0 ${session.is_current ? 'bg-[var(--accent-color)]/15' : 'bg-white/5'}`}>
                            <i className={`bx ${icon} text-xl ${session.is_current ? 'text-[var(--accent-color)]' : 'text-[var(--text-muted)]'}`} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-[var(--text-primary)] truncate">{deviceLabel}</p>
                            {subtitle && <p className="text-[11px] text-[var(--text-muted)] truncate">{subtitle}</p>}
                            <p className="text-[11px] text-[var(--text-muted)]">{timeLabel}</p>
                          </div>
                          {session.is_current ? (
                            <span className="text-[11px] text-[#3ba55c] bg-[#3ba55c]/10 px-2.5 py-1 rounded-full font-medium shrink-0">Текущая</span>
                          ) : (
                            <button
                              onClick={() => handleRevokeSession(session)}
                              disabled={revokingSessionKey === key}
                              className="px-3 py-1.5 text-xs font-medium bg-[#f23f43]/10 hover:bg-[#f23f43]/20 disabled:opacity-50 text-[#f23f43] rounded-xl transition-colors shrink-0"
                            >
                              {revokingSessionKey === key ? '...' : 'Завершить'}
                            </button>
                          )}
                        </div>
                      );
                    })}
                    {sessions.length === 0 && (
                      <p className="text-center text-[var(--text-muted)] py-4">Нет активных устройств</p>
                    )}
                  </div>
                )}

                {sessions.filter(s => !s.is_current).length > 0 && (
                  <div className="mt-5 pt-5 border-t border-[var(--border-color)]">
                    <button onClick={handleRevokeAll}
                      className="px-5 py-2.5 bg-[#f23f43]/10 hover:bg-[#f23f43]/20 text-[#f23f43] rounded-xl text-sm font-medium transition-colors">
                      Выйти со всех устройств
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ===== BLOCKED TAB ===== */}
          {activeTab === 'blocked' && (
            <div className="space-y-5 animate-in fade-in duration-300">
              <div className="bg-[var(--bg-secondary)]/60 backdrop-blur-2xl border border-[var(--border-color)] rounded-[28px] p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-bold text-[var(--text-primary)]">Чёрный список</h3>
                  {blockedUsers.length > 0 && (
                    <span className="text-xs text-[var(--text-muted)] bg-white/5 px-2.5 py-1 rounded-full">{blockedUsers.length}</span>
                  )}
                </div>

                {blockedUsers.length > 0 ? (
                  <div className="space-y-1">
                    {blockedUsers.map(user => (
                      <div key={user.id} className="flex items-center gap-3 p-3 rounded-[16px] hover:bg-white/[0.04] transition-colors">
                        <div className="w-10 h-10 rounded-[14px] bg-gradient-to-tr from-[#5865f2] to-[#7113cf] flex items-center justify-center text-sm font-bold text-white shrink-0">
                          {(user.display_name || user.username).charAt(0).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-[var(--text-primary)] truncate">{user.display_name || user.username}</p>
                          <p className="text-[11px] text-[var(--text-muted)] truncate">
                            {user.custom_status?.trim() || formatPresence(user.status, user.last_seen_at)}
                          </p>
                        </div>
                        <button onClick={async () => {
                          try {
                            await api.post('/friends/unblock', { user_id: user.id });
                            setBlockedUsers(prev => prev.filter(u => u.id !== user.id));
                          } catch { alert('Ошибка разблокировки'); }
                        }}
                          className="px-3 py-1.5 text-xs font-medium bg-white/5 hover:bg-[var(--accent-color)] border border-[var(--border-color)] hover:border-[var(--accent-color)] text-[var(--text-primary)] rounded-xl transition-all">
                          Разблокировать
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <div className="w-16 h-16 rounded-[20px] bg-white/[0.03] flex items-center justify-center mx-auto mb-4">
                      <i className="bx bx-check-shield text-3xl text-[#3ba55c]" />
                    </div>
                    <p className="text-[var(--text-primary)] font-medium mb-1">Список пуст</p>
                    <p className="text-sm text-[var(--text-muted)]">Заблокированные пользователи появятся здесь</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ===== ACCOUNT TAB ===== */}
          {activeTab === 'account' && (
            <div className="space-y-5 animate-in fade-in duration-300">
              <div className="bg-[var(--bg-secondary)]/60 backdrop-blur-2xl border border-[var(--border-color)] rounded-[28px] p-6">
                <h3 className="text-lg font-bold text-[var(--text-primary)] mb-4">Экспорт данных</h3>
                <div className="flex items-center justify-between p-4 rounded-[18px] bg-white/[0.03] border border-white/[0.04]">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-[14px] bg-[var(--accent-color)]/15 flex items-center justify-center">
                      <i className="bx bx-download text-xl text-[var(--accent-color)]" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-[var(--text-primary)]">Скачать мои данные</p>
                      <p className="text-[11px] text-[var(--text-muted)]">Экспортировать информацию аккаунта</p>
                    </div>
                  </div>
                  <span className="px-4 py-2 bg-white/5 border border-[var(--border-color)] rounded-xl text-sm text-[var(--text-muted)]">
                    Скоро
                  </span>
                </div>
              </div>

              <div className="bg-[var(--bg-secondary)]/60 backdrop-blur-2xl border border-[#f23f43]/10 rounded-[28px] p-6">
                <h3 className="text-lg font-bold text-[#f23f43] mb-4">Опасная зона</h3>

                {!deleteConfirm ? (
                  <div className="flex items-center justify-between p-4 rounded-[18px] bg-[#f23f43]/5 border border-[#f23f43]/10">
                    <div>
                      <p className="text-sm font-medium text-[var(--text-primary)]">Удалить аккаунт</p>
                      <p className="text-[11px] text-[var(--text-muted)]">Все данные будут удалены навсегда</p>
                    </div>
                    <button onClick={() => setDeleteConfirm(true)}
                      className="px-4 py-2 bg-[#f23f43] hover:bg-[#d63031] rounded-xl text-sm text-white font-medium transition-colors">
                      Удалить
                    </button>
                  </div>
                ) : (
                  <div className="p-4 rounded-[18px] bg-[#f23f43]/5 border border-[#f23f43]/10 space-y-4">
                    <p className="text-sm text-[var(--text-primary)]">Введите пароль для подтверждения удаления:</p>
                    <input type="password" value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)}
                      className="w-full bg-[var(--bg-primary)]/50 border border-[#f23f43]/30 rounded-2xl px-4 py-3 text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none"
                      placeholder="Ваш пароль" />
                    <div className="flex gap-3 justify-end">
                      <button onClick={() => { setDeleteConfirm(false); setDeletePassword(""); }}
                        className="px-4 py-2 bg-white/5 hover:bg-white/10 rounded-xl text-sm text-[var(--text-primary)] transition-colors">
                        Отмена
                      </button>
                      <button onClick={handleDeleteAccount}
                        className="px-4 py-2 bg-[#f23f43] hover:bg-[#d63031] rounded-xl text-sm text-white font-medium transition-colors">
                        Подтвердить удаление
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}



