import React, { useCallback, useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import api, { setAuthToken } from "../../api/axios";
import type { User } from "../../types/types";
import { qrLoginApi, type TargetQRChallengeResponse, type QRLoginStatus } from "../../api/qrLogin";

type Props = {
  mode: "login" | "register";
  onSuccess: (user: User) => void;
  onSwitchToLogin?: () => void;
};

export default function AuthQrPanel({ mode, onSuccess, onSwitchToLogin }: Props) {
  const [qrLoading, setQrLoading] = useState(false);
  const [qrError, setQrError] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [qrChallenge, setQrChallenge] = useState<TargetQRChallengeResponse | null>(null);
  const [challengeStatus, setChallengeStatus] = useState<QRLoginStatus | null>(null);

  const panelCopy = useMemo(() => {
    if (mode === "register") {
      return {
        title: "QR-вход",
        subtitle: "Войдите, если уже зарегистрированы.",
        helper: "Откройте приложение на телефоне и отсканируйте код.",
      };
    }
    return {
      title: "Войти через QR",
      subtitle: "Быстрый вход без пароля.",
      helper: "Откройте приложение на телефоне и отсканируйте код.",
    };
  }, [mode]);

  function getErrorMessage(error: unknown): string | undefined {
    const maybe = error as { response?: { data?: { message?: string } } };
    return maybe.response?.data?.message;
  }

  const startQRLogin = useCallback(async () => {
    setQrLoading(true);
    setQrError("");
    try {
      const { data } = await qrLoginApi.createTargetChallenge("web");
      setQrChallenge(data);
      setChallengeStatus(data.status ?? null);
      const dataUrl = await QRCode.toDataURL(data.qr_payload, {
        width: 220,
        margin: 1,
        errorCorrectionLevel: "H",
        color: { dark: "#0b0b0c", light: "#ffffff" },
      });
      setQrDataUrl(dataUrl);
    } catch (error: unknown) {
      setQrError(getErrorMessage(error) || "Не удалось создать QR для входа");
    } finally {
      setQrLoading(false);
    }
  }, []);

  useEffect(() => {
    void startQRLogin();
  }, [startQRLogin]);

  useEffect(() => {
    if (!qrChallenge) return;
    let active = true;

    const poll = async () => {
      try {
        const { data } = await qrLoginApi.pollTargetChallenge(qrChallenge.challenge_id, qrChallenge.challenge_token);
        if (!active) return;

        if (data.status) {
          setChallengeStatus(data.status);
        }

        if (data.status === "approved" && (data.token || data.access_token)) {
          const token = data.token || data.access_token || "";
          if (token) {
            setAuthToken(token);
            try {
              const { data: meResp } = await api.get("/users/me");
              const me = meResp?.user ?? meResp;
              onSuccess(me as User);
            } catch {
              if (data.user) {
                onSuccess(data.user as User);
              }
            }
            return;
          }
        }

        if (data.status === "expired" || data.status === "rejected") {
          if (data.status === "expired") {
            setQrError("QR-вход истек. Обновляю...");
            void startQRLogin();
          } else {
            setQrError("QR-вход отклонен.");
          }
        }
      } catch (error: unknown) {
        const msg = getErrorMessage(error);
        if (msg) setQrError(msg);
      }
    };

    poll();
    const timer = window.setInterval(poll, Math.max(1000, qrChallenge.poll_interval_ms || 2000));

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [qrChallenge, onSuccess, startQRLogin]);

  useEffect(() => {
    if (!qrChallenge) return;
    const expiresAtMs = new Date(qrChallenge.expires_at).getTime();
    if (!Number.isFinite(expiresAtMs)) return;

    const refreshAfterMs = Math.max(0, expiresAtMs - Date.now() - 1200);
    const timer = window.setTimeout(() => {
      void startQRLogin();
    }, refreshAfterMs);

    return () => window.clearTimeout(timer);
  }, [qrChallenge, startQRLogin]);

  return (
    <div className="relative z-10 flex h-full flex-col justify-between gap-6 text-center text-white">
      <div className="space-y-2">
        <div className="flex justify-center">
          <span className="rounded-full border border-purple-400/30 bg-purple-500/10 px-4 py-1 text-[10px] uppercase tracking-[0.4em] text-purple-200/80">
            {panelCopy.title}
          </span>
        </div>
        <h4 className="text-2xl font-semibold">{panelCopy.subtitle}</h4>
        <p className="text-sm text-white/50">{panelCopy.helper}</p>
      </div>

      <div className="mx-auto w-[270px] rounded-3xl border border-white/12 bg-gradient-to-b from-white/5 to-white/0 p-5 shadow-[0_25px_80px_-45px_rgba(0,0,0,0.8)] backdrop-blur">
        {qrDataUrl ? (
          <div className="rounded-2xl bg-white p-3 shadow-[0_20px_60px_-40px_rgba(0,0,0,0.45)]">
            <img
              src={qrDataUrl}
              alt="Вход по QR"
              className="mx-auto h-[210px] w-[210px] rounded-xl"
            />
          </div>
        ) : (
          <div className="flex h-[230px] items-center justify-center rounded-2xl bg-white/10 text-xs text-white/60">
            Генерация QR...
          </div>
        )}
      </div>

      {challengeStatus === "awaiting_source_confirmation" && qrChallenge?.verification_code && (
        <div className="space-y-2">
          <p className="text-[10px] uppercase tracking-[0.4em] text-white/35">Код подтверждения</p>
          <div className="inline-flex items-center justify-center rounded-full border border-white/10 bg-black/30 px-5 py-2">
            <span className="text-lg font-semibold tracking-[0.4em] text-white font-mono">
              {qrChallenge.verification_code}
            </span>
          </div>
        </div>
      )}

      {qrError && <p className="text-sm text-red-300">{qrError}</p>}

      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={startQRLogin}
          disabled={qrLoading}
          className="w-full rounded-xl border border-white/15 bg-white/5 py-2.5 text-sm text-white/80 transition hover:border-purple-400/50 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {qrLoading ? "Обновление..." : "Обновить QR"}
        </button>

        {mode === "register" && onSwitchToLogin && (
          <button
            type="button"
            onClick={onSwitchToLogin}
            className="w-full rounded-xl border border-purple-400/40 bg-purple-500/10 py-2.5 text-sm text-purple-200 transition hover:border-purple-400 hover:bg-purple-500/20"
          >
            Войти в аккаунт
          </button>
        )}
      </div>

      {mode === "register" ? (
        <p className="text-xs text-white/40">
          Уже зарегистрированы? Используйте QR для мгновенного входа.
        </p>
      ) : (
        <p className="text-xs text-white/40">
          Нет доступа к телефону? Войдите через пароль слева.
        </p>
      )}
    </div>
  );
}
