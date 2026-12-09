import {
  DAEMON_WS_PATH,
  DEFAULT_DAEMON_HOST,
  DEFAULT_DAEMON_PORT,
  createDaemonRequest,
  parseDaemonMessage,
  type DaemonEvent,
  type DaemonMethod,
  type DaemonMethodMap,
  type DaemonResponse,
} from "@pi-desktop/shared";

export type DaemonEventListener = (event: DaemonEvent) => void;
export type DaemonStatusListener = (status: DaemonConnectionStatus) => void;

export type DaemonConnectionStatus = "disconnected" | "connecting" | "connected" | "error";

interface PendingRequest {
  resolve: (response: DaemonResponse) => void;
  reject: (err: Error) => void;
}

/**
 * Lightweight browser/renderer WebSocket client for the Local Pi Daemon.
 * Typed end-to-end via `@pi-desktop/shared`.
 */
export class DaemonClient {
  private ws: WebSocket | null = null;
  private status: DaemonConnectionStatus = "disconnected";
  private nextRequestSeq = 1;
  private readonly pending = new Map<string, PendingRequest>();
  private readonly eventListeners = new Set<DaemonEventListener>();
  private readonly statusListeners = new Set<DaemonStatusListener>();
  private readonly url: string;

  constructor(url = `ws://${DEFAULT_DAEMON_HOST}:${DEFAULT_DAEMON_PORT}${DAEMON_WS_PATH}`) {
    this.url = url;
  }

  getStatus(): DaemonConnectionStatus {
    return this.status;
  }

  onEvent(listener: DaemonEventListener): () => void {
    this.eventListeners.add(listener);
    return () => this.eventListeners.delete(listener);
  }

  onStatusChange(listener: DaemonStatusListener): () => void {
    this.statusListeners.add(listener);
    return () => this.statusListeners.delete(listener);
  }

  connect(): Promise<void> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return Promise.resolve();
    }

    this.setStatus("connecting");
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(this.url);
      this.ws = ws;

      const onOpen = () => {
        ws.removeEventListener("error", onOpenError);
        this.setStatus("connected");
        resolve();
      };

      const onOpenError = () => {
        ws.removeEventListener("open", onOpen);
        this.setStatus("error");
        reject(new Error(`Failed to connect to Pi Desktop Daemon at ${this.url}`));
      };

      ws.addEventListener("open", onOpen, { once: true });
      ws.addEventListener("error", onOpenError, { once: true });

      ws.addEventListener("message", (event) => {
        if (typeof event.data !== "string") return;
        const parsed = parseDaemonMessage(event.data);
        if (!parsed.ok) return;

        if (parsed.value.kind === "event") {
          for (const listener of this.eventListeners) {
            listener(parsed.value);
          }
          return;
        }

        const pending = this.pending.get(parsed.value.requestId);
        if (pending) {
          this.pending.delete(parsed.value.requestId);
          pending.resolve(parsed.value);
        }
      });

      ws.addEventListener("close", () => {
        this.ws = null;
        this.setStatus("disconnected");
        for (const [id, pending] of this.pending) {
          this.pending.delete(id);
          pending.reject(new Error("Daemon WebSocket closed before response arrived"));
        }
      });
    });
  }

  disconnect(): void {
    if (this.ws) {
      this.ws.close(1000, "Client disconnecting");
      this.ws = null;
    }
    this.setStatus("disconnected");
  }

  async request<TMethod extends DaemonMethod>(
    method: TMethod,
    params: DaemonMethodMap[TMethod]["params"],
  ): Promise<DaemonMethodMap[TMethod]["result"]> {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      throw new Error("Daemon WebSocket is not connected");
    }

    const requestId = `req-${this.nextRequestSeq++}`;
    const envelope = createDaemonRequest(requestId, method, params);

    const response = await new Promise<DaemonResponse>((resolve, reject) => {
      this.pending.set(requestId, { resolve, reject });
      this.ws?.send(JSON.stringify(envelope));
    });

    if (!response.ok) {
      throw new Error(`[${response.error.code}] ${response.error.message}`);
    }

    return response.data as DaemonMethodMap[TMethod]["result"];
  }

  private setStatus(next: DaemonConnectionStatus): void {
    if (this.status === next) return;
    this.status = next;
    for (const listener of this.statusListeners) {
      listener(next);
    }
  }
}
