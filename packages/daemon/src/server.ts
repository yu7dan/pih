import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { homedir } from "node:os";
import { join } from "node:path";
import type { Duplex } from "node:stream";
import { WebSocketServer, type RawData, type WebSocket } from "ws";
import {
  DAEMON_HEALTH_PATH,
  DAEMON_PROTOCOL_VERSION,
  DAEMON_WS_PATH,
  DEFAULT_DAEMON_HOST,
  DEFAULT_DAEMON_PORT,
  createDaemonErrorResponse,
  createDaemonEvent,
  createDaemonSuccessResponse,
  parseClientMessage,
  type DaemonHealthResponse,
  type DaemonInfo,
  type DaemonRequest,
  type DaemonToClientMessage,
  type LiveSessionDescriptor,
} from "@pi-desktop/shared";

export interface DaemonServerOptions {
  host?: string;
  port?: number;
  version?: string;
  agentDir?: string;
  sessionsDir?: string;
  piBinPath?: string;
  piVersion?: string;
}

export interface DaemonServerHandle {
  readonly server: Server;
  readonly wss: WebSocketServer;
  start(): Promise<{ host: string; port: number }>;
  stop(): Promise<void>;
  getInfo(): DaemonInfo;
  broadcast(message: DaemonToClientMessage): void;
}

function resolveDefaultAgentDir(): string {
  return process.env.PI_CODING_AGENT_DIR ?? join(homedir(), ".pi", "agent");
}

function resolveDefaultSessionsDir(agentDir: string): string {
  return process.env.PI_CODING_AGENT_SESSION_DIR ?? join(agentDir, "sessions");
}

function sendJson(ws: WebSocket, payload: DaemonToClientMessage): void {
  if (ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function writeHttpJson(res: ServerResponse, statusCode: number, body: unknown): void {
  const json = JSON.stringify(body);
  res.writeHead(statusCode, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(json),
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET, OPTIONS",
    "access-control-allow-headers": "content-type",
  });
  res.end(json);
}

/**
 * Create the local Pi Desktop Daemon HTTP + WebSocket server.
 *
 * Phase 0 provides the full transport shell (`/health`, `/ws`, versioned envelope validation,
 * `daemon.ready` handshake, `daemon.info`, `sessions.list_live`). Phase 1 workers plug
 * Pi RPC process management, `~/.pi/agent/sessions` discovery, and Turn Diff tracking
 * into the request router here.
 */
export function createDaemonServer(options: DaemonServerOptions = {}): DaemonServerHandle {
  const host = options.host ?? process.env.PI_DESKTOP_DAEMON_HOST ?? DEFAULT_DAEMON_HOST;
  let boundPort =
    options.port ??
    (process.env.PI_DESKTOP_DAEMON_PORT
      ? Number.parseInt(process.env.PI_DESKTOP_DAEMON_PORT, 10)
      : DEFAULT_DAEMON_PORT);
  const version = options.version ?? "0.1.0";
  const agentDir = options.agentDir ?? resolveDefaultAgentDir();
  const sessionsDir = options.sessionsDir ?? resolveDefaultSessionsDir(agentDir);
  const startedAtMs = Date.now();
  const startedAt = new Date(startedAtMs).toISOString();

  const liveSessions = new Map<string, LiveSessionDescriptor>();
  const clients = new Set<WebSocket>();

  const getInfo = (): DaemonInfo => ({
    name: "pi-desktop-daemon",
    version,
    protocolVersion: DAEMON_PROTOCOL_VERSION,
    piVersion: options.piVersion,
    piBinPath: options.piBinPath,
    agentDir,
    sessionsDir,
    pid: process.pid,
    uptimeMs: Math.max(0, Date.now() - startedAtMs),
    host,
    port: boundPort,
    activeSessions: liveSessions.size,
    connectedClients: clients.size,
    startedAt,
  });

  const handleRequest = (request: DaemonRequest): DaemonToClientMessage => {
    switch (request.method) {
      case "daemon.info":
        return createDaemonSuccessResponse(request.requestId, "daemon.info", getInfo());

      case "sessions.list_live":
        return createDaemonSuccessResponse(request.requestId, "sessions.list_live", {
          sessions: Array.from(liveSessions.values()),
        });

      case "projects.list":
      case "sessions.list":
      case "sessions.get_tree":
      case "sessions.attach":
      case "sessions.detach":
      case "sessions.close":
      case "pi.command":
      case "pi.extension_ui_response":
      case "timeline.get_turns":
      case "timeline.get_file_diff":
      case "timeline.get_git_status":
      case "git.revert":
      case "git.checkout":
        return createDaemonErrorResponse(
          request.requestId,
          request.method,
          "NOT_IMPLEMENTED",
          `Handler for '${request.method}' is scheduled for Phase 1 daemon implementation.`,
        );
    }
  };

  const server = createServer((req: IncomingMessage, res: ServerResponse) => {
    const urlPath = (req.url ?? "/").split("?")[0];

    if (req.method === "OPTIONS") {
      res.writeHead(204, {
        "access-control-allow-origin": "*",
        "access-control-allow-methods": "GET, OPTIONS",
        "access-control-allow-headers": "content-type",
      });
      res.end();
      return;
    }

    if (req.method === "GET" && urlPath === DAEMON_HEALTH_PATH) {
      const payload: DaemonHealthResponse = {
        ok: true,
        status: "healthy",
        daemon: getInfo(),
      };
      writeHttpJson(res, 200, payload);
      return;
    }

    writeHttpJson(res, 404, {
      ok: false,
      error: `Not found: ${req.method ?? "UNKNOWN"} ${urlPath}`,
    });
  });

  const wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    const urlPath = (req.url ?? "/").split("?")[0];
    if (urlPath !== DAEMON_WS_PATH) {
      socket.write("HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n");
      socket.destroy();
      return;
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit("connection", ws, req);
    });
  });

  wss.on("connection", (ws: WebSocket) => {
    clients.add(ws);

    sendJson(ws, createDaemonEvent("daemon.ready", { info: getInfo() }));

    ws.on("message", (data: RawData) => {
      const raw = typeof data === "string" ? data : data.toString("utf8");
      const parsed = parseClientMessage(raw);
      if (!parsed.ok) {
        sendJson(
          ws,
          createDaemonErrorResponse(
            parsed.requestId ?? "unknown",
            parsed.method ?? "unknown",
            parsed.code,
            parsed.error,
          ),
        );
        return;
      }

      const response = handleRequest(parsed.value);
      sendJson(ws, response);
    });

    ws.on("close", () => {
      clients.delete(ws);
    });
  });

  const broadcast = (message: DaemonToClientMessage): void => {
    for (const client of clients) {
      sendJson(client, message);
    }
  };

  const start = (): Promise<{ host: string; port: number }> =>
    new Promise((resolve, reject) => {
      const onError = (err: Error) => {
        server.off("listening", onListening);
        reject(err);
      };
      const onListening = () => {
        server.off("error", onError);
        const addr = server.address();
        if (addr && typeof addr === "object") {
          boundPort = addr.port;
        }
        resolve({ host, port: boundPort });
      };

      server.once("error", onError);
      server.once("listening", onListening);
      server.listen(boundPort, host);
    });

  const stop = (): Promise<void> =>
    new Promise((resolve, reject) => {
      for (const client of clients) {
        client.close(1001, "Daemon shutting down");
      }
      clients.clear();
      wss.close(() => {
        server.close((err) => {
          if (err) reject(err);
          else resolve();
        });
      });
    });

  return {
    server,
    wss,
    start,
    stop,
    getInfo,
    broadcast,
  };
}
