import {
  DAEMON_WS_PATH,
  DEFAULT_DAEMON_HOST,
  DEFAULT_DAEMON_PORT,
  createDaemonRequest,
  parseDaemonMessage,
  type DaemonEvent,
  type DaemonEventName,
  type DaemonEventPayloadMap,
  type DaemonMethod,
  type DaemonMethodMap,
  type DaemonResponse,
} from "@pi-desktop/shared";

export type DaemonConnectionStatus =
  | "connecting"
  | "connected"
  | "reconnecting"
  | "disconnected"
  | "error";

export type DaemonEventListener = (event: DaemonEvent) => void;
export type DaemonTypedEventListener<E extends DaemonEventName> = (
  payload: DaemonEventPayloadMap[E],
  envelope: DaemonEvent<E>,
) => void;
export type DaemonStatusListener = (status: DaemonConnectionStatus) => void;

export interface DaemonClientOptions {
  /** Automatically reconnect with exponential backoff after unexpected drops. Default: true. */
  autoReconnect?: boolean;
  /** Initial reconnect delay in milliseconds. Default: 400. */
  initialReconnectDelayMs?: number;
  /** Maximum reconnect delay in milliseconds. Default: 10000. */
  maxReconnectDelayMs?: number;
  /** Default per-request timeout in milliseconds (0 disables timeout). Default: 30000. */
  defaultRequestTimeoutMs?: number;
}

export interface DaemonRequestOptions {
  /** Override timeout in milliseconds (0 disables timeout). */
  timeoutMs?: number;
}

interface PendingRequest {
  resolve: (response: DaemonResponse) => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout> | null;
}

/**
 * Resilient browser/renderer WebSocket client for the Local Pi Daemon.
 * Typed end-to-end via `@pi-desktop/shared` with exponential-backoff auto-reconnect,
 * request timeout handling, and typed per-event + global subscriptions.
 */
export class DaemonClient {
  private ws: WebSocket | null = null;
  private status: DaemonConnectionStatus = "disconnected";
  private nextRequestSeq = 1;
  private reconnectAttempt = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private shouldReconnect = false;
  private inFlightConnect: Promise<void> | null = null;

  private readonly url: string;
  private readonly autoReconnect: boolean;
  private readonly initialReconnectDelayMs: number;
  private readonly maxReconnectDelayMs: number;
  private readonly defaultRequestTimeoutMs: number;

  private readonly pending = new Map<string, PendingRequest>();
  private readonly globalEventListeners = new Set<DaemonEventListener>();
  private readonly typedEventListeners = new Map<
    DaemonEventName,
    Set<(payload: unknown, envelope: DaemonEvent) => void>
  >();
  private readonly statusListeners = new Set<DaemonStatusListener>();

  constructor(
    url = `ws://${DEFAULT_DAEMON_HOST}:${DEFAULT_DAEMON_PORT}${DAEMON_WS_PATH}`,
    options: DaemonClientOptions = {},
  ) {
    this.url = url;
    this.autoReconnect = options.autoReconnect ?? true;
    this.initialReconnectDelayMs = options.initialReconnectDelayMs ?? 400;
    this.maxReconnectDelayMs = options.maxReconnectDelayMs ?? 10_000;
    this.defaultRequestTimeoutMs = options.defaultRequestTimeoutMs ?? 30_000;
  }

  getUrl(): string {
    return this.url;
  }

  getStatus(): DaemonConnectionStatus {
    return this.status;
  }

  getReconnectAttempt(): number {
    return this.reconnectAttempt;
  }

  onEvent(listener: DaemonEventListener): () => void;
  onEvent<E extends DaemonEventName>(
    event: E,
    listener: DaemonTypedEventListener<E>,
  ): () => void;
  onEvent<E extends DaemonEventName>(
    eventOrListener: E | DaemonEventListener,
    maybeListener?: DaemonTypedEventListener<E>,
  ): () => void {
    if (typeof eventOrListener === "function") {
      this.globalEventListeners.add(eventOrListener);
      return () => {
        this.globalEventListeners.delete(eventOrListener);
      };
    }

    const listener = maybeListener as (payload: unknown, envelope: DaemonEvent) => void;
    let bucket = this.typedEventListeners.get(eventOrListener);
    if (!bucket) {
      bucket = new Set();
      this.typedEventListeners.set(eventOrListener, bucket);
    }
    bucket.add(listener);
    return () => {
      const current = this.typedEventListeners.get(eventOrListener);
      if (!current) return;
      current.delete(listener);
      if (current.size === 0) {
        this.typedEventListeners.delete(eventOrListener);
      }
    };
  }

  onStatusChange(listener: DaemonStatusListener): () => void {
    this.statusListeners.add(listener);
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  connect(): Promise<void> {
    this.shouldReconnect = this.autoReconnect;
    this.clearReconnectTimer();

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return Promise.resolve();
    }

    if (this.inFlightConnect) {
      return this.inFlightConnect;
    }

    const nextStatus: DaemonConnectionStatus =
      this.reconnectAttempt > 0 ? "reconnecting" : "connecting";
    this.setStatus(nextStatus);

    this.inFlightConnect = this.openSocket().finally(() => {
      this.inFlightConnect = null;
    });

    return this.inFlightConnect;
  }

  disconnect(): void {
    this.shouldReconnect = false;
    this.reconnectAttempt = 0;
    this.clearReconnectTimer();

    const socket = this.ws;
    this.ws = null;
    if (socket) {
      try {
        socket.close(1000, "Client disconnecting");
      } catch {
        // Ignore close errors on already-closed sockets
      }
    }

    this.rejectAllPending("Daemon client disconnected before response arrived");
    this.setStatus("disconnected");
  }

  async request<TMethod extends DaemonMethod>(
    method: TMethod,
    params: DaemonMethodMap[TMethod]["params"],
    options: DaemonRequestOptions = {},
  ): Promise<DaemonMethodMap[TMethod]["result"]> {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      throw new Error("Daemon WebSocket is not connected");
    }

    const requestId = `req-${this.nextRequestSeq++}`;
    const envelope = createDaemonRequest(requestId, method, params);
    const timeoutMs = options.timeoutMs ?? this.defaultRequestTimeoutMs;

    const response = await new Promise<DaemonResponse>((resolve, reject) => {
      let timer: ReturnType<typeof setTimeout> | null = null;
      if (timeoutMs > 0) {
        timer = setTimeout(() => {
          this.pending.delete(requestId);
          reject(new Error(`Daemon request '${method}' timed out after ${timeoutMs}ms`));
        }, timeoutMs);
      }

      this.pending.set(requestId, { resolve, reject, timer });

      try {
        this.ws?.send(JSON.stringify(envelope));
      } catch (err) {
        this.clearPending(requestId);
        reject(
          err instanceof Error
            ? err
            : new Error(`Failed to send daemon request '${method}': ${String(err)}`),
        );
      }
    });

    if (!response.ok) {
      throw new Error(`[${response.error.code}] ${response.error.message}`);
    }

    return response.data as DaemonMethodMap[TMethod]["result"];
  }

  private openSocket(): Promise<void> {
    return new Promise((resolve, reject) => {
      let opened = false;
      let settled = false;

      let ws: WebSocket;
      try {
        ws = new WebSocket(this.url);
      } catch (err) {
        const error =
          err instanceof Error
            ? err
            : new Error(`Failed to create WebSocket for ${this.url}`);
        if (this.shouldReconnect) {
          this.scheduleReconnect();
        } else {
          this.setStatus("error");
        }
        reject(error);
        return;
      }

      this.ws = ws;

      const onOpen = () => {
        if (this.ws !== ws) {
          ws.close(1000, "Superseded socket");
          return;
        }
        opened = true;
        this.reconnectAttempt = 0;
        this.setStatus("connected");
        if (!settled) {
          settled = true;
          resolve();
        }
      };

      const onError = () => {
        if (!opened && !settled) {
          settled = true;
          reject(new Error(`Failed to connect to Pi Desktop Daemon at ${this.url}`));
        }
      };

      const onMessage = (event: MessageEvent) => {
        if (this.ws !== ws || typeof event.data !== "string") return;
        const parsed = parseDaemonMessage(event.data);
        if (!parsed.ok) return;

        if (parsed.value.kind === "event") {
          this.dispatchEvent(parsed.value);
          return;
        }

        const pending = this.pending.get(parsed.value.requestId);
        if (pending) {
          this.clearPending(parsed.value.requestId);
          pending.resolve(parsed.value);
        }
      };

      const onClose = () => {
        if (this.ws === ws) {
          this.ws = null;
        }
        this.rejectAllPending("Daemon WebSocket closed before response arrived");

        if (!settled) {
          settled = true;
          reject(new Error(`Daemon WebSocket closed while connecting to ${this.url}`));
        }

        if (this.shouldReconnect) {
          this.scheduleReconnect();
        } else {
          this.setStatus("disconnected");
        }
      };

      ws.addEventListener("open", onOpen, { once: true });
      ws.addEventListener("error", onError);
      ws.addEventListener("message", onMessage);
      ws.addEventListener("close", onClose, { once: true });
    });
  }

  private scheduleReconnect(): void {
    this.clearReconnectTimer();
    this.reconnectAttempt += 1;
    this.setStatus("reconnecting");

    const baseDelay = Math.min(
      this.initialReconnectDelayMs * Math.pow(2, this.reconnectAttempt - 1),
      this.maxReconnectDelayMs,
    );
    // Light deterministic-bounded jitter (0..20%) to prevent thundering herds
    const jitter = Math.round(baseDelay * 0.2 * Math.random());
    const delayMs = baseDelay + jitter;

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.shouldReconnect) return;
      void this.connect().catch(() => {
        // Reconnect loop handles subsequent retries via onClose
      });
    }, delayMs);
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private clearPending(requestId: string): void {
    const entry = this.pending.get(requestId);
    if (!entry) return;
    if (entry.timer !== null) {
      clearTimeout(entry.timer);
    }
    this.pending.delete(requestId);
  }

  private rejectAllPending(reason: string): void {
    for (const [id, entry] of this.pending) {
      if (entry.timer !== null) {
        clearTimeout(entry.timer);
      }
      this.pending.delete(id);
      entry.reject(new Error(reason));
    }
  }

  private dispatchEvent(event: DaemonEvent): void {
    for (const listener of this.globalEventListeners) {
      listener(event);
    }
    const typed = this.typedEventListeners.get(event.event);
    if (typed) {
      for (const listener of typed) {
        listener(event.payload, event);
      }
    }
  }

  private setStatus(next: DaemonConnectionStatus): void {
    if (this.status === next) return;
    this.status = next;
    for (const listener of this.statusListeners) {
      listener(next);
    }
  }
}
