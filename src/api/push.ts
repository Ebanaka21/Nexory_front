import api from "./axios";

export interface PushSubscriptionPayload {
  endpoint: string;
  expirationTime: number | null;
  keys: {
    p256dh: string;
    auth: string;
  };
}

interface PushPublicKeyResponse {
  success: boolean;
  public_key?: string;
  message?: string;
}

interface PushGenericResponse {
  success: boolean;
  message?: string;
}

export async function getPushPublicKey(): Promise<string> {
  const { data } = await api.get<PushPublicKeyResponse>("/push/public-key");
  if (data.success && data.public_key) {
    return data.public_key;
  }

  throw new Error(data.message || "Push public key is unavailable");
}

export async function subscribePush(payload: PushSubscriptionPayload): Promise<void> {
  const { data } = await api.post<PushGenericResponse>("/push/subscribe", payload);
  if (!data.success) {
    throw new Error(data.message || "Failed to save push subscription");
  }
}

export async function unsubscribePush(endpoint: string): Promise<void> {
  const { data } = await api.delete<PushGenericResponse>("/push/subscribe", {
    data: { endpoint },
  });
  if (!data.success) {
    throw new Error(data.message || "Failed to remove push subscription");
  }
}
