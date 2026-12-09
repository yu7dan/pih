import WebSocket from "ws";
import {
  DAEMON_WS_PATH,
  createDaemonRequest,
  parseDaemonMessage,
  type DaemonEvent,
  type DaemonEventName,
  type DaemonMethod,
  type DaemonMethodMap,
  type DaemonResponse,
  type DaemonToClientMessage,
} from "@pi-desktop/shared";

export class TestDaemonClient {
  private readonly ws: WebSocket;
  private reqSeq = 0;
  private readonly pending = new Map<
    string,
    { resolve: (res: DaemonResponse) => void; reject: (err: Error) => void }
  >();
  readonly events: DaemonEvent[] = [];
  private readonly eventWaiters: Array<{
    predicate: (ev: DaemonEvent) => boolean;
    resolve: (ev: DaemonEvent) => void;
    reject: (err: Error) => void;
    timer: NodeJS.Timeout;
  }> = [];

  private constructor(ws: WebSocket) {
    this.ws = ws;
    ws.on("message", (data: WebSocket.RawData) => {
      const parsed = parseDaemonMessage(data.toString("utf8"));
      if (!parsed.ok) return;
      const msg: DaemonToClientMessage = parsed.value;
      if (msg.kind === "response") {
        const entry = this.pending.get(msg.requestId);
        if (entry) {
          this.pending.delete(msg.requestId);
          entry.resolve(msg);
        }
      } else {
        this.events.push(msg);
        for (let i = this.eventWaiters.length - 1; i >= 0; i--) {
          const waiter = this.eventWaiters[i]!;
          if (waiter.predicate(msg)) {
            clearTimeout(waiter.timer);
            this.eventWaiters.splice(i, 1);
            waiter.resolve(msg);
          }
        }
      }
    });
  }

  static async connect(host: string, port: number): Promise<TestDaemonClient> {
    const ws = new WebSocket(`ws://${host}:${port}${DAEMON_WS_PATH}`);
    const client = new TestDaemonClient(ws);
    await new Promise<void>((resolve, reject) => {
      ws.once("open", () => resolve());
      ws.once("error", reject);
    });
    await client.waitForEvent("daemon.ready");
    return client;
  }

  async request<TMethod extends DaemonMethod>(
    method: TMethod,
    params: DaemonMethodMap[TMethod]["params"],
  ): Promise<DaemonMethodMap[TMethod]["result"]> {
    const res = await this.requestRaw(method, params);
    if (!res.ok) {
      throw new Error(`Daemon error [${res.error.code}]: ${res.error.message}`);
    }
    return res.data as DaemonMethodMap[TMethod]["result"];
  }

  requestRaw<TMethod extends DaemonMethod>(
    method: TMethod,
    params: DaemonMethodMap[TMethod]["params"],
  ): Promise<DaemonResponse<TMethod>> {
    const requestId = `test-req-${++this.reqSeq}`;
    const envelope = createDaemonRequest(requestId, method, params);
    return new Promise((resolve, reject) => {
      this.pending.set(requestId, {
        resolve: resolve as (res: DaemonResponse) => void,
        reject,
      });
      this.ws.send(JSON.stringify(envelope));
    });
  }

  waitForEvent<TEvent extends DaemonEventName>(
    eventName: TEvent,
    predicate?: (event: Extract<DaemonEvent, { event: TEvent }>) => boolean,
    timeoutMs = 5000,
    startIndex = 0,
  ): Promise<Extract<DaemonEvent, { event: TEvent }>> {
    const matches = (ev: DaemonEvent): ev is Extract<DaemonEvent, { event: TEvent }> => {
      if (ev.event !== eventName) return false;
      return predicate ? predicate(ev as Extract<DaemonEvent, { event: TEvent }>) : true;
    };

    for (let i = startIndex; i < this.events.length; i++) {
      const ev = this.events[i]!;
      if (matches(ev)) {
        return Promise.resolve(ev);
      }
    }

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        const idx = this.eventWaiters.findIndex((w) => w.timer === timer);
        if (idx !== -1) this.eventWaiters.splice(idx, 1);
        reject(new Error(`Timed out waiting for event '${eventName}' after ${timeoutMs}ms`));
      }, timeoutMs);

      this.eventWaiters.push({
        predicate: matches,
        resolve: resolve as (ev: DaemonEvent) => void,
        reject,
        timer,
      });
    });
  }

  async close(): Promise<void> {
    if (this.ws.readyState === WebSocket.CLOSED) return;
    await new Promise<void>((resolve) => {
      this.ws.once("close", () => resolve());
      this.ws.close();
    });
  }
}
