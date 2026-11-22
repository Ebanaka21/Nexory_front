/**
 * Socket.IO Bridge - СЃРѕРІРјРµСЃС‚РёРјРѕСЃС‚СЊ СЃ РЅР°С‚РёРІРЅС‹Рј WebSocket
 */

const DEBUG = typeof window !== 'undefined' && window.__SOCKET_BRIDGE_DEBUG === true;

export class SocketBridge {
  constructor(url, options = {}) {
    this.baseUrl = url.replace(/^http/, 'ws');
    this.options = {
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: Infinity,
      ...options
    };

    this.handlers = new Map();
    this.messageQueue = [];
    this.reconnectAttempts = 0;
    this.reconnectTimer = null;
    this.connected = false;
    this.connecting = false;
    this.manualDisconnect = false;
    
    // Heartbeat
    this.pingInterval = null;
    this.pongTimeout = null;
    this.lastPongTime = Date.now();

    this.connect();
  }

  resolveAuthValue(value) {
    if (typeof value === 'function') {
      return value();
    }
    return value;
  }

  buildWebSocketUrl() {
    return this.baseUrl;
  }

  updateAuth(nextAuth = {}, reconnect = true) {
    this.options.auth = {
      ...(this.options.auth || {}),
      ...nextAuth,
    };

    if (reconnect) {
      this.reconnect();
    } else if (this.connected) {
      this.sendAuth();
    }

    return this;
  }

  connect() {
    if (this.connecting || this.connected) {
      return;
    }

    this.connecting = true;
    const wsUrl = this.buildWebSocketUrl();
    this.url = wsUrl;
    console.log(`[SocketBridge] Connecting to ${wsUrl}...`);

    try {
      this.ws = new WebSocket(wsUrl);
      this.setupEventHandlers();
    } catch (error) {
      console.error('[SocketBridge] Connection error:', error);
      this.connecting = false;
      this.handleReconnect();
    }
  }

  setupEventHandlers() {
    this.ws.onopen = () => {
      console.log('[SocketBridge] Connected');
      this.connected = true;
      this.connecting = false;
      this.reconnectAttempts = 0;
      this.lastPongTime = Date.now();

      this.sendAuth();
      this.flushMessageQueue();

      // Р—Р°РїСѓСЃРєР°РµРј heartbeat С‡РµСЂРµР· 2 СЃРµРєСѓРЅРґС‹ РїРѕСЃР»Рµ РїРѕРґРєР»СЋС‡РµРЅРёСЏ
      setTimeout(() => {
        if (this.connected) {
          this.startHeartbeat();
        }
      }, 2000);

      this.trigger('connect');
    };

    this.ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        this.lastPongTime = Date.now();

        if (DEBUG) console.log('[SocketBridge] Received message:', message);

        // РћР±СЂР°Р±РѕС‚РєР° __pong
        if (message.event === '__pong') {
          this.lastPongTime = Date.now();
          if (this.pongTimeout) {
            clearTimeout(this.pongTimeout);
            this.pongTimeout = null;
          }
          return;
        }

        // РћР±СЂР°Р±РѕС‚РєР° __ping РѕС‚ СЃРµСЂРІРµСЂР°
        if (message.event === '__ping') {
          if (this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify({ event: '__pong', data: {} }));
          }
          return;
        }

        // Acknowledgments
        if (message.event && message.event.startsWith('__ack_')) {
          this.trigger(message.event, message.data);
          return;
        }

        // РћР±С‹С‡РЅС‹Рµ СЃРѕР±С‹С‚РёСЏ
        if (DEBUG) console.log('[SocketBridge] Triggering event:', message.event);
        this.trigger(message.event, message.data);
      } catch (error) {
        console.error('[SocketBridge] Message parse error:', error);
      }
    };

    this.ws.onerror = (error) => {
      console.error('[SocketBridge] WebSocket error:', error);
      this.trigger('error', error);
    };

    this.ws.onclose = (event) => {
      console.log('[SocketBridge] Disconnected', event.code);
      this.connected = false;
      this.connecting = false;

      this.stopHeartbeat();
      if (!this.manualDisconnect) {
        this.trigger('disconnect', event.reason);
      }

      if (!this.manualDisconnect && this.options.reconnection) {
        this.handleReconnect();
      }
    };
  }

  handleReconnect() {
    if (this.reconnectAttempts >= this.options.reconnectionAttempts) {
      console.error('[SocketBridge] Max reconnection attempts reached');
      this.trigger('reconnect_failed');
      return;
    }

    this.reconnectAttempts++;

    const delay = Math.min(
      this.options.reconnectionDelay * Math.pow(2, this.reconnectAttempts - 1),
      this.options.reconnectionDelayMax
    );

    console.log(`[SocketBridge] Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts})...`);
    this.trigger('reconnect_attempt', this.reconnectAttempts);

    this.reconnectTimer = setTimeout(() => {
      this.connect();
    }, delay);
  }

  startHeartbeat() {
    this.stopHeartbeat();

    // Ping every 25s — well below the server ReadTimeout of 45s
    this.pingInterval = setInterval(() => {
      if (!this.connected || this.ws.readyState !== WebSocket.OPEN) {
        return;
      }

      try {
        this.ws.send(JSON.stringify({ event: '__ping', data: {} }));

        // Expect pong within 10s; if not received, the connection is dead
        if (this.pongTimeout) {
          clearTimeout(this.pongTimeout);
        }

        this.pongTimeout = setTimeout(() => {
          const elapsed = Date.now() - this.lastPongTime;
          if (elapsed < 10000) {
            return; // Pong arrived while timeout was pending
          }
          console.warn('[SocketBridge] Pong timeout — forcing reconnect');
          this.ws.close(4000, 'pong timeout');
        }, 10000);
      } catch (error) {
        console.error('[SocketBridge] Failed to send ping:', error);
      }
    }, 25000);
  }

  stopHeartbeat() {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
    if (this.pongTimeout) {
      clearTimeout(this.pongTimeout);
      this.pongTimeout = null;
    }
  }

  on(event, callback) {
    if (!this.handlers.has(event)) {
      this.handlers.set(event, []);
    }
    this.handlers.get(event).push(callback);
    return this;
  }

  once(event, callback) {
    const wrapper = (...args) => {
      callback(...args);
      this.off(event, wrapper);
    };
    this.on(event, wrapper);
    return this;
  }

  off(event, callback) {
    if (!this.handlers.has(event)) return this;

    if (callback) {
      const handlers = this.handlers.get(event);
      const index = handlers.indexOf(callback);
      if (index > -1) {
        handlers.splice(index, 1);
      }
    } else {
      this.handlers.delete(event);
    }
    return this;
  }

  trigger(event, data) {
    const handlers = this.handlers.get(event);
    if (handlers) {
      handlers.forEach(handler => {
        try {
          handler(data);
        } catch (error) {
          console.error(`[SocketBridge] Handler error for event "${event}":`, error);
        }
      });
    }
  }

  emit(event, data, ack) {
    const message = {
      event,
      data,
      id: ack ? this.generateId() : undefined
    };

    if (ack) {
      this.once(`__ack_${message.id}`, ack);
    }

    if (this.connected && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(JSON.stringify(message));
      } catch (error) {
        console.error('[SocketBridge] Failed to send:', error);
        this.messageQueue.push(message);
      }
    } else {
      this.messageQueue.push(message);
    }

    return this;
  }

  sendAuth() {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return;
    }

    const auth = this.options.auth || {};
    const token = this.resolveAuthValue(auth.token);
    if (!token) {
      return;
    }

    try {
      this.ws.send(JSON.stringify({ event: 'authenticate', data: { token } }));
    } catch (error) {
      console.error('[SocketBridge] Failed to send authenticate:', error);
    }
  }

  flushMessageQueue() {
    while (this.messageQueue.length > 0 && this.ws.readyState === WebSocket.OPEN) {
      const message = this.messageQueue.shift();
      try {
        this.ws.send(JSON.stringify(message));
      } catch (error) {
        console.error('[SocketBridge] Failed to flush:', error);
        this.messageQueue.unshift(message);
        break;
      }
    }
  }

  generateId() {
    return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  disconnect() {
    this.manualDisconnect = true;

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
    }

    this.stopHeartbeat();

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.close();
    }

    this.connected = false;
    this.connecting = false;

    return this;
  }

  reconnect() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
    }

    this.manualDisconnect = true;
    this.stopHeartbeat();

    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      this.ws.close();
    }

    this.connected = false;
    this.connecting = false;
    this.reconnectAttempts = 0;

    setTimeout(() => {
      this.manualDisconnect = false;
      this.connect();
    }, 100);

    return this;
  }

  static io(url, options) {
    return new SocketBridge(url, options);
  }
}

export const io = SocketBridge.io.bind(SocketBridge);
export default SocketBridge;
