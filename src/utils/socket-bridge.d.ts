export interface SocketBridgeAuth {
  token?: string | (() => string | null | undefined) | null;
  room?: string;
  username?: string;
}

export interface SocketBridgeOptions {
  auth?: SocketBridgeAuth;
  reconnection?: boolean;
  reconnectionDelay?: number;
  reconnectionDelayMax?: number;
  reconnectionAttempts?: number;
}

export interface SocketBridgeClient {
  connected: boolean;
  on(event: string, handler: (payload?: unknown) => void): this;
  emit(event: string, payload?: unknown, ack?: (payload?: unknown) => void): this;
  disconnect(): this;
  reconnect(): this;
  updateAuth(nextAuth?: Partial<SocketBridgeAuth>, reconnect?: boolean): this;
}

export function io(url: string, options?: SocketBridgeOptions): SocketBridgeClient;
