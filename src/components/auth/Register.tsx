import React, { useEffect, useState } from "react";
import api, { setAuthToken } from "../../api/axios";
import type { User } from "../../types/types";

interface Props {
  onSuccess: (user: User) => void;
  hidden?: boolean;
}

export default function Register({ onSuccess, hidden }: Props) {
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [agreePrivacy, setAgreePrivacy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [generalError, setGeneralError] = useState("");

  useEffect(() => {
    if (generalError) {
      const timer = setTimeout(() => setGeneralError(""), 4000);
      return () => clearTimeout(timer);
    }
  }, [generalError]);

  if (hidden) return null;

  function parseAndSetErrors(err: unknown) {
    setGeneralError("");
    const resp = (err as { response?: { data?: unknown; status?: number; statusText?: string } })?.response;

    if (!resp) {
      setGeneralError((err as { message?: string })?.message || "Ошибка соединения с сервером");
      return;
    }

    const data = resp.data;

    if (data && typeof data === "object" && "errors" in data) {
      const errors = (data as { errors: Record<string, string[]> }).errors;
      const errorsText = Object.values(errors).flat().join(" ").toLowerCase();

      if (errorsText.includes("username") || errorsText.includes("email")) {
        setGeneralError("Никнейм или Email уже зарегистрированы");
      } else {
        setGeneralError(errorsText);
      }

      return;
    }

    if (data && typeof data === "object" && "message" in data) {
      setGeneralError((data as { message: string }).message);
      return;
    }

    setGeneralError(resp.statusText || `Ошибка ${resp.status}`);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setGeneralError("");

    if (!username.trim() || !email.trim() || !password.trim()) {
      setGeneralError("Все поля обязательны для заполнения");
      return;
    }
    if (username.length > 12) {
      setGeneralError("Никнейм не может быть длиннее 12 символов");
      return;
    }
    if (displayName.length > 12) {
      setGeneralError("Отображаемое имя не может быть длиннее 12 символов");
      return;
    }
    if (!displayName.trim()) {
      setDisplayName(username);
    }
    if (!agreePrivacy) {
      setGeneralError("Вы должны согласиться с политикой конфиденциальности");
      return;
    }

    setLoading(true);
    try {
      const res = await api.post("/register", {
        username: username,
        display_name: displayName || username,
        email: email,
        password: password,
      });
      const { user, token } = res.data ?? {};

      if (!user || !token) {
        parseAndSetErrors({ response: { data: res.data, status: res.status, statusText: res.statusText } });
        return;
      }

      localStorage.removeItem("token");
      localStorage.setItem("token", token);

      setAuthToken(token);
      onSuccess(user);
    } catch (err: unknown) {
      parseAndSetErrors(err);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative">
      {generalError && (
        <div className="fixed left-1/2 top-4 z-70 w-full max-w-sm -translate-x-1/2 rounded-xl border border-red-500/40 bg-red-600/90 px-5 py-3 text-sm text-white shadow-lg animate-slide-down">
          {generalError}
        </div>
      )}

      <form onSubmit={submit} className="space-y-6">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-purple-400/30 bg-purple-500/10">
              <i className="bx bx-user-plus text-xl text-purple-300" />
            </div>
            <div>
              <h3 className="text-3xl font-semibold text-white">Регистрация</h3>
              <p className="text-sm text-white/40">Создайте аккаунт и подключайтесь к общению.</p>
            </div>
          </div>
        </div>

        <div className="space-y-3 pt-16">
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Никнейм"
            className="w-full rounded-2xl border border-white/10 bg-[#0f0f12] px-4 py-3.5 text-white placeholder-white/30 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.02)] outline-none transition hover:border-white/20 focus:border-purple-400/60 focus:ring-2 focus:ring-purple-500/30"
            maxLength={12}
          />

          <input
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Отображаемое имя (опционально)"
            className="w-full rounded-2xl border border-white/10 bg-[#0f0f12] px-4 py-3.5 text-white placeholder-white/30 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.02)] outline-none transition hover:border-white/20 focus:border-purple-400/60 focus:ring-2 focus:ring-purple-500/30"
            maxLength={12}
          />

          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            type="email"
            className="w-full rounded-2xl border border-white/10 bg-[#0f0f12] px-4 py-3.5 text-white placeholder-white/30 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.02)] outline-none transition hover:border-white/20 focus:border-purple-400/60 focus:ring-2 focus:ring-purple-500/30"
          />

          <input
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Пароль"
            type="password"
            className="w-full rounded-2xl border border-white/10 bg-[#0f0f12] px-4 py-3.5 text-white placeholder-white/30 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.02)] outline-none transition hover:border-white/20 focus:border-purple-400/60 focus:ring-2 focus:ring-purple-500/30"
          />
        </div>

        <label className="flex items-start gap-3 text-xs text-white/60">
          <input
            type="checkbox"
            checked={agreePrivacy}
            onChange={(e) => setAgreePrivacy(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-white/20 bg-[#0f0f12]"
          />
          <span>
            Я согласен с{" "}
            <a href="/privacy" className="text-purple-300 underline">
              политикой конфиденциальности
            </a>
          </span>
        </label>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-2xl bg-gradient-to-r from-purple-500 to-indigo-500 py-3 text-sm font-semibold text-white shadow-[0_20px_60px_-35px_rgba(120,90,255,0.9)] transition hover:from-purple-400 hover:to-indigo-400 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {loading ? "Регистрация..." : "Зарегистрироваться"}
        </button>
      </form>
    </div>
  );
}
