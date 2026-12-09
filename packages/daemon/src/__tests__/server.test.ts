import { afterEach, describe, expect, it } from "vitest";
import WebSocket from "ws";
import {
  DAEMON_HEALTH_PATH,
  DAEMON_PROTOCOL_VERSION,
  DAEMON_WS_PATH,
  createDaemonRequest,
  parseDaemonMessage,
  type DaemonHealthResponse,
  type DaemonToClientMessage,
} from "@pi-desktop/shared";
import { createDaemonServer, type DaemonServerHandle } from "../server.js";

function waitForMessage(ws: WebSocket): Promise<DaemonToClientMessage> {
  return new Promise((resolve, reject) => {
    const onMessage = (data: WebSocket.RawData) => {
      cleanup();
      const parsed = parseDaemonMessage(data.toString("utf8"));
      if (!parsed.ok) {
        reject(new Error(parsed.error));
        return;
      }
      resolve(parsed.value);
    };
    const onError = (err: Error) => {
      cleanup();
      reject(err);
    };
    const cleanup = () => {
      ws.off("message", onMessage);
      ws.off("error", onError);
    };
    ws.on("message", onMessage);
    ws.on("error", onError);
  });
}

describe("@pi-desktop/daemon server shell", () => {
  let daemon: DaemonServerHandle | undefined;

  afterEach(async () => {
    if (daemon) {
      await daemon.stop();
      daemon = undefined;
    }
  });

  it("serves GET /health and handles WebSocket handshake + daemon.info", async () => {
    daemon = createDaemonServer({ host: "127.0.0.1", port: 0 });
    const { host, port } = await daemon.start();

    const healthRes = await fetch(`http://${host}:${port}${DAEMON_HEALTH_PATH}`);
    expect(healthRes.status).toBe(200);
    const health = (await healthRes.json()) as DaemonHealthResponse;
    expect(health.ok).toBe(true);
    expect(health.status).toBe("healthy");
    expect(health.daemon.protocolVersion).toBe(DAEMON_PROTOCOL_VERSION);
    expect(health.daemon.port).toBe(port);

    const ws = new WebSocket(`ws://${host}:${port}${DAEMON_WS_PATH}`);
    const readyPromise = waitForMessage(ws);
    await new Promise<void>((resolve, reject) => {
      ws.once("open", () => resolve());
      ws.once("error", reject);
    });

    const readyEvent = await readyPromise;
    expect(readyEvent.kind).toBe("event");
    if (readyEvent.kind === "event") {
      expect(readyEvent.event).toBe("daemon.ready");
    }

    const infoResponsePromise = waitForMessage(ws);
    ws.send(JSON.stringify(createDaemonRequest("req-info", "daemon.info", {})));
    const infoResponse = await infoResponsePromise;
    expect(infoResponse.kind).toBe("response");
    if (infoResponse.kind === "response" && infoResponse.ok && infoResponse.method === "daemon.info") {
      expect(infoResponse.data.connectedClients).toBe(1);
      expect(infoResponse.data.protocolVersion).toBe(DAEMON_PROTOCOL_VERSION);
    } else {
      throw new Error("Expected successful daemon.info response");
    }

    ws.close();
  });
});
