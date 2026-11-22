import { useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import { qrLoginApi, type SourceQRChallengeResponse } from "../../api/qrLogin";

// Перенесено из Profile: вход по QR с телефона (source-flow).
// Показываем QR на этом (авторизованном) устройстве → телефон со страницы входа
// сканит его (consumeSourceChallenge) → здесь подтверждаем кодом.

function getQrErrorMessage(error: unknown): string | undefined {
  return (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
}

function statusLabel(status?: string): string {
  switch (status) {
    case "awaiting_target_scan":
      return "Ожидает сканирования";
    case "awaiting_source_confirmation":
      return "Ожидает подтверждения кода";
    case "approved":
      return "Подтверждено";
    case "rejected":
      return "Отклонено";
    case "expired":
      return "Истёк";
    default:
      return status || "Готов";
  }
}

export default function DeviceQrLogin() {
  const [challenge, setChallenge] = useState<SourceQRChallengeResponse | null>(null);
  const [dataUrl, setDataUrl] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [options, setOptions] = useState<string[]>([]);
  const [targetDevice, setTargetDevice] = useState("");
  const [approvingCode, setApprovingCode] = useState<string | null>(null);

  const start = useCallback(async () => {
    setLoading(true);
    setError("");
    setOptions([]);
    setTargetDevice("");
    try {
      const { data } = await qrLoginApi.createSourceChallenge();
      setChallenge(data);
      const url = await QRCode.toDataURL(data.qr_payload, {
        width: 320,
        margin: 2,
        errorCorrectionLevel: "H",
        color: { dark: "#ffffff", light: "#000000" },
      });
      setDataUrl(url);
    } catch (e) {
      setError(getQrErrorMessage(e) || "Не удалось создать QR для входа");
    } finally {
      setLoading(false);
    }
  }, []);

  const reset = useCallback(() => {
    setChallenge(null);
    setDataUrl("");
    setOptions([]);
    setTargetDevice("");
    setError("");
  }, []);

  const approve = async (code: string) => {
    if (!challenge || !code) return;
    setApprovingCode(code);
    setError("");
    try {
      await qrLoginApi.approveChallenge(challenge.challenge_id, challenge.challenge_token, code);
      setOptions([]);
    } catch (e) {
      setError(getQrErrorMessage(e) || "Не удалось подтвердить вход");
    } finally {
      setApprovingCode(null);
    }
  };

  // Опрос статуса
  useEffect(() => {
    const id = challenge?.challenge_id;
    if (!id) return;
    let active = true;
    let timer: number | null = null;
    const stop = () => {
      if (timer !== null) {
        window.clearInterval(timer);
        timer = null;
      }
    };
    const poll = async () => {
      try {
        const { data } = await qrLoginApi.pollSourceChallenge(id);
        if (!active) return;
        setChallenge((prev) =>
          !prev || prev.challenge_id !== id || prev.status === data.status ? prev : { ...prev, status: data.status }
        );
        if (data.target_device_name) setTargetDevice(data.target_device_name);
        if (data.status === "awaiting_source_confirmation") {
          setOptions(Array.isArray(data.options) ? data.options : []);
          return;
        }
        if (data.status === "approved") {
          setOptions([]);
          setError("");
          stop();
          return;
        }
        if (data.status === "expired" || data.status === "rejected") {
          setOptions([]);
          if (data.status === "expired") {
            setError("QR-код устарел. Обновляю...");
            stop();
            void start();
          } else {
            setError("Вход был отклонён.");
            stop();
          }
        }
      } catch (e) {
        if (!active) return;
        const msg = getQrErrorMessage(e);
        if (msg) setError(msg);
      }
    };
    void poll();
    timer = window.setInterval(poll, Math.max(1000, challenge?.poll_interval_ms || 2000));
    return () => {
      active = false;
      stop();
    };
  }, [challenge?.challenge_id, challenge?.poll_interval_ms, start]);

  // Авто-обновление перед истечением
  useEffect(() => {
    if (!challenge) return;
    const expiresAtMs = new Date(challenge.expires_at).getTime();
    if (!Number.isFinite(expiresAtMs)) return;
    const ms = Math.max(0, expiresAtMs - Date.now() - 1200);
    const t = window.setTimeout(() => {
      void start();
    }, ms);
    return () => window.clearTimeout(t);
  }, [challenge, challenge?.challenge_id, challenge?.expires_at, start]);

  return (
    <div style={{ padding: "18px 20px" }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16 }}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 600, color: "var(--nx-text)" }}>Вход по QR на другом устройстве</div>
          <div style={{ fontSize: 12, color: "var(--nx-text-muted)", marginTop: 4, maxWidth: 520 }}>
            Покажите QR, отсканируйте его с телефона на экране входа, затем подтвердите вход выбором правильного кода.
          </div>
        </div>
        <button
          onClick={start}
          disabled={loading}
          style={{
            padding: "8px 14px",
            borderRadius: 10,
            background: "rgba(147,86,228,0.15)",
            border: "1px solid rgba(147,86,228,0.3)",
            color: "var(--nx-accent)",
            fontSize: 13,
            fontWeight: 600,
            cursor: "pointer",
            fontFamily: "var(--nx-font)",
            flexShrink: 0,
            opacity: loading ? 0.5 : 1,
          }}
        >
          {loading ? "Подготовка..." : challenge ? "Обновить QR" : "Показать QR"}
        </button>
      </div>

      {error && <div style={{ fontSize: 12, color: "var(--nx-danger)", marginTop: 10 }}>{error}</div>}

      {challenge && (
        <div style={{ marginTop: 16, maxWidth: 280 }}>
          <div style={{ borderRadius: 14, border: "1px solid var(--nx-line)", background: "rgba(0,0,0,0.35)", padding: 14 }}>
            {dataUrl ? (
              <img
                src={dataUrl}
                alt="Вход по QR"
                style={{ width: 220, height: 220, borderRadius: 10, background: "#000", display: "block", margin: "0 auto" }}
              />
            ) : (
              <div style={{ height: 220, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--nx-text-muted)", fontSize: 14 }}>
                Генерация QR...
              </div>
            )}
            <div style={{ marginTop: 12, textAlign: "center" }}>
              <div style={{ fontSize: 12, color: "var(--nx-text-muted)" }}>
                Статус: <span style={{ color: "var(--nx-text)" }}>{statusLabel(challenge.status)}</span>
              </div>
              {targetDevice && (
                <div style={{ fontSize: 12, color: "var(--nx-text-muted)", marginTop: 4 }}>
                  Устройство: <span style={{ color: "var(--nx-text)" }}>{targetDevice}</span>
                </div>
              )}
            </div>
            <button
              onClick={reset}
              style={{
                width: "100%",
                marginTop: 12,
                padding: "8px 0",
                borderRadius: 10,
                background: "rgba(255,255,255,0.05)",
                border: "1px solid var(--nx-line)",
                color: "var(--nx-text)",
                fontSize: 13,
                cursor: "pointer",
                fontFamily: "var(--nx-font)",
              }}
            >
              Закрыть QR
            </button>
          </div>

          {options.length > 0 && (
            <div style={{ marginTop: 16 }}>
              <div style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: 0.5, color: "var(--nx-text-muted)", marginBottom: 8 }}>
                Выберите код, показанный на устройстве входа
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
                {options.map((code) => (
                  <button
                    key={code}
                    onClick={() => approve(code)}
                    disabled={Boolean(approvingCode)}
                    style={{
                      borderRadius: 10,
                      border: "1px solid var(--nx-line-strong)",
                      background: "rgba(255,255,255,0.03)",
                      padding: "10px 0",
                      color: "var(--nx-text)",
                      fontWeight: 600,
                      cursor: "pointer",
                      fontFamily: "var(--nx-font)",
                      opacity: approvingCode ? 0.5 : 1,
                    }}
                  >
                    {approvingCode === code ? "..." : code}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
