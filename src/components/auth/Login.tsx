// src/components/auth/Login.tsx
import React, { useEffect, useState } from "react";
import { authApi, setAuthToken } from "../../api/axios";
import type { User } from "../../types/types";

interface Props {
  onSuccess: (user: User) => void;
  hidden?: boolean;
}

export default function Login({ onSuccess, hidden }: Props) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessages, setErrorMessages] = useState<string[]>([]);
  const [showErrorModal, setShowErrorModal] = useState(false);

  useEffect(() => {
    if (showErrorModal) {
      const timer = setTimeout(() => setShowErrorModal(false), 5000);
      return () => clearTimeout(timer);
    }
  }, [showErrorModal]);

  if (hidden) return null;

  function parseLoginError(err: unknown) {
    console.error("Login error raw:", err);

    let messages: string[] = [];

    if (!err) {
      messages = ["Неизвестная ошибка"];
    } else if (typeof err === "object" && err !== null && "response" in err) {
      const resp = (err as { response?: { data?: unknown; status?: number; statusText?: string } }).response;
      if (!resp) {
        messages = [(err as { message?: string }).message || "Ошибка соединения"];
      } else {
        const data = resp.data;
        if (data) {
          if (typeof data === "object" && data !== null && "message" in data) {
            messages.push((data as { message: string }).message);
          }
          if (typeof data === "object" && data !== null && "errors" in data) {
            const errors = (data as { errors: Record<string, string[]> }).errors;
            messages.push(...Object.values(errors).flat());
          }
          if (typeof data === "string") {
            messages.push(data.replace(/(<([^>]+)>)/gi, "").trim());
          }
        } else {
          messages.push(resp.statusText || `Ошибка ${resp.status}`);
        }
      }
    } else {
      messages = ["Неизвестная ошибка"];
    }

    setErrorMessages(messages);
    setShowErrorModal(true);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessages([]);
    setShowErrorModal(false);
    setLoading(true);

    try {
      const res = await authApi.post("/v2/login", {
        email: email,
        password: password,
      });

      const { user } = res.data ?? {};
      const token = res.data?.token || res.data?.access_token;
      if (!user || !token) {
        parseLoginError({ response: { data: res.data, status: res.status, statusText: res.statusText } });
        return;
      }

      setAuthToken(token);
      onSuccess(user);
    } catch (err: unknown) {
      parseLoginError(err);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative">
      {showErrorModal && (
        <div className="fixed left-1/2 top-6 z-70 w-full max-w-sm -translate-x-1/2 rounded-xl border border-red-500/40 bg-red-600/90 p-4 text-white shadow-lg animate-slide-down">
          <h4 className="mb-2 text-sm font-semibold">Ошибка входа</h4>
          <ul className="list-disc space-y-1 pl-5 text-xs">
            {errorMessages.map((msg, idx) => (
              <li key={idx}>{msg}</li>
            ))}
          </ul>
          <button
            onClick={() => setShowErrorModal(false)}
            className="mt-3 text-xs text-red-100 underline hover:text-white"
          >
            Закрыть
          </button>
        </div>
      )}

      <form onSubmit={submit} className="space-y-6">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-purple-400/30 bg-purple-500/10">
              <i className="bx bx-log-in text-xl text-purple-300" />
            </div>
            <div>
              <h3 className="text-3xl font-semibold text-white">Вход</h3>
              <p className="text-sm text-white/40">Введите данные и продолжайте общение без задержек.</p>
            </div>
          </div>
        </div>

        <div className="space-y-3 pt-12">
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            type="email"
            className="w-full rounded-2xl border border-white/10 bg-[#0f0f12] px-4 py-3.5 text-white placeholder-white/30 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.02)] outline-none transition hover:border-white/20 focus:border-purple-400/60 focus:ring-2 focus:ring-purple-500/30"
            required
          />

          <input
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Пароль"
            type="password"
            className="w-full rounded-2xl border border-white/10 bg-[#0f0f12] px-4 py-3.5 text-white placeholder-white/30 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.02)] outline-none transition hover:border-white/20 focus:border-purple-400/60 focus:ring-2 focus:ring-purple-500/30"
            required
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-2xl bg-gradient-to-r from-purple-500 to-indigo-500 py-3 text-sm font-semibold text-white shadow-[0_20px_60px_-35px_rgba(120,90,255,0.9)] transition hover:from-purple-400 hover:to-indigo-400 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {loading ? "Вход..." : "Войти"}
        </button>

        <div className="grid grid-cols-1 gap-3 pt-6 text-xs text-white/55 sm:grid-cols-3">
          <div className="group rounded-2xl border border-white/10 bg-gradient-to-br from-white/8 via-white/5 to-transparent px-4 py-3 text-left shadow-[0_18px_40px_-30px_rgba(0,0,0,0.8)] transition hover:border-purple-400/40 hover:bg-white/10">
            <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-xl border border-purple-400/30 bg-purple-500/10 text-purple-200">
              <i className="bx bx-bolt-circle text-base" />
            </div>
            <p className="text-white/80">Мгновенно</p>
            <p className="text-white/40">Вход за секунды</p>
          </div>
          <div className="group rounded-2xl border border-white/10 bg-gradient-to-br from-white/8 via-white/5 to-transparent px-4 py-3 text-left shadow-[0_18px_40px_-30px_rgba(0,0,0,0.8)] transition hover:border-purple-400/40 hover:bg-white/10">
            <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-xl border border-purple-400/30 bg-purple-500/10 text-purple-200">
              <i className="bx bx-lock-alt text-base" />
            </div>
            <p className="text-white/80">Безопасно</p>
            <p className="text-white/40">Шифрование сессий</p>
          </div>
          <div className="group rounded-2xl border border-white/10 bg-gradient-to-br from-white/8 via-white/5 to-transparent px-4 py-3 text-left shadow-[0_18px_40px_-30px_rgba(0,0,0,0.8)] transition hover:border-purple-400/40 hover:bg-white/10">
            <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-xl border border-purple-400/30 bg-purple-500/10 text-purple-200">
              <i className="bx bx-devices text-base" />
            </div>
            <p className="text-white/80">Синхронно</p>
            <p className="text-white/40">Все устройства</p>
          </div>
        </div>
      </form>
    </div>
  );
}
