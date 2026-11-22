import React, { useState, useEffect, useRef, useCallback } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { useTheme } from "../../contexts/ThemeContext";
import { useLocale } from "../../contexts/LocaleContext";
import { useNotifications } from "../../contexts/NotificationsContext";
import type { Locale } from "../../i18n";
import { NxIcons } from "../nx/NxIcons";
import { avatarGradient } from "../../utils/avatarColor";
import api, { resolveWebDeviceName } from "../../api/axios";
import { logout } from "../../utils/auth";
import DeviceQrLogin from "./DeviceQrLogin";
import type { User } from "../../types/types";
import {
  loadAppearancePreferences,
  saveAppearancePreferences,
  type AppearancePreferences,
} from "../../utils/appearancePreferences";
import type { NotificationPreferences } from "../../utils/notificationPreferences";

type Section = "account" | "appearance" | "notifications" | "privacy" | "devices" | "language" | "shortcuts" | "about";

interface Session {
  session_id: string | null;
  device_name: string | null;
  browser: string | null;
  os: string | null;
  ip_address: string | null;
  last_used_at: string | null;
  created_at: string;
  is_current: boolean;
  is_expired?: boolean;
}

function getSessionDeviceLabel(session: Session): string {
  const deviceName = session.device_name?.trim();
  if (deviceName && !/^(unknown(?: device)?|неизвестное устройство)$/i.test(deviceName)) {
    return deviceName;
  }

  const details = [session.browser, session.os].filter(Boolean).join(" - ");
  if (details) return details;
  return session.is_current ? resolveWebDeviceName() : "Неизвестное устройство";
}

const SECTIONS: { id: Section; icon: React.ReactNode; label: string }[] = [
  { id: "account",       icon: <NxIcons.user size={16} />,     label: "Аккаунт" },
  { id: "appearance",    icon: <NxIcons.palette size={16} />,  label: "Внешний вид" },
  { id: "notifications", icon: <NxIcons.bell size={16} />,     label: "Уведомления" },
  { id: "privacy",       icon: <NxIcons.shield size={16} />,   label: "Приватность" },
  { id: "devices",       icon: <NxIcons.monitor size={16} />,  label: "Устройства" },
  { id: "language",      icon: <NxIcons.globe size={16} />,    label: "Язык и регион" },
  { id: "shortcuts",     icon: <NxIcons.command size={16} />,  label: "Горячие клавиши" },
  { id: "about",         icon: <NxIcons.sparkles size={16} />, label: "О приложении" },
];

// ── primitives ─────────────────────────────────────────────────
function NavItem({ active, icon, label, onClick }: { active: boolean; icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button
      className={active ? "nx-glass-2" : undefined}
      onClick={onClick}
      style={{
        width: "100%", display: "flex", alignItems: "center", gap: 10,
        padding: "10px 12px",
        border: "1px solid", borderColor: active ? "var(--nx-line-strong)" : "transparent",
        borderRadius: 12,
        color: active ? "var(--nx-text)" : "var(--nx-text-muted)",
        cursor: "pointer", fontFamily: "var(--nx-font)",
        fontSize: 14, fontWeight: 500, textAlign: "left", transition: "background 0.15s",
      }}
      onMouseOver={(e) => { if (!active) e.currentTarget.style.background = "rgba(255,255,255,0.04)"; }}
      onMouseOut={(e) => { if (!active) e.currentTarget.style.background = "transparent"; }}
    >
      <span style={{ color: active ? "var(--nx-accent)" : "var(--nx-text-faint)" }}>{icon}</span>
      {label}
    </button>
  );
}

function PageHeader({ kicker, title, sub, action }: { kicker: string; title: string; sub?: string; action?: React.ReactNode }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", marginBottom: 28, gap: 24 }}>
      <div>
        <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.09em", textTransform: "uppercase", color: "var(--nx-accent)", marginBottom: 8 }}>{kicker}</div>
        <h1 style={{ margin: 0, fontSize: 28, fontWeight: 600, letterSpacing: "-0.018em", color: "var(--nx-text)" }}>{title}</h1>
        {sub && <p style={{ marginTop: 8, fontSize: 13, color: "var(--nx-text-muted)", maxWidth: 560, lineHeight: 1.5, margin: "8px 0 0" }}>{sub}</p>}
      </div>
      {action}
    </div>
  );
}

function SectionCard({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 28 }}>
      <div style={{ padding: "0 4px 14px" }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: "var(--nx-text)" }}>{title}</div>
        {sub && <div style={{ marginTop: 3, fontSize: 12, color: "var(--nx-text-muted)" }}>{sub}</div>}
      </div>
      <div className="nx-glass" style={{ borderRadius: "var(--nx-r-lg)", overflow: "hidden" }}>
        {children}
      </div>
    </div>
  );
}

function SettingRow({ icon, title, description, action, danger, last }: {
  icon?: React.ReactNode; title: string; description?: string;
  action?: React.ReactNode; danger?: boolean; last?: boolean;
}) {
  return (
    <div style={{
      padding: "var(--nx-setting-row-padding, 18px 20px)",
      borderBottom: last ? "none" : "1px solid var(--nx-line)",
      display: "flex", flexWrap: "wrap", alignItems: "center", gap: 16,
    }}>
      {icon && (
        <span style={{
          width: 40, height: 40, borderRadius: 12,
          background: danger ? "rgba(237,66,69,0.1)" : "#202020",
          border: `1px solid ${danger ? "rgba(237,66,69,0.2)" : "rgba(255,255,255,0.07)"}`,
          color: danger ? "var(--nx-danger)" : "var(--nx-text-muted)",
          display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
        }}>{icon}</span>
      )}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 14, fontWeight: 500, color: danger ? "var(--nx-danger)" : "var(--nx-text)" }}>{title}</div>
        {description && <div style={{ fontSize: 12, color: "var(--nx-text-muted)", marginTop: 2 }}>{description}</div>}
      </div>
      {action && <div style={{ flexShrink: 0 }}>{action}</div>}
    </div>
  );
}

function Toggle({ value, onChange, disabled = false }: { value: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={value}
      disabled={disabled}
      onClick={() => onChange(!value)}
      style={{
        position: "relative", width: 44, height: 24, borderRadius: 999,
        background: value ? "var(--nx-accent)" : "#2a2a2a",
        border: 0, cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.55 : 1, transition: "background 0.2s", flexShrink: 0,
      }}
    >
      <span style={{
        position: "absolute", top: 3, left: 3,
        width: 18, height: 18, borderRadius: "50%",
        background: "#fff", boxShadow: "0 1px 3px rgba(0,0,0,0.4)",
        transition: "transform 0.2s", transform: value ? "translateX(20px)" : "translateX(0)", display: "block",
      }} />
    </button>
  );
}

function GhostBtn({ onClick, children }: { onClick?: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: "7px 14px", borderRadius: 10,
        background: "transparent", border: "1px solid var(--nx-line-strong)",
        color: "var(--nx-text-muted)", fontSize: 13, fontWeight: 500,
        cursor: "pointer", fontFamily: "var(--nx-font)",
        transition: "background 0.15s, color 0.15s",
        display: "flex", alignItems: "center", gap: 6, flexShrink: 0,
      }}
      onMouseOver={(e) => { e.currentTarget.style.background = "#202020"; e.currentTarget.style.color = "var(--nx-text)"; }}
      onMouseOut={(e) => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "var(--nx-text-muted)"; }}
    >
      {children}
    </button>
  );
}

function DangerBtn({ onClick, children, disabled = false }: { onClick?: () => void; children: React.ReactNode; disabled?: boolean }) {
  return (
    <button
      disabled={disabled}
      onClick={onClick}
      style={{
        padding: "7px 14px", borderRadius: 10,
        background: "transparent", border: "1px solid rgba(237,66,69,0.3)",
        color: "var(--nx-danger)", fontSize: 13, fontWeight: 500,
        cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.55 : 1, fontFamily: "var(--nx-font)",
        transition: "background 0.15s",
        display: "flex", alignItems: "center", gap: 6, flexShrink: 0,
      }}
      onMouseOver={(e) => { e.currentTarget.style.background = "rgba(237,66,69,0.1)"; }}
      onMouseOut={(e) => { e.currentTarget.style.background = "transparent"; }}
    >
      {children}
    </button>
  );
}

function PrimaryBtn({ onClick, disabled, children }: { onClick?: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick} disabled={disabled}
      style={{
        padding: "8px 18px", borderRadius: 10,
        background: "var(--nx-accent)", border: 0,
        color: "#fff", fontSize: 13, fontWeight: 600,
        cursor: disabled ? "default" : "pointer", opacity: disabled ? 0.5 : 1,
        fontFamily: "var(--nx-font)",
      }}
    >{children}</button>
  );
}

function TextInput({ value, onChange, placeholder, type = "text", maxLength }: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  maxLength?: number;
}) {
  return (
    <input
      type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} maxLength={maxLength}
      style={{
        width: "100%", boxSizing: "border-box",
        background: "var(--nx-surface-2)", border: "1px solid var(--nx-line)",
        borderRadius: 10, padding: "10px 14px",
        color: "var(--nx-text)", fontSize: 14, outline: "none", fontFamily: "var(--nx-font)",
      }}
      onFocus={(e) => { e.currentTarget.style.borderColor = "var(--nx-line-strong)"; }}
      onBlur={(e) => { e.currentTarget.style.borderColor = "var(--nx-line)"; }}
    />
  );
}

function SelectField<T extends string>({ value, onChange, options }: {
  value: T;
  onChange: (v: T) => void;
  options: [T, string][];
}) {
  return (
    <select
      value={value}
      onChange={(e) => {
        const selected = options.find(([option]) => option === e.target.value)?.[0];
        if (selected !== undefined) onChange(selected);
      }}
      style={{
        padding: "7px 12px", borderRadius: 10,
        background: "var(--nx-surface-2)", border: "1px solid var(--nx-line)",
        color: "var(--nx-text)", fontSize: 13, outline: "none", fontFamily: "var(--nx-font)",
        cursor: "pointer",
      }}
    >
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );
}

function Segmented({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: { id: string; label: string }[] }) {
  return (
    <div style={{ display: "inline-flex", gap: 3, padding: 3, background: "#1a1a1a", borderRadius: 10, border: "1px solid rgba(255,255,255,0.07)" }}>
      {options.map((o) => (
        <button key={o.id} onClick={() => onChange(o.id)} style={{
          padding: "5px 11px", fontSize: 12, fontWeight: 500, borderRadius: 8,
          background: o.id === value ? "#2e2e2e" : "transparent",
          color: o.id === value ? "var(--nx-text)" : "var(--nx-text-muted)",
          border: 0, cursor: "pointer", fontFamily: "var(--nx-font)", transition: "background 0.15s",
        }}>{o.label}</button>
      ))}
    </div>
  );
}

function Badge({ tone = "neutral", children }: { tone?: "success" | "accent" | "neutral" | "info"; children: React.ReactNode }) {
  const colors: Record<string, string> = {
    success: "rgba(59,165,92,0.15)",
    accent: "rgba(147,86,228,0.15)",
    info: "rgba(88,101,242,0.15)",
    neutral: "rgba(255,255,255,0.07)",
  };
  const textColors: Record<string, string> = {
    success: "#3ba55c", accent: "var(--nx-accent)", info: "#5865f2", neutral: "var(--nx-text-muted)",
  };
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 4,
      padding: "2px 8px", borderRadius: 999,
      background: colors[tone], color: textColors[tone],
      fontSize: 11, fontWeight: 700,
    }}>{children}</span>
  );
}

function getErrorMessage(error: unknown, fallback: string) {
  if (axios.isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message || fallback;
  }
  return error instanceof Error ? error.message : fallback;
}

// ── ACCOUNT ─────────────────────────────────────────────────────
function AccountPage({ user, onUserChange, onAccountDeleted }: {
  user: User | null;
  onUserChange: (u: User) => void;
  onAccountDeleted: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [displayName, setDisplayName] = useState(user?.display_name || user?.username || "");
  const [customStatus, setCustomStatus] = useState(user?.custom_status || "");
  const [bio, setBio] = useState(user?.bio || "");
  const [saving, setSaving] = useState(false);
  const [saveOk, setSaveOk] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [avatarMessage, setAvatarMessage] = useState("");
  const [curPwd, setCurPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [confPwd, setConfPwd] = useState("");
  const [pwdMsg, setPwdMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteMessage, setDeleteMessage] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setDisplayName(user?.display_name || user?.username || "");
    setCustomStatus(user?.custom_status || "");
    setBio(user?.bio || "");
  }, [user]);

  const saveProfile = async () => {
    if (!user || !displayName.trim() || displayName.trim().length > 50 || bio.length > 500 || customStatus.length > 140) {
      setProfileError("Проверьте имя (до 50), статус (до 140) и описание (до 500 символов).");
      return;
    }
    setSaving(true);
    setProfileError("");
    try {
      const { data } = await api.put("/users/me", {
        display_name: displayName.trim(),
        bio,
        custom_status: customStatus,
      });
      onUserChange(data?.data ?? data?.user ?? data);
      setSaveOk(true);
      setTimeout(() => setSaveOk(false), 2000);
    } catch (error: unknown) {
      setProfileError(getErrorMessage(error, "Не удалось сохранить профиль."));
    }
    finally { setSaving(false); }
  };

  const changePassword = async () => {
    if (!curPwd || newPwd.length < 8 || !/[A-Z]/.test(newPwd) || !/\d/.test(newPwd)) {
      setPwdMsg({ ok: false, text: "Новый пароль: минимум 8 символов, заглавная буква и цифра." });
      return;
    }
    if (newPwd !== confPwd) { setPwdMsg({ ok: false, text: "Пароли не совпадают" }); return; }
    setPasswordSaving(true);
    try {
      await api.put("/users/me/password", { current_password: curPwd, new_password: newPwd });
      setPwdMsg({ ok: true, text: "Пароль изменён" });
      setCurPwd(""); setNewPwd(""); setConfPwd("");
    } catch (error: unknown) {
      setPwdMsg({ ok: false, text: getErrorMessage(error, "Не удалось изменить пароль.") });
    } finally {
      setPasswordSaving(false);
    }
  };

  const uploadAvatar = async (file: File) => {
    setAvatarMessage("");
    if (!user) return;
    if (!["image/jpeg", "image/png", "image/gif", "image/webp"].includes(file.type)) {
      setAvatarMessage("Выберите JPG, PNG, GIF или WebP.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setAvatarMessage("Максимальный размер аватара — 5 МБ.");
      return;
    }
    const form = new FormData();
    form.append("avatar", file);
    try {
      const { data } = await api.post("/users/me/avatar", form, { headers: { "Content-Type": "multipart/form-data" } });
      const avatar = data?.avatar_url ?? data?.data?.avatar_url;
      if (!avatar) throw new Error("Сервер не вернул адрес аватара.");
      onUserChange({ ...user, avatar });
      setAvatarMessage("Аватар обновлён.");
    } catch (error: unknown) {
      setAvatarMessage(getErrorMessage(error, "Не удалось загрузить аватар."));
    }
  };

  const deleteAccount = async () => {
    if (!deletePassword) {
      setDeleteMessage("Введите пароль для подтверждения.");
      return;
    }
    setDeleting(true);
    setDeleteMessage("");
    try {
      await api.delete("/users/me", { data: { password: deletePassword } });
      await logout();
      onAccountDeleted();
    } catch (error: unknown) {
      setDeleteMessage(getErrorMessage(error, "Не удалось удалить аккаунт."));
      setDeleting(false);
    }
  };

  const name = user?.display_name || user?.username || "?";

  return (
    <>
      <PageHeader kicker="Аккаунт" title="Управление аккаунтом" sub="Базовая информация, аватар и безопасность входа." />

      {/* profile card */}
      <div style={{ background: "var(--nx-surface-1)", border: "1px solid var(--nx-line)", borderRadius: "var(--nx-r-lg)", padding: 28, marginBottom: 28 }}>
        <div style={{ display: "flex", gap: 24, alignItems: "center" }}>
          <div style={{ position: "relative", flexShrink: 0 }}>
            {user?.avatar ? (
              <img src={user.avatar} alt="" style={{ width: 80, height: 80, borderRadius: 20, objectFit: "cover" }} />
            ) : (
              <div style={{ width: 80, height: 80, borderRadius: 20, background: avatarGradient(name), display: "flex", alignItems: "center", justifyContent: "center", fontSize: 32, fontWeight: 700, color: "#fff" }}>
                {name.charAt(0).toUpperCase()}
              </div>
            )}
            <button
              onClick={() => fileRef.current?.click()}
              style={{
                position: "absolute", right: -6, bottom: -6, width: 28, height: 28, borderRadius: 999,
                background: "var(--nx-grad, var(--nx-accent))", border: "2px solid var(--nx-canvas)",
                color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
              }}
            ><NxIcons.edit size={12} /></button>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/gif,image/webp" style={{ display: "none" }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void uploadAvatar(file);
                e.target.value = "";
              }} />
          </div>

          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 20, fontWeight: 600, color: "#fff", marginBottom: 2 }}>{name}</div>
            <div style={{ fontSize: 13, color: "var(--nx-text-muted)", marginBottom: 16 }}>@{user?.username}</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <TextInput value={displayName} onChange={setDisplayName} placeholder="Отображаемое имя" maxLength={50} />
              <TextInput value={customStatus} onChange={setCustomStatus} placeholder="Статус (например, Работаю)" maxLength={140} />
            </div>
          </div>
        </div>

        <div style={{ marginTop: 16 }}>
          <textarea
            value={bio} onChange={(e) => setBio(e.target.value)} rows={2} maxLength={500} placeholder="О себе..."
            style={{
              width: "100%", boxSizing: "border-box",
              background: "#202020", border: "1px solid rgba(255,255,255,0.07)",
              borderRadius: 10, padding: "10px 14px", color: "var(--nx-text)", fontSize: 14,
              outline: "none", resize: "none", fontFamily: "var(--nx-font)",
            }}
          />
        </div>
        {(profileError || avatarMessage) && (
          <p role="status" style={{ margin: "12px 0 0", fontSize: 13, color: profileError || avatarMessage.includes("Не удалось") ? "var(--nx-danger)" : "var(--nx-success)" }}>
            {profileError || avatarMessage}
          </p>
        )}
        <div style={{ marginTop: 14, display: "flex", justifyContent: "flex-end" }}>
          <PrimaryBtn onClick={() => void saveProfile()} disabled={saving}>
            {saveOk ? "Сохранено ✓" : saving ? "Сохраняем..." : "Сохранить"}
          </PrimaryBtn>
        </div>
      </div>

      <SectionCard title="Учётные данные" sub="Email, пароль и двухфакторная аутентификация.">
        <SettingRow icon={<NxIcons.mail size={18} />} title="Электронная почта" description={user?.email || "Не указан"} action={<Badge>Подтверждение пока недоступно</Badge>} />
        <SettingRow icon={<NxIcons.lock size={18} />} title="Двухфакторная аутентификация" description="Включение 2FA пока не поддерживается сервером" action={<Badge>Скоро</Badge>} last />
      </SectionCard>

      <SectionCard title="Смена пароля">
        <div style={{ padding: 20 }}>
          <div style={{ display: "grid", gap: 10, marginBottom: 16 }}>
            <TextInput value={curPwd} onChange={setCurPwd} placeholder="Текущий пароль" type="password" />
            <TextInput value={newPwd} onChange={setNewPwd} placeholder="Новый пароль (8+, заглавная буква и цифра)" type="password" />
            <TextInput value={confPwd} onChange={setConfPwd} placeholder="Повторите новый пароль" type="password" />
          </div>
          {pwdMsg && (
            <p style={{ fontSize: 13, color: pwdMsg.ok ? "var(--nx-success)" : "var(--nx-danger)", margin: "0 0 12px" }}>
              {pwdMsg.text}
            </p>
          )}
          <PrimaryBtn onClick={() => void changePassword()} disabled={passwordSaving}>{passwordSaving ? "Сохраняем..." : "Изменить пароль"}</PrimaryBtn>
        </div>
      </SectionCard>

      <SectionCard title="Данные" sub="Экспорт и управление вашей информацией.">
        <SettingRow icon={<NxIcons.download size={18} />} title="Экспорт данных" description="Экспорт аккаунта и сообщений ещё не реализован" action={<Badge>Скоро</Badge>} />
        {!deleteConfirm ? (
          <SettingRow icon={<NxIcons.trash size={18} />} title="Удалить аккаунт" description="Удаление необратимо; для подтверждения потребуется пароль" danger action={<DangerBtn onClick={() => setDeleteConfirm(true)}>Удалить</DangerBtn>} last />
        ) : (
          <div style={{ padding: 20 }}>
            <p style={{ margin: "0 0 12px", color: "var(--nx-text-muted)", fontSize: 13 }}>Введите пароль, чтобы подтвердить удаление аккаунта и его данных.</p>
            <TextInput value={deletePassword} onChange={setDeletePassword} placeholder="Текущий пароль" type="password" />
            {deleteMessage && <p role="alert" style={{ color: "var(--nx-danger)", fontSize: 13 }}>{deleteMessage}</p>}
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 12 }}>
              <GhostBtn onClick={() => { setDeleteConfirm(false); setDeletePassword(""); setDeleteMessage(""); }}>Отмена</GhostBtn>
              <DangerBtn onClick={() => void deleteAccount()}>{deleting ? "Удаляем..." : "Удалить навсегда"}</DangerBtn>
            </div>
          </div>
        )}
      </SectionCard>
    </>
  );
}

// ── APPEARANCE ──────────────────────────────────────────────────
function AppearancePage({ theme, setTheme }: { theme: string; setTheme: (t: "dark" | "light" | "system") => void }) {
  const [preferences, setPreferences] = useState<AppearancePreferences>(loadAppearancePreferences);

  useEffect(() => {
    saveAppearancePreferences(preferences);
  }, [preferences]);

  const themes = [
    { id: "dark" as const,   label: "Тёмная",    icon: <NxIcons.moon size={22} /> },
    { id: "light" as const,  label: "Светлая",   icon: <NxIcons.sun size={22} /> },
    { id: "system" as const, label: "Системная", icon: <NxIcons.monitor size={22} /> },
  ];

  return (
    <>
      <PageHeader kicker="Внешний вид" title="Тема и интерфейс" sub="Цветовая схема, плотность, форма и glassmorphism-эффекты." />

      <SectionCard title="Тема оформления">
        <div style={{ padding: 16, display: "flex", gap: 12 }}>
          {themes.map((t) => (
            <button
              key={t.id} onClick={() => setTheme(t.id)}
              style={{
                flex: 1, padding: "18px 12px",
                background: theme === t.id ? "var(--nx-surface-2)" : "var(--nx-surface-1)",
                border: "1px solid", borderColor: theme === t.id ? "var(--nx-accent)" : "var(--nx-line)",
                borderRadius: 14, cursor: "pointer",
                display: "flex", flexDirection: "column", alignItems: "center", gap: 10,
                transition: "border-color 0.15s",
              }}
            >
              <span style={{ color: theme === t.id ? "var(--nx-accent)" : "var(--nx-text-muted)" }}>{t.icon}</span>
              <span style={{ fontSize: 13, fontWeight: 500, color: theme === t.id ? "var(--nx-text)" : "var(--nx-text-muted)" }}>{t.label}</span>
              {theme === t.id && <NxIcons.check size={14} color="var(--nx-accent)" />}
            </button>
          ))}
        </div>
      </SectionCard>

      <SectionCard title="Форма и плотность" sub="Отступы и скругления во всём интерфейсе.">
        <SettingRow icon={<NxIcons.sliders size={18} />} title="Плотность интерфейса" description="Compact уменьшает отступы, Comfy — увеличивает"
          action={<Segmented value={preferences.density} onChange={(density) => setPreferences((current) => ({ ...current, density: density as AppearancePreferences["density"] }))} options={[{ id: "compact", label: "Compact" }, { id: "regular", label: "Regular" }, { id: "comfy", label: "Comfy" }]} />} />
        <SettingRow icon={<NxIcons.palette size={18} />} title="Радиусы углов" description="Острые или мягкие скругления карточек"
          action={<Segmented value={preferences.radius} onChange={(radius) => setPreferences((current) => ({ ...current, radius: radius as AppearancePreferences["radius"] }))} options={[{ id: "sharp", label: "Sharp" }, { id: "rounded", label: "Rounded" }, { id: "soft", label: "Soft" }]} />} />
        <SettingRow icon={<NxIcons.sparkles size={18} />} title="Анимации и переходы" description="Плавные переходы между экранами"
          action={<Toggle value={preferences.animations} onChange={(animations) => setPreferences((current) => ({ ...current, animations }))} />} />
        <SettingRow icon={<NxIcons.image size={18} />} title="Glassmorphism" description="Прозрачные стеклянные поверхности" last
          action={<Toggle value={preferences.glass} onChange={(glass) => setPreferences((current) => ({ ...current, glass }))} />} />
      </SectionCard>

      <SectionCard title="Фон чата" sub="Применяется ко всем диалогам.">
        <div style={{ padding: 16, display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10 }}>
          {[
            { id: "default", name: "Default", bg: "var(--nx-canvas)" },
            { id: "aurora",  name: "Aurora",  bg: "radial-gradient(circle at 30% 20%, rgba(124,92,255,0.3), transparent 55%), #060608" },
            { id: "paper",   name: "Paper",   bg: "radial-gradient(circle at 50% 50%, #1a1820, #060608)" },
            { id: "mesh",    name: "Mesh",    bg: "linear-gradient(135deg, #1a1428 0%, #0a1a30 100%)" },
          ].map((b) => (
            <button key={b.id} onClick={() => setPreferences((current) => ({ ...current, chatBackground: b.id as AppearancePreferences["chatBackground"] }))} style={{
              padding: 0, border: "1px solid", borderColor: preferences.chatBackground === b.id ? "var(--nx-accent)" : "var(--nx-line)",
              borderRadius: 12, overflow: "hidden", cursor: "pointer", background: "transparent",
              display: "flex", flexDirection: "column", transition: "border-color 0.15s",
            }}>
              <div style={{ height: 72, background: b.bg }} />
              <div style={{
                padding: "8px 10px", display: "flex", alignItems: "center", justifyContent: "space-between",
                color: preferences.chatBackground === b.id ? "var(--nx-text)" : "var(--nx-text-muted)", fontSize: 12, fontWeight: 500,
                background: "#161616", borderTop: "1px solid rgba(255,255,255,0.07)",
              }}>
                {b.name}
                {preferences.chatBackground === b.id && <NxIcons.check size={12} color="var(--nx-accent)" />}
              </div>
            </button>
          ))}
        </div>
      </SectionCard>
    </>
  );
}

// ── NOTIFICATIONS ────────────────────────────────────────────────
function NotificationsPage({ user, onUserChange }: {
  user: User | null;
  onUserChange: (u: User) => void;
}) {
  const {
    notificationPreferences: preferences,
    notificationPreferencesLoading,
    notificationPreferencesError,
    refreshNotificationPreferences,
    saveNotificationPreferences,
  } = useNotifications();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const updatePreference = async (key: keyof NotificationPreferences, value: boolean) => {
    const next = { ...preferences, [key]: value };
    setMessage("");
    setSaving(true);
    try {
      await saveNotificationPreferences(next);
      if (key === "sound" && user) {
        onUserChange({ ...user, notification_sound_enabled: value });
      }
    } catch (error: unknown) {
      setMessage(getErrorMessage(error, "Не удалось сохранить настройку уведомлений."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader kicker="Уведомления" title="Что и когда сообщать" sub="Настройки синхронизируются между веб-клиентами аккаунта. Mobile push ими не изменяется." />

      {notificationPreferencesLoading && (
        <p role="status" style={{ color: "var(--nx-text-muted)", fontSize: 13 }}>Загружаем настройки уведомлений...</p>
      )}
      {notificationPreferencesError && (
        <div role="alert" style={{ color: "var(--nx-danger)", fontSize: 13, marginBottom: 16 }}>
          {notificationPreferencesError}{" "}
          <GhostBtn onClick={() => void refreshNotificationPreferences().catch(() => undefined)}>Повторить</GhostBtn>
        </div>
      )}

      <SectionCard title="Главный выключатель">
        <SettingRow icon={<NxIcons.bell size={18} />} title="Все уведомления" description="Включить уведомления веб-клиента"
          action={<Toggle value={preferences.enabled} disabled={saving || notificationPreferencesLoading || Boolean(notificationPreferencesError)} onChange={(v) => void updatePreference("enabled", v)} />} />
        <SettingRow icon={<NxIcons.bellOff size={18} />} title="Режим «Не беспокоить»" description="Заглушить уведомления веб-клиента" last
          action={<Toggle value={preferences.doNotDisturb} disabled={saving || notificationPreferencesLoading || Boolean(notificationPreferencesError)} onChange={(v) => void updatePreference("doNotDisturb", v)} />} />
      </SectionCard>

      <SectionCard title="Что уведомлять" sub="Тонкая настройка по типам событий.">
        <SettingRow icon={<NxIcons.messages size={18} />} title="Личные сообщения" description="Новые сообщения от друзей и в личных чатах"
          action={<Toggle value={preferences.messages} disabled={saving || notificationPreferencesLoading || Boolean(notificationPreferencesError)} onChange={(v) => void updatePreference("messages", v)} />} />
        <SettingRow icon={<NxIcons.users size={18} />} title="Сообщения в группах" description="Общий выключатель групп; отдельную группу можно заглушить в её меню"
          action={<Toggle value={preferences.groups} disabled={saving || notificationPreferencesLoading || Boolean(notificationPreferencesError)} onChange={(v) => void updatePreference("groups", v)} />} />
        <SettingRow icon={<NxIcons.info size={18} />} title="Упоминания @" description="Уведомлять, если вас упомянули в групповом сообщении"
          action={<Toggle value={preferences.mentions} disabled={saving || notificationPreferencesLoading || Boolean(notificationPreferencesError)} onChange={(v) => void updatePreference("mentions", v)} />} />
        <SettingRow icon={<NxIcons.phone size={18} />} title="Входящие звонки" description="Показывать уведомление о входящем звонке"
          action={<Toggle value={preferences.calls} disabled={saving || notificationPreferencesLoading || Boolean(notificationPreferencesError)} onChange={(v) => void updatePreference("calls", v)} />} />
        <SettingRow icon={<NxIcons.user size={18} />} title="Заявки в друзья" description="Когда кто-то хочет добавить вас в друзья" last
          action={<Toggle value={preferences.friendRequests} disabled={saving || notificationPreferencesLoading || Boolean(notificationPreferencesError)} onChange={(v) => void updatePreference("friendRequests", v)} />} />
      </SectionCard>

      <SectionCard title="Как показывать" sub="Звук, превью и визуальное оповещение.">
        <SettingRow icon={<NxIcons.volume size={18} />} title="Звук уведомлений" description="Воспроизводить звук при новых сообщениях"
          action={<Toggle value={preferences.sound} disabled={saving || notificationPreferencesLoading || Boolean(notificationPreferencesError)} onChange={(v) => void updatePreference("sound", v)} />} />
        <SettingRow icon={<NxIcons.eye size={18} />} title="Превью сообщений" description="Показывать текст в системных уведомлениях"
          action={<Toggle value={preferences.showPreview} disabled={saving || notificationPreferencesLoading || Boolean(notificationPreferencesError)} onChange={(v) => void updatePreference("showPreview", v)} />} last />
      </SectionCard>
      {message && <p role="alert" style={{ color: "var(--nx-danger)", fontSize: 13 }}>{message}</p>}
    </>
  );
}

// ── PRIVACY ──────────────────────────────────────────────────────
function PrivacyPage({ user, onUserChange }: { user: User | null; onUserChange: (u: User) => void }) {
  const [presenceVis, setPresenceVis] = useState(user?.presence_visibility || "friends");
  const [lastSeenVis, setLastSeenVis] = useState(user?.last_seen_visibility || "friends");
  const [mediaVis, setMediaVis] = useState(user?.profile_media_visibility || "friends");
  const [showActivity, setShowActivity] = useState(user?.show_activity ?? true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setPresenceVis(user?.presence_visibility || "friends");
    setLastSeenVis(user?.last_seen_visibility || "friends");
    setMediaVis(user?.profile_media_visibility || "friends");
    setShowActivity(user?.show_activity ?? true);
  }, [user]);

  const savePrivacy = async () => {
    if (!user) return;
    setSaving(true);
    setMessage(null);
    try {
      const { data } = await api.put("/users/me", {
        presence_visibility: presenceVis,
        last_seen_visibility: lastSeenVis,
        profile_media_visibility: mediaVis,
        show_activity: showActivity,
      });
      onUserChange(data?.data ?? data?.user ?? data);
      setMessage({ ok: true, text: "Настройки приватности сохранены." });
    } catch (error: unknown) {
      setMessage({ ok: false, text: getErrorMessage(error, "Не удалось сохранить настройки.") });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader kicker="Приватность" title="Кто видит вас и пишет первым" sub="Настройки приватности сохраняются в аккаунте и применяются к профилю и статусу."
        action={<PrimaryBtn onClick={() => void savePrivacy()} disabled={saving}>{saving ? "Сохраняем..." : "Сохранить"}</PrimaryBtn>} />

      <SectionCard title="Видимость профиля">
        <SettingRow icon={<NxIcons.eye size={18} />} title="Кто видит ваш online-статус"
          action={<SelectField value={presenceVis} onChange={setPresenceVis} options={[["public", "Все"], ["friends", "Только друзья"], ["off", "Никто"]]} />} />
        <SettingRow icon={<NxIcons.info size={18} />} title="Точное время последнего посещения" description="Можно настроить независимо от online-статуса"
          action={<SelectField value={lastSeenVis} onChange={setLastSeenVis} options={[["public", "Все"], ["friends", "Только друзья"], ["off", "Никто"]]} />} />
        <SettingRow icon={<NxIcons.image size={18} />} title="Аватар и обложка" description="Скрывает аватар в профиле, карточках и поиске; обложек профиля пока нет" last
          action={<SelectField value={mediaVis} onChange={setMediaVis} options={[["public", "Все"], ["friends", "Только друзья"], ["off", "Никто"]]} />} />
      </SectionCard>

      <SectionCard title="Кто может с вами связаться">
        <SettingRow icon={<NxIcons.messages size={18} />} title="Писать вам первым" description="Фильтр личных сообщений пока не реализован"
          action={<Badge>Скоро</Badge>} />
        <SettingRow icon={<NxIcons.phone size={18} />} title="Звонить вам" description="Фильтр входящих звонков пока не реализован"
          action={<Badge>Скоро</Badge>} />
        <SettingRow icon={<NxIcons.users size={18} />} title="Добавлять в группы" description="Ограничение приглашений пока не реализовано"
          action={<Badge>Скоро</Badge>} />
        <SettingRow icon={<NxIcons.user size={18} />} title="Находить по email" description="Поиск пользователей по email отключён в веб-настройках" last
          action={<Badge>Не применяется</Badge>} />
      </SectionCard>

      <SectionCard title="Защита">
        <SettingRow icon={<NxIcons.shield size={18} />} title="Блок-лист" description="Управление заблокированными пользователями"
          action={<Badge>Откройте профиль</Badge>} />
        <SettingRow icon={<NxIcons.lock size={18} />} title="E2E-шифрование" description="Статус шифрования зависит от типа диалога"
          action={<Badge>Не проверено</Badge>} />
        <SettingRow icon={<NxIcons.bell size={18} />} title="Показывать активность" description="Другие видят, чем вы занимаетесь"
          action={<Toggle value={showActivity} onChange={setShowActivity} />} />
        <SettingRow icon={<NxIcons.sparkles size={18} />} title="Аналитика и телеметрия" description="Сбор аналитики в веб-клиенте не включён" last
          action={<Badge>Отключена</Badge>} />
      </SectionCard>
      {message && <p role={message.ok ? "status" : "alert"} style={{ color: message.ok ? "var(--nx-success)" : "var(--nx-danger)", fontSize: 13 }}>{message.text}</p>}
    </>
  );
}

// ── DEVICES ──────────────────────────────────────────────────────
function DevicesPage() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busySession, setBusySession] = useState<string | null>(null);
  const [revokingAll, setRevokingAll] = useState(false);

  const loadSessions = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/v2/devices");
      setSessions(Array.isArray(data?.devices) ? data.devices : []);
    } catch (requestError: unknown) {
      setError(getErrorMessage(requestError, "Не удалось загрузить список устройств."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  const revoke = async (s: Session) => {
    if (!s.session_id) {
      setError("Сервер не вернул идентификатор этой сессии.");
      return;
    }
    setBusySession(s.session_id);
    setError("");
    try {
      await api.delete(`/v2/devices/${encodeURIComponent(s.session_id)}`);
      setSessions((prev) => prev.filter((session) => session.session_id !== s.session_id));
    } catch (requestError: unknown) {
      setError(getErrorMessage(requestError, "Не удалось завершить сеанс."));
    } finally {
      setBusySession(null);
    }
  };

  const revokeAll = async () => {
    setRevokingAll(true);
    setError("");
    try {
      await api.post("/v2/logout-all");
      setSessions((prev) => prev.filter((session) => session.is_current));
    } catch (requestError: unknown) {
      setError(getErrorMessage(requestError, "Не удалось завершить остальные сеансы."));
    } finally {
      setRevokingAll(false);
    }
  };

  return (
    <>
      <PageHeader kicker="Устройства" title="Активные сеансы"
        sub="Все устройства на которых вы залогинены. Завершите незнакомые."
        action={sessions.some(s => !s.is_current) ? (
          <DangerBtn onClick={() => void revokeAll()} disabled={revokingAll}>
            <NxIcons.logOut size={14} /> Завершить все
          </DangerBtn>
        ) : undefined}
      />

      <SectionCard title="Связать устройство" sub="Войдите на другом устройстве по QR-коду.">
        <DeviceQrLogin />
      </SectionCard>

      <SectionCard title={`${sessions.length} активных`} sub="Текущее устройство отмечено.">
        {loading && <div style={{ padding: 20, color: "var(--nx-text-muted)", fontSize: 14 }}>Загрузка...</div>}
        {!loading && error && (
          <div style={{ padding: 20, color: "var(--nx-danger)", fontSize: 14 }}>
            <p role="alert">{error}</p>
            <GhostBtn onClick={() => void loadSessions()}>Повторить</GhostBtn>
          </div>
        )}
        {!loading && !error && sessions.length === 0 && <div style={{ padding: 20, color: "var(--nx-text-muted)", fontSize: 14 }}>Нет данных</div>}
        {sessions.map((s, i) => {
          const label = getSessionDeviceLabel(s);
          return (
            <div key={s.session_id ?? i} style={{
              padding: "18px 20px",
              borderBottom: i < sessions.length - 1 ? "1px solid var(--nx-line)" : "none",
              display: "flex", alignItems: "center", gap: 16,
            }}>
              <span style={{
                width: 44, height: 44, borderRadius: 12, flexShrink: 0,
                background: s.is_current ? "rgba(147,86,228,0.15)" : "#202020",
                border: `1px solid ${s.is_current ? "rgba(147,86,228,0.3)" : "var(--nx-line)"}`,
                color: s.is_current ? "var(--nx-accent)" : "var(--nx-text-muted)",
                display: "flex", alignItems: "center", justifyContent: "center",
              }}>
                <NxIcons.monitor size={18} />
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 3 }}>
                  <span style={{ fontSize: 14, fontWeight: 500, color: "var(--nx-text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{label}</span>
                  {s.is_current && <Badge tone="success">Текущее</Badge>}
                </div>
                <div style={{ fontSize: 12, color: "var(--nx-text-muted)" }}>
                  {s.ip_address ? `${s.ip_address} · ` : ""}{s.last_used_at ? `Активность: ${new Date(s.last_used_at).toLocaleString()}` : "Время активности недоступно"}
                </div>
              </div>
              {!s.is_current && (
                <button
                  onClick={() => void revoke(s)}
                  disabled={busySession === s.session_id}
                  style={{ padding: "6px 14px", borderRadius: 8, background: "transparent", border: "1px solid var(--nx-line-strong)", color: "var(--nx-danger)", fontSize: 12, fontWeight: 500, cursor: "pointer", fontFamily: "var(--nx-font)", flexShrink: 0, transition: "background 0.15s" }}
                  onMouseOver={(e) => (e.currentTarget.style.background = "rgba(237,66,69,0.1)")}
                  onMouseOut={(e) => (e.currentTarget.style.background = "transparent")}
                >{busySession === s.session_id ? "Завершаем..." : "Завершить"}</button>
              )}
            </div>
          );
        })}
      </SectionCard>
    </>
  );
}

// ── LANGUAGE ─────────────────────────────────────────────────────
function LanguagePage({ locale, setLocale }: { locale: string; setLocale: (l: Locale) => void }) {
  const langs = [
    { id: "ru", flag: "🇷🇺", name: "Русский",  native: "Россия" },
    { id: "en", flag: "🇬🇧", name: "English",  native: "United Kingdom" },
  ] as const;

  return (
    <>
      <PageHeader kicker="Язык и регион" title="Локализация" sub="Язык интерфейса, формат дат, чисел и времени." />

      <SectionCard title="Язык интерфейса" sub="Изменится после перезагрузки страницы.">
        <div style={{ padding: 8 }}>
          {langs.map((l) => (
            <button key={l.id} onClick={() => setLocale(l.id)} style={{
              width: "100%", display: "flex", alignItems: "center", gap: 14, padding: "14px 16px",
              background: locale === l.id ? "#202020" : "transparent",
              border: "1px solid", borderColor: locale === l.id ? "var(--nx-line-strong)" : "transparent",
              borderRadius: 12, cursor: "pointer", textAlign: "left", fontFamily: "var(--nx-font)",
              transition: "background 0.15s",
            }}>
              <span style={{ width: 32, height: 32, borderRadius: 8, background: "#202020", border: "1px solid rgba(255,255,255,0.07)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18 }}>{l.flag}</span>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 14, fontWeight: 500, color: locale === l.id ? "var(--nx-text)" : "var(--nx-text-muted)" }}>{l.name}</div>
                <div style={{ fontSize: 12, color: "var(--nx-text-faint)", marginTop: 2 }}>{l.native}</div>
              </div>
              {locale === l.id && <NxIcons.check size={16} color="var(--nx-accent)" />}
            </button>
          ))}
        </div>
      </SectionCard>

      <SectionCard title="Регион и форматы" sub="Форматы даты и часовой пояс пока берутся из настроек браузера.">
        <SettingRow icon={<NxIcons.globe size={18} />} title="Регион, дата и время" description="Переопределение региональных форматов пока не поддерживается" last
          action={<Badge>Автоматически</Badge>} />
      </SectionCard>

      <SectionCard title="Перевод и проверка">
        <SettingRow icon={<NxIcons.sparkles size={18} />} title="Авто-перевод сообщений" description="Переводить входящие сообщения на русский"
          action={<Badge>Скоро</Badge>} />
        <SettingRow icon={<NxIcons.check size={18} />} title="Проверка орфографии" description="При наборе сообщений" last
          action={<Badge>Браузерная настройка</Badge>} />
      </SectionCard>
    </>
  );
}

// ── SHORTCUTS ────────────────────────────────────────────────────
function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd style={{
      display: "inline-flex", alignItems: "center", justifyContent: "center",
      minWidth: 26, height: 26, padding: "0 8px",
      background: "#202020", border: "1px solid rgba(255,255,255,0.1)",
      borderRadius: 6, color: "var(--nx-text)", fontSize: 12, fontWeight: 600,
      fontFamily: "var(--nx-font)", boxShadow: "inset 0 -1px 0 rgba(0,0,0,0.4)",
    }}>{children}</kbd>
  );
}

function ShortcutRow({ label, keys, last }: { label: string; keys: string[]; last?: boolean }) {
  return (
    <div style={{ padding: "13px 20px", borderBottom: last ? "none" : "1px solid var(--nx-line)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
      <div style={{ fontSize: 14, color: "var(--nx-text)" }}>{label}</div>
      <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
        {keys.map((k, i) => (
          <React.Fragment key={i}>
            <Kbd>{k}</Kbd>
            {i < keys.length - 1 && <span style={{ color: "var(--nx-text-faint)", fontSize: 11 }}>+</span>}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}

function ShortcutsPage() {
  const modifier = /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl";

  return (
    <>
      <PageHeader kicker="Горячие клавиши" title="Скорость на клавиатуре" sub="Здесь перечислены только комбинации, которые сейчас поддерживаются веб-клиентом." />

      <SectionCard title="Навигация">
        <ShortcutRow label="Глобальный поиск" keys={[modifier, "K"]} last />
      </SectionCard>
      <SectionCard title="Сообщения">
        <ShortcutRow label="Отправить сообщение" keys={["Enter"]} />
        <ShortcutRow label="Отменить редактирование" keys={["Esc"]} last />
      </SectionCard>
    </>
  );
}

// ── ABOUT ─────────────────────────────────────────────────────────
function AboutPage() {
  const [gatewayStatus, setGatewayStatus] = useState<"unknown" | "checking" | "ok" | "error">("unknown");

  const checkGateway = async () => {
    setGatewayStatus("checking");
    try {
      await api.get("/health");
      setGatewayStatus("ok");
    } catch {
      setGatewayStatus("error");
    }
  };

  return (
    <>
      <PageHeader kicker="О приложении" title="Nexory · веб-клиент" sub="Статус доступности Gateway и информация о веб-версии." />

      {/* hero card */}
      <div style={{
        background: "#161616", border: "1px solid rgba(255,255,255,0.07)",
        borderRadius: 24, padding: 36, marginBottom: 28, textAlign: "center",
      }}>
        <div style={{
          width: 80, height: 80, borderRadius: 24,
          background: "var(--nx-grad, var(--nx-accent))",
          display: "inline-flex", alignItems: "center", justifyContent: "center",
          color: "#fff", fontWeight: 700, fontSize: 36, letterSpacing: "-0.04em",
          boxShadow: "0 20px 40px -10px rgba(147,86,228,0.5), 0 1px 0 rgba(255,255,255,0.2) inset",
          marginBottom: 20,
        }}>N</div>
        <div style={{ fontSize: 26, fontWeight: 600, color: "#fff", marginBottom: 4 }}>Nexory</div>
        <div style={{ fontSize: 13, color: "var(--nx-text-muted)", fontFamily: "monospace", marginBottom: 18 }}>
          Web · обновляется при публикации
        </div>
        <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
          <Badge tone="neutral">Web</Badge>
        </div>
        <div style={{ marginTop: 20, display: "flex", gap: 10, justifyContent: "center" }}>
          <GhostBtn onClick={() => void checkGateway()}><NxIcons.refresh size={14} /> {gatewayStatus === "checking" ? "Проверяем..." : "Проверить Gateway"}</GhostBtn>
        </div>
      </div>

      <SectionCard title="Статус сервисов">
        <SettingRow icon={<NxIcons.zap size={18} />} title="Gateway API"
          description={gatewayStatus === "ok" ? "Gateway отвечает на health-check" : gatewayStatus === "error" ? "Gateway не ответил на health-check" : "Проверка ещё не выполнялась"}
          action={<Badge tone={gatewayStatus === "ok" ? "success" : gatewayStatus === "error" ? "neutral" : "info"}>{gatewayStatus === "ok" ? "Работает" : gatewayStatus === "error" ? "Недоступен" : "Не проверен"}</Badge>} last />
      </SectionCard>

      <SectionCard title="Информация" sub="Документы и дополнительные материалы будут подключены отдельно.">
        <SettingRow icon={<NxIcons.shield size={18} />} title="Политика конфиденциальности" action={<Badge>Не опубликована</Badge>} />
        <SettingRow icon={<NxIcons.file size={18} />} title="Условия использования" action={<Badge>Не опубликованы</Badge>} />
        <SettingRow icon={<NxIcons.link size={18} />} title="Открытый код и лицензии" description="Используемые OSS-библиотеки"
          action={<Badge>Список не подключён</Badge>} />
        <SettingRow icon={<NxIcons.mail size={18} />} title="Поддержка" description="help@nexory.app" last
          action={<a href="mailto:help@nexory.app" style={{ color: "var(--nx-accent)", fontSize: 13 }}>Написать</a>} />
      </SectionCard>

      <div style={{ textAlign: "center", padding: "20px 0", fontSize: 12, color: "var(--nx-text-faint)" }}>
        © 2024–2026 Nexory. Сделано с уважением к вашему времени.
      </div>
    </>
  );
}

// ── ROOT ──────────────────────────────────────────────────────────
export default function Settings() {
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();
  const { locale, setLocale } = useLocale();
  const [section, setSection] = useState<Section>("account");
  const [user, setUser] = useState<User | null>(null);
  const [userLoading, setUserLoading] = useState(true);
  const [userError, setUserError] = useState("");
  const [isNarrow, setIsNarrow] = useState(() => window.innerWidth < 900);

  const loadUser = useCallback(async () => {
    setUserLoading(true);
    setUserError("");
    try {
      const { data } = await api.get("/users/me");
      setUser(data?.user ?? data);
    } catch (error: unknown) {
      setUserError(getErrorMessage(error, "Не удалось загрузить профиль."));
    } finally {
      setUserLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUser();
  }, [loadUser]);

  useEffect(() => {
    const handleResize = () => setIsNarrow(window.innerWidth < 900);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const name = user?.display_name || user?.username || "?";

  if (userLoading) {
    return <div role="status" style={{ padding: 32, color: "var(--nx-text-muted)" }}>Загрузка настроек аккаунта...</div>;
  }
  if (userError || !user) {
    return (
      <div style={{ padding: 32, maxWidth: 560 }}>
        <p role="alert" style={{ color: "var(--nx-danger)" }}>{userError || "Профиль недоступен."}</p>
        <PrimaryBtn onClick={() => void loadUser()}>Повторить</PrimaryBtn>
      </div>
    );
  }

  return (
    <div style={{ width: "100%", height: "100%", overflow: "hidden", display: "flex", flexDirection: "column" }}>
      <div className="nx-scroll" style={{ flex: 1, overflowY: "auto", padding: isNarrow ? "20px 16px 40px" : "40px 48px 80px" }}>
        <div style={{ maxWidth: 1100, margin: "0 auto" }}>
          <div style={{ display: "grid", gridTemplateColumns: isNarrow ? "minmax(0, 1fr)" : "240px minmax(0, 1fr)", gap: isNarrow ? 20 : 32, alignItems: "flex-start" }}>

            {/* LEFT NAV */}
            <div style={{ position: isNarrow ? "static" : "sticky", top: 0 }}>
              <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--nx-text-faint)", padding: "0 12px 10px" }}>
                НАСТРОЙКИ
              </div>
              <div className="nx-glass" style={{ borderRadius: "var(--nx-r-md)", padding: 8 }}>
                {SECTIONS.map((s) => (
                  <NavItem key={s.id} active={section === s.id} icon={s.icon} label={s.label} onClick={() => setSection(s.id)} />
                ))}
              </div>

              {/* user card */}
              <div className="nx-glass" style={{ marginTop: 16, borderRadius: "var(--nx-r-md)", padding: "14px 16px", display: "flex", alignItems: "center", gap: 12 }}>
                {user?.avatar ? (
                  <img src={user.avatar} alt="" style={{ width: 36, height: 36, borderRadius: 10, objectFit: "cover", flexShrink: 0 }} />
                ) : (
                  <div style={{ width: 36, height: 36, borderRadius: 10, background: avatarGradient(name), display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 700, color: "#fff", flexShrink: 0 }}>
                    {name.charAt(0).toUpperCase()}
                  </div>
                )}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: "var(--nx-text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name}</div>
                  <div style={{ fontSize: 11, color: "var(--nx-text-muted)" }}>@{user?.username}</div>
                </div>
              </div>

              {/* logout */}
              <div style={{ marginTop: 8 }}>
                <button
                  onClick={() => { void logout(); navigate("/"); }}
                  style={{
                    width: "100%", display: "flex", alignItems: "center", gap: 10,
                    padding: "10px 12px", background: "transparent", border: 0,
                    color: "var(--nx-danger)", cursor: "pointer", fontFamily: "var(--nx-font)",
                    fontSize: 14, fontWeight: 500, borderRadius: 10, textAlign: "left",
                  }}
                  onMouseOver={(e) => (e.currentTarget.style.background = "rgba(237,66,69,0.08)")}
                  onMouseOut={(e) => (e.currentTarget.style.background = "transparent")}
                >
                  <NxIcons.logOut size={16} /> Выйти из аккаунта
                </button>
              </div>
            </div>

            {/* RIGHT CONTENT */}
            <div key={section} style={{ animation: "nx-fade-in 0.24s both" }}>
              {section === "account"       && <AccountPage user={user} onUserChange={setUser} onAccountDeleted={() => navigate("/")} />}
              {section === "appearance"    && <AppearancePage theme={theme} setTheme={setTheme} />}
              {section === "notifications" && <NotificationsPage user={user} onUserChange={setUser} />}
              {section === "privacy"       && <PrivacyPage user={user} onUserChange={setUser} />}
              {section === "devices"       && <DevicesPage />}
              {section === "language"      && <LanguagePage locale={locale} setLocale={setLocale} />}
              {section === "shortcuts"     && <ShortcutsPage />}
              {section === "about"         && <AboutPage />}
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}
