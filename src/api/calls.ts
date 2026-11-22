import { voiceApi } from './voiceAxios';

export async function initiateCall(conversationId: number, calleeId: number, sdpOffer: string) {
  const resp = await voiceApi.post('/api/calls/initiate', {
    conversation_id: conversationId,
    callee_id: calleeId,
    sdp_offer: sdpOffer,
  });
  return resp.data as { success: boolean; call_id: number };
}

export async function answerCall(callId: number, sdpAnswer: string) {
  const resp = await voiceApi.post(`/api/calls/${callId}/answer`, { sdp_answer: sdpAnswer });
  return resp.data;
}

export async function declineCall(callId: number) {
  const resp = await voiceApi.post(`/api/calls/${callId}/decline`, {});
  return resp.data;
}

export async function endCall(callId: number) {
  const resp = await voiceApi.post(`/api/calls/${callId}/end`, {});
  return resp.data;
}

export interface CallConfig {
  bitrate_kbps: number;
  enable_fec: boolean;
  enable_dtx: boolean;
  ptime_ms: number;
  ice_servers: RTCIceServer[];
}

let cachedConfig: CallConfig | null = null;

export async function getCallConfig(): Promise<CallConfig> {
  if (cachedConfig) return cachedConfig;
  const resp = await voiceApi.get('/api/calls/config');
  cachedConfig = resp.data as CallConfig;
  return cachedConfig;
}

export async function sendIceCandidate(
  callId: number,
  candidate: RTCIceCandidate | RTCIceCandidateInit,
) {
  const c =
    typeof (candidate as RTCIceCandidate).toJSON === 'function'
      ? (candidate as RTCIceCandidate).toJSON()
      : candidate;
  const resp = await voiceApi.post(`/api/calls/${callId}/ice`, { candidate: c });
  return resp.data;
}
