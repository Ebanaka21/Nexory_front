// src/components/modal/Auth.Modal.tsx
import React, { useState } from "react";
import Login from "../auth/Login";
import Register from "../auth/Register";
import AuthQrPanel from "../auth/AuthQrPanel";
import type { User } from "../../types/types";

type Props = {
  onClose: () => void;
  onSuccess: (user: User) => void;
  initialMode?: "login" | "register";
};

export default function AuthModal({ onClose, onSuccess, initialMode = "login" }: Props) {
  const [mode, setMode] = useState<"login" | "register">(initialMode);

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center px-4 py-6">
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" />

      <div className="relative w-full max-w-5xl animate-scale-in">
        <div className="absolute inset-0 rounded-[28px] bg-gradient-to-br from-white/15 via-purple-500/15 to-transparent" />
        <div className="relative overflow-hidden rounded-[27px] bg-gradient-to-b from-[#0d0d11] via-[#0b0b0c] to-[#08080b] shadow-[0_40px_120px_-60px_rgba(115,90,255,0.6)]">
          <button
            onClick={onClose}
            className="absolute right-5 top-5 z-20 rounded-full border border-white/10 bg-[#151518] p-2 text-zinc-300 transition hover:border-purple-400/50 hover:text-white"
            aria-label="Закрыть"
          >
            <i className="bx bx-x text-2xl" />
          </button>

          <div className="grid gap-0 md:grid-cols-[1.05fr_0.95fr]">
            <div className="relative px-7 pb-10 pt-8 md:px-12 md:pb-12 md:pt-10">
              <div className="absolute -left-24 -top-24 h-48 w-48 rounded-full bg-purple-500/10 blur-[120px]" />
              <div className="relative">
                {mode === "login" ? (
                  <Login onSuccess={onSuccess} />
                ) : (
                  <Register onSuccess={onSuccess} />
                )}

                <div className="mt-8 flex flex-wrap items-center justify-center gap-3 text-sm text-zinc-400">
                  {mode === "login" ? (
                    <>
                      <span>Нет аккаунта?</span>
                      <button
                        className="rounded-full border border-purple-400/40 bg-purple-500/10 px-4 py-1 text-xs text-purple-200 transition hover:border-purple-400 hover:bg-purple-500/20"
                        onClick={() => setMode("register")}
                      >
                        Зарегистрироваться
                      </button>
                    </>
                  ) : (
                    <>
                      <span>Уже есть аккаунт?</span>
                      <button
                        className="rounded-full border border-white/15 bg-white/5 px-4 py-1 text-xs text-white/80 transition hover:border-purple-400/40 hover:bg-white/10"
                        onClick={() => setMode("login")}
                      >
                        Войти
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="relative border-t border-white/10 p-7 md:border-l md:border-t-0 md:p-12">
              <div className="absolute inset-0 info-panel-animated-gradient opacity-80" />
              <AuthQrPanel
                mode={mode}
                onSuccess={onSuccess}
                onSwitchToLogin={() => setMode("login")}
              />
            </div>
          </div>

          <div className="pointer-events-none absolute inset-y-10 left-1/2 hidden w-px -translate-x-1/2 bg-gradient-to-b from-transparent via-white/10 to-transparent md:block" />
        </div>
      </div>
    </div>
  );
}
