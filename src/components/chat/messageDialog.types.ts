export interface AttachmentInfo {
  url: string;
  name?: string;
  mime?: string;
}

export interface UserProfileLite {
  id: number;
  username: string;
  display_name?: string;
  avatar?: string;
  status?: 'online' | 'offline' | 'away' | 'busy';
  last_seen_at?: string;
}

export type GroupElevatedRole = 'owner' | 'admin' | 'moderator';
export type GroupRole = GroupElevatedRole | 'member';
export type CallStatus = 'connecting' | 'connected';

export interface ActiveCallState {
  callId: number;
  stream: MediaStream;
  remoteStream: MediaStream | null;
  status: CallStatus;
  role: 'caller' | 'callee';
}
