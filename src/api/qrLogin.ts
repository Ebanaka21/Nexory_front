import { authApi as api } from './axios';

export type QRLoginStatus =
  | 'awaiting_source_scan'
  | 'awaiting_target_scan'
  | 'awaiting_source_confirmation'
  | 'approved'
  | 'rejected'
  | 'expired';

export interface TargetQRChallengeResponse {
  flow: 'target_show';
  challenge_id: string;
  challenge_token: string;
  qr_payload: string;
  verification_code: string;
  status: QRLoginStatus;
  expires_at: string;
  poll_interval_ms?: number;
  target_device_name?: string;
}

export interface SourceQRChallengeResponse {
  flow: 'source_show';
  challenge_id: string;
  challenge_token: string;
  qr_payload: string;
  status: QRLoginStatus;
  expires_at: string;
  poll_interval_ms?: number;
}

export interface SourceChallengeStatusResponse {
  challenge_id: string;
  flow: 'source_show';
  status: QRLoginStatus;
  expires_at: string;
  target_device_name?: string;
  options?: string[];
}

export interface TargetChallengeStatusResponse {
  status: QRLoginStatus;
  challenge_id: string;
  flow?: string;
  expires_at?: string;
  verification_code?: string;
  target_device_name?: string;
  token?: string;
  access_token?: string;
  refresh_token?: string;
  user?: unknown;
}

export const qrLoginApi = {
  createTargetChallenge: (targetPlatform: 'web' | 'mobile' | 'unknown' = 'web') =>
    api.post<TargetQRChallengeResponse>('/v2/qr-login/challenges/target', {
      target_platform: targetPlatform,
    }),

  pollTargetChallenge: (challengeId: string, challengeToken: string) =>
    api.get<TargetChallengeStatusResponse>(`/v2/qr-login/challenges/${challengeId}/status`, {
      params: { token: challengeToken },
    }),

  createSourceChallenge: () =>
    api.post<SourceQRChallengeResponse>('/v2/qr-login/challenges/source', {}),

  pollSourceChallenge: (challengeId: string) =>
    api.get<SourceChallengeStatusResponse>(`/v2/qr-login/challenges/source/${challengeId}`),

  approveChallenge: (challengeId: string, challengeToken: string, selectedCode: string) =>
    api.post('/v2/qr-login/challenges/approve', {
      challenge_id: challengeId,
      challenge_token: challengeToken,
      selected_code: selectedCode,
    }),
};
