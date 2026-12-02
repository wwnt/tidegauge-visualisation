export interface ManagedWebSocketOptions<T> {
  url: () => string | null;
  onMessage: (data: T) => void;
  onOpen?: () => void;
  onUnauthorized?: () => void;
  onStatusChange?: (connected: boolean) => void;
  maxBackoffMs?: number;
}

export class ManagedWebSocket<T = unknown> {
  private ws: WebSocket | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private closedManually = false;
  private attempt = 0;
  private pendingPayload: string | null = null;
  private readonly options: ManagedWebSocketOptions<T>;

  constructor(options: ManagedWebSocketOptions<T>) {
    this.options = options;
  }

  connect(): void {
    this.closedManually = false;
    this.clearReconnectTimer();

    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const url = this.options.url();
    if (!url) return;

    const socket = new WebSocket(url);
    this.ws = socket;

    socket.onopen = () => {
      if (this.ws !== socket) return;
      this.attempt = 0;
      this.options.onStatusChange?.(true);
      this.options.onOpen?.();
      if (this.pendingPayload !== null) {
        socket.send(this.pendingPayload);
        this.pendingPayload = null;
      }
    };

    socket.onmessage = (evt) => {
      if (this.ws !== socket) return;
      try {
        const parsed = JSON.parse(evt.data) as T;
        this.options.onMessage(parsed);
      } catch {
        // Ignore non-JSON frames safely.
      }
    };

    socket.onerror = () => {
      if (this.ws !== socket) return;
      socket.close();
    };

    socket.onclose = (evt) => {
      if (this.ws !== socket) return;
      this.ws = null;
      this.options.onStatusChange?.(false);

      if (this.closedManually || evt.code === 1000) return;
      if (evt.code === 4001) {
        this.options.onUnauthorized?.();
        return;
      }

      const maxBackoff = this.options.maxBackoffMs ?? 15000;
      const delay = Math.min(1000 * 2 ** this.attempt, maxBackoff);
      this.attempt = Math.min(this.attempt + 1, 6);
      this.reconnectTimer = setTimeout(() => {
        this.reconnectTimer = null;
        if (!this.closedManually) {
          this.connect();
        }
      }, delay);
    };
  }

  sendJson(payload: unknown): void {
    const serialized = JSON.stringify(payload);
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(serialized);
      this.pendingPayload = null;
    } else {
      this.pendingPayload = serialized;
    }
  }

  close(): void {
    this.closedManually = true;
    this.pendingPayload = null;
    this.clearReconnectTimer();
    if (this.ws) {
      const socket = this.ws;
      this.ws = null;
      socket.onopen = null;
      socket.onmessage = null;
      socket.onerror = null;
      socket.onclose = null;
      if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
        socket.close(1000);
      }
    }
    this.options.onStatusChange?.(false);
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }
}
