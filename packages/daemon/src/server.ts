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
} from "@pi-desktop/shared";
import { isDaemonError } from "./errors.js";
import { DaemonLogBuffer } from "./logs/log-buffer.js";
import { DesktopStore } from "./meta/desktop-store.js";
import { inspectPiResources } from "./resources/pi-resources.js";
import { detectPiVersion, resolvePiBinary } from "./rpc/pi-binary.js";
import { PiSessionManager } from "./rpc/session-manager.js";
import { SessionIndexer } from "./sessions/indexer.js";
import { SessionOperations } from "./sessions/session-ops.js";
import { TimelineTracker } from "./timeline/tracker.js";
import {
  getWorkspaceGitBranches,
  listWorkspaceFiles,
  readWorkspaceFile,
} from "./workspace/workspace-ops.js";

export interface DaemonServerOptions {
  host?: string;
  port?: number;
  version?: string;
  agentDir?: string;
  sessionsDir?: string;
  piBinPath?: string;
  piVersion?: string;
  commandTimeoutMs?: number;
  shutdownGraceMs?: number;
  watchSessions?: boolean;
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
 * Manages:
 * - Pi 1.7.0 `--mode rpc` subprocess pool & bidirectional Extension UI bridge
 * - Read-only `~/.pi/agent/sessions` discovery, v3 JSONL tree building, and FS watcher
 * - Non-invasive Git turn-diff timeline snapshots, hunk diffs, and safe revert/checkout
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
  const piBinPath = resolvePiBinary(options.piBinPath);
  let detectedPiVersion: string | undefined = options.piVersion;
  const watchSessions = options.watchSessions ?? true;
  const startedAtMs = Date.now();
  const startedAt = new Date(startedAtMs).toISOString();

  let clientSeq = 0;
  const clients = new Map<string, WebSocket>();
  const logBuffer = new DaemonLogBuffer();
  const desktopStore = new DesktopStore(agentDir);

  const broadcast = (message: DaemonToClientMessage): void => {
    for (const client of clients.values()) {
      sendJson(client, message);
    }
  };

  const sendToClient = (clientId: string, message: DaemonToClientMessage): void => {
    const ws = clients.get(clientId);
    if (ws) {
      sendJson(ws, message);
    }
  };

  const sendToSubscribers = (
    subscriberIds: ReadonlySet<string>,
    message: DaemonToClientMessage,
  ): void => {
    for (const clientId of subscriberIds) {
      sendToClient(clientId, message);
    }
  };

  const timelineTracker = new TimelineTracker({
    onTurnDiffUpdated: (sessionId, snapshot) => {
      const subscribers = sessionManager.getSubscribers(sessionId);
      sendToSubscribers(
        subscribers,
        createDaemonEvent("timeline.turn_diff_updated", { sessionId, snapshot }),
      );
    },
  });

  const sessionManager = new PiSessionManager(
    {
      piBinPath,
      agentDir,
      sessionsDir,
      commandTimeoutMs: options.commandTimeoutMs,
      shutdownGraceMs: options.shutdownGraceMs,
    },
    {
      onLifecycle: (session, reason, targetClientId) => {
        if (reason === "started" || reason === "closed" || reason === "exited" || reason === "error") {
          const level = reason === "error" ? "error" : "info";
          logBuffer.log(
            level,
            "rpc",
            `Session ${session.sessionId} ${reason} (cwd=${session.cwd}, status=${session.status}${session.lastError ? `, err=${session.lastError}` : ""})`,
          );
        }
        const event = createDaemonEvent("session.lifecycle", { session, reason });
        if (targetClientId) {
          sendToClient(targetClientId, event);
        } else {
          broadcast(event);
        }
      },
      onPiEvent: (sessionId, event, subscriberIds) => {
        timelineTracker.handlePiEvent(sessionId, event);
        sendToSubscribers(subscriberIds, createDaemonEvent("pi.event", { sessionId, event }));
      },
      onExtensionUIRequest: (sessionId, request, subscriberIds) => {
        sendToSubscribers(
          subscriberIds,
          createDaemonEvent("pi.extension_ui_request", { sessionId, request }),
        );
      },
      onReplayPendingUiDialogs: (clientId, sessionId, requests) => {
        for (const request of requests) {
          sendToClient(
            clientId,
            createDaemonEvent("pi.extension_ui_request", { sessionId, request }),
          );
        }
      },
      onStderr: (sessionId, chunk, subscriberIds) => {
        const lines = chunk.split(/\r?\n/).filter((l) => l.trim().length > 0);
        for (const line of lines) {
          logBuffer.warn(`pi:${sessionId}`, line);
        }
        sendToSubscribers(subscriberIds, createDaemonEvent("pi.stderr", { sessionId, chunk }));
      },
      onTreeUpdated: (info, subscriberIds) => {
        sendToSubscribers(subscriberIds, createDaemonEvent("session.tree_updated", info));
      },
      onProcessExit: (info, subscriberIds) => {
        logBuffer.log(
          info.unexpected ? "error" : "info",
          "rpc",
          `Pi process exited for ${info.sessionId} (code=${String(info.exitCode)}, signal=${String(info.signal)}, unexpected=${String(info.unexpected)})`,
        );
        sendToSubscribers(subscriberIds, createDaemonEvent("pi.process_exit", info));
      },
      onSessionAttached: (sessionId, cwd) => {
        timelineTracker.registerSession(sessionId, cwd);
      },
    },
  );

  const sessionIndexer = new SessionIndexer({
    sessionsDir,
    desktopStore,
    getLiveSessions: () => sessionManager.listLive(),
    onProjectsUpdated: (reason) => {
      broadcast(createDaemonEvent("projects.updated", { reason }));
    },
    onSessionFileUpdated: (info) => {
      broadcast(createDaemonEvent("session.tree_updated", info));
    },
  });

  const sessionOps = new SessionOperations({
    sessionsDir,
    desktopStore,
    isSessionPathLive: (sessionPath) => sessionManager.hasLiveBySessionPath(sessionPath),
    closeLiveBySessionPath: (sessionPath) => sessionManager.closeBySessionPath(sessionPath),
    invalidateSessionCache: (sessionPath) => sessionIndexer.invalidateCache(sessionPath),
    notifyProjectsUpdated: (reason) => {
      broadcast(createDaemonEvent("projects.updated", { reason }));
    },
  });

  const getInfo = (): DaemonInfo => ({
    name: "pi-desktop-daemon",
    version,
    protocolVersion: DAEMON_PROTOCOL_VERSION,
    piVersion: detectedPiVersion,
    piBinPath,
    agentDir,
    sessionsDir,
    pid: process.pid,
    uptimeMs: Math.max(0, Date.now() - startedAtMs),
    host,
    port: boundPort,
    activeSessions: sessionManager.activeCount,
    connectedClients: clients.size,
    startedAt,
  });

  const handleRequest = async (
    clientId: string,
    request: DaemonRequest,
  ): Promise<DaemonToClientMessage> => {
    try {
      switch (request.method) {
        case "daemon.info":
          return createDaemonSuccessResponse(request.requestId, "daemon.info", getInfo());

        case "projects.list": {
          const result = await sessionIndexer.listProjects(request.params);
          return createDaemonSuccessResponse(request.requestId, "projects.list", result);
        }

        case "sessions.list": {
          const result = await sessionIndexer.listSessions(request.params);
          return createDaemonSuccessResponse(request.requestId, "sessions.list", result);
        }

        case "sessions.get_tree": {
          const result = await sessionIndexer.getTree(request.params);
          return createDaemonSuccessResponse(request.requestId, "sessions.get_tree", result);
        }

        case "sessions.list_live":
          return createDaemonSuccessResponse(request.requestId, "sessions.list_live", {
            sessions: sessionManager.listLive(),
          });

        case "sessions.attach": {
          const result = await sessionManager.attach(clientId, request.params);
          return createDaemonSuccessResponse(request.requestId, "sessions.attach", result);
        }

        case "sessions.detach": {
          const result = sessionManager.detach(clientId, request.params.sessionId);
          return createDaemonSuccessResponse(request.requestId, "sessions.detach", result);
        }

        case "sessions.close": {
          const result = await sessionManager.close(
            request.params.sessionId,
            request.params.force ?? false,
          );
          return createDaemonSuccessResponse(request.requestId, "sessions.close", result);
        }

        case "pi.command": {
          const result = await sessionManager.sendCommand(
            request.params.sessionId,
            request.params.command,
          );
          return createDaemonSuccessResponse(request.requestId, "pi.command", result);
        }

        case "pi.extension_ui_response": {
          const result = sessionManager.sendExtensionUIResponse(
            request.params.sessionId,
            request.params.response,
          );
          return createDaemonSuccessResponse(
            request.requestId,
            "pi.extension_ui_response",
            result,
          );
        }

        case "timeline.get_turns": {
          const timeline = await timelineTracker.getTurns(request.params.sessionId);
          return createDaemonSuccessResponse(request.requestId, "timeline.get_turns", {
            timeline,
          });
        }

        case "timeline.get_file_diff": {
          const diff = await timelineTracker.getFileDiff(request.params);
          return createDaemonSuccessResponse(request.requestId, "timeline.get_file_diff", {
            diff,
          });
        }

        case "timeline.get_git_status": {
          const status = await timelineTracker.getGitStatus(request.params.cwd);
          return createDaemonSuccessResponse(request.requestId, "timeline.get_git_status", {
            status,
          });
        }

        case "git.revert": {
          const result = await timelineTracker.revert(request.params.target);
          return createDaemonSuccessResponse(request.requestId, "git.revert", result);
        }

        case "git.checkout": {
          const result = await timelineTracker.checkout(request.params);
          return createDaemonSuccessResponse(request.requestId, "git.checkout", result);
        }

        case "sessions.rename": {
          const result = await sessionOps.renameSession(request.params);
          logBuffer.info("sessions", `Renamed session ${result.sessionPath} -> "${result.name}"`);
          return createDaemonSuccessResponse(request.requestId, "sessions.rename", result);
        }

        case "sessions.delete": {
          const result = await sessionOps.deleteSessions(request.params);
          logBuffer.info(
            "sessions",
            `Moved ${result.count} session(s) to trash (${result.trashToken})`,
          );
          return createDaemonSuccessResponse(request.requestId, "sessions.delete", result);
        }

        case "sessions.restore": {
          const result = await sessionOps.restoreSessions(request.params);
          logBuffer.info(
            "sessions",
            `Restored ${result.count} session(s) from trash (${request.params.trashToken})`,
          );
          return createDaemonSuccessResponse(request.requestId, "sessions.restore", result);
        }

        case "sessions.update_meta": {
          const result = await sessionOps.updateSessionMeta(request.params);
          return createDaemonSuccessResponse(request.requestId, "sessions.update_meta", result);
        }

        case "sessions.export_markdown": {
          const result = await sessionOps.exportMarkdown(request.params);
          return createDaemonSuccessResponse(
            request.requestId,
            "sessions.export_markdown",
            result,
          );
        }

        case "projects.add": {
          const result = await sessionIndexer.addProject(request.params);
          logBuffer.info("projects", `Added project workspace ${result.project.cwd}`);
          return createDaemonSuccessResponse(request.requestId, "projects.add", result);
        }

        case "projects.remove": {
          const result = await sessionIndexer.removeProject(request.params);
          logBuffer.info("projects", `Removed project workspace ${result.cwd} (removed=${result.removed})`);
          return createDaemonSuccessResponse(request.requestId, "projects.remove", result);
        }

        case "projects.update_meta": {
          const result = await sessionIndexer.updateProjectMeta(request.params);
          return createDaemonSuccessResponse(request.requestId, "projects.update_meta", result);
        }

        case "workspace.list_files": {
          const result = await listWorkspaceFiles(request.params);
          return createDaemonSuccessResponse(request.requestId, "workspace.list_files", result);
        }

        case "workspace.read_file": {
          const result = await readWorkspaceFile(request.params);
          return createDaemonSuccessResponse(request.requestId, "workspace.read_file", result);
        }

        case "workspace.git_branches": {
          const result = await getWorkspaceGitBranches(request.params);
          return createDaemonSuccessResponse(request.requestId, "workspace.git_branches", result);
        }

        case "settings.get": {
          const result = await desktopStore.getSettings();
          return createDaemonSuccessResponse(request.requestId, "settings.get", result);
        }

        case "settings.update": {
          const settings = await desktopStore.updateSettings(request.params.patch);
          broadcast(createDaemonEvent("settings.updated", { settings }));
          return createDaemonSuccessResponse(request.requestId, "settings.update", { settings });
        }

        case "pi.resources": {
          const result = await inspectPiResources(agentDir, request.params.cwd);
          return createDaemonSuccessResponse(request.requestId, "pi.resources", result);
        }

        case "daemon.logs": {
          const entries = logBuffer.getEntries(request.params.limit);
          return createDaemonSuccessResponse(request.requestId, "daemon.logs", { entries });
        }
      }
    } catch (err) {
      if (isDaemonError(err)) {
        logBuffer.warn("rpc-method", `${request.method} failed (${err.code}): ${err.message}`);
        return createDaemonErrorResponse(
          request.requestId,
          request.method,
          err.code,
          err.message,
          err.details,
        );
      }
      const message = err instanceof Error ? err.message : String(err);
      logBuffer.error("rpc-method", `${request.method} internal error: ${message}`);
      return createDaemonErrorResponse(
        request.requestId,
        request.method,
        "INTERNAL_ERROR",
        message,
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
    const clientId = `client-${++clientSeq}`;
    clients.set(clientId, ws);
    logBuffer.info("ws", `Client connected: ${clientId} (total=${clients.size})`);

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

      void handleRequest(clientId, parsed.value).then((response) => {
        sendJson(ws, response);
      });
    });

    ws.on("close", () => {
      clients.delete(clientId);
      sessionManager.removeClient(clientId);
      logBuffer.info("ws", `Client disconnected: ${clientId} (total=${clients.size})`);
    });
  });

  const start = async (): Promise<{ host: string; port: number }> => {
    if (detectedPiVersion === undefined && options.piBinPath === undefined) {
      void detectPiVersion(piBinPath).then((ver) => {
        if (ver) detectedPiVersion = ver;
      });
    }

    if (watchSessions) {
      await sessionIndexer.startWatching();
    }

    return new Promise((resolvePromise, rejectPromise) => {
      const onError = (err: Error) => {
        server.off("listening", onListening);
        logBuffer.error("daemon", `Server failed to start: ${err.message}`);
        rejectPromise(err);
      };
      const onListening = () => {
        server.off("error", onError);
        const addr = server.address();
        if (addr && typeof addr === "object") {
          boundPort = addr.port;
        }
        logBuffer.info(
          "daemon",
          `Daemon started on http://${host}:${boundPort} (agentDir=${agentDir})`,
        );
        resolvePromise({ host, port: boundPort });
      };

      server.once("error", onError);
      server.once("listening", onListening);
      server.listen(boundPort, host);
    });
  };

  const stop = async (): Promise<void> => {
    logBuffer.info("daemon", "Daemon stopping...");
    sessionIndexer.stopWatching();
    await sessionManager.closeAll();

    await new Promise<void>((resolvePromise, rejectPromise) => {
      for (const client of clients.values()) {
        client.close(1001, "Daemon shutting down");
      }
      clients.clear();
      wss.close(() => {
        server.close((err) => {
          if (err) rejectPromise(err);
          else resolvePromise();
        });
      });
    });
  };

  return {
    server,
    wss,
    start,
    stop,
    getInfo,
    broadcast,
  };
}
