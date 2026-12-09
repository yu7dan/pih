import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import {
  isRpcExtensionUIResponse,
  type DaemonMethodMap,
  type LiveSessionDescriptor,
  type PiRpcEvent,
  type RpcCommandPayload,
  type RpcExtensionUIDialogRequest,
  type RpcExtensionUIRequest,
  type RpcExtensionUIResponse,
  type RpcResponse,
  type SessionLifecycleReason,
} from "@pi-desktop/shared";
import { DaemonError } from "../errors.js";
import { PiRpcProcess } from "./pi-process.js";

export interface PiSessionManagerOptions {
  piBinPath: string;
  agentDir: string;
  sessionsDir: string;
  commandTimeoutMs?: number;
  shutdownGraceMs?: number;
}

export interface PiSessionManagerHooks {
  onLifecycle: (
    descriptor: LiveSessionDescriptor,
    reason: SessionLifecycleReason,
    targetClientId?: string,
  ) => void;
  onPiEvent: (sessionId: string, event: PiRpcEvent, subscriberIds: ReadonlySet<string>) => void;
  onExtensionUIRequest: (
    sessionId: string,
    request: RpcExtensionUIRequest,
    subscriberIds: ReadonlySet<string>,
  ) => void;
  onReplayPendingUiDialogs: (
    clientId: string,
    sessionId: string,
    requests: RpcExtensionUIDialogRequest[],
  ) => void;
  onStderr: (sessionId: string, chunk: string, subscriberIds: ReadonlySet<string>) => void;
  onTreeUpdated: (
    info: { sessionId: string; sessionPath?: string; leafId: string | null; entryCount: number },
    subscriberIds: ReadonlySet<string>,
  ) => void;
  onProcessExit: (
    info: {
      sessionId: string;
      exitCode: number | null;
      signal: string | null;
      unexpected: boolean;
      stderrTail?: string;
    },
    subscriberIds: ReadonlySet<string>,
  ) => void;
  onSessionAttached?: (sessionId: string, cwd: string) => void;
  onSessionClosed?: (sessionId: string) => void;
}

interface ManagedSession {
  process: PiRpcProcess;
  subscribers: Set<string>;
}

function normalizePathSafe(p: string): string {
  return resolve(p);
}

export class PiSessionManager {
  private readonly options: PiSessionManagerOptions;
  private readonly hooks: PiSessionManagerHooks;
  private readonly sessions = new Map<string, ManagedSession>();
  private readonly pendingAttachesByPath = new Map<string, Promise<ManagedSession>>();

  constructor(options: PiSessionManagerOptions, hooks: PiSessionManagerHooks) {
    this.options = options;
    this.hooks = hooks;
  }

  get activeCount(): number {
    let count = 0;
    for (const entry of this.sessions.values()) {
      if (entry.process.isRunning) count += 1;
    }
    return count;
  }

  listLive(): LiveSessionDescriptor[] {
    const result: LiveSessionDescriptor[] = [];
    for (const entry of this.sessions.values()) {
      if (entry.process.isRunning) {
        result.push(entry.process.getDescriptor());
      }
    }
    return result;
  }

  getLiveSession(sessionId: string): LiveSessionDescriptor | undefined {
    const entry = this.sessions.get(sessionId);
    return entry?.process.getDescriptor();
  }

  getSubscribers(sessionId: string): ReadonlySet<string> {
    return this.sessions.get(sessionId)?.subscribers ?? new Set();
  }

  async attach(
    clientId: string,
    params: DaemonMethodMap["sessions.attach"]["params"],
  ): Promise<DaemonMethodMap["sessions.attach"]["result"]> {
    if (typeof params.cwd !== "string" || params.cwd.trim().length === 0) {
      throw new DaemonError("INVALID_PARAMS", "sessions.attach requires a non-empty 'cwd' string");
    }

    const cwd = normalizePathSafe(params.cwd);
    const normalizedSessionPath = params.sessionPath ? normalizePathSafe(params.sessionPath) : undefined;
    const mode = params.mode ?? (normalizedSessionPath ? "resume" : "new");

    // 1. Reuse by explicit daemon sessionId handle.
    if (params.sessionId) {
      const existing = this.sessions.get(params.sessionId);
      if (existing && existing.process.isRunning) {
        return this.subscribeAndReturn(clientId, existing, true);
      }
    }

    // 2. Reuse by normalized sessionPath (avoid spawning duplicate Pi processes for the same JSONL file).
    if (normalizedSessionPath && mode !== "ephemeral") {
      const existingByPath = this.findActiveBySessionPath(normalizedSessionPath);
      if (existingByPath) {
        return this.subscribeAndReturn(clientId, existingByPath, true);
      }

      const inFlight = this.pendingAttachesByPath.get(normalizedSessionPath);
      if (inFlight) {
        const resolved = await inFlight;
        return this.subscribeAndReturn(clientId, resolved, true);
      }
    }

    // 3. Spawn a new Pi RPC subprocess.
    const sessionId = `sess-${randomUUID().slice(0, 12)}`;
    const spawnPromise = this.spawnManagedSession({
      sessionId,
      cwd,
      mode,
      sessionPath: normalizedSessionPath,
      provider: params.provider,
      model: params.model,
      name: params.name,
      extraArgs: params.extraArgs,
    });

    if (normalizedSessionPath && mode !== "ephemeral") {
      this.pendingAttachesByPath.set(normalizedSessionPath, spawnPromise);
    }

    try {
      const managed = await spawnPromise;
      return this.subscribeAndReturn(clientId, managed, false);
    } finally {
      if (normalizedSessionPath && mode !== "ephemeral") {
        this.pendingAttachesByPath.delete(normalizedSessionPath);
      }
    }
  }

  detach(clientId: string, sessionId: string): DaemonMethodMap["sessions.detach"]["result"] {
    if (typeof sessionId !== "string" || sessionId.length === 0) {
      throw new DaemonError("INVALID_PARAMS", "sessions.detach requires a non-empty 'sessionId'");
    }

    const managed = this.sessions.get(sessionId);
    if (!managed) {
      throw new DaemonError("SESSION_NOT_FOUND", `No live session with id '${sessionId}'`);
    }

    const detached = managed.subscribers.delete(clientId);
    this.hooks.onLifecycle(managed.process.getDescriptor(), "detached", clientId);
    return { detached };
  }

  async close(
    sessionId: string,
    force = false,
  ): Promise<DaemonMethodMap["sessions.close"]["result"]> {
    if (typeof sessionId !== "string" || sessionId.length === 0) {
      throw new DaemonError("INVALID_PARAMS", "sessions.close requires a non-empty 'sessionId'");
    }

    const managed = this.sessions.get(sessionId);
    if (!managed) {
      throw new DaemonError("SESSION_NOT_FOUND", `No live session with id '${sessionId}'`);
    }

    await managed.process.close(force);
    this.sessions.delete(sessionId);
    this.hooks.onSessionClosed?.(sessionId);
    return { closed: true };
  }

  hasLiveBySessionPath(sessionPath: string): boolean {
    const normalized = normalizePathSafe(sessionPath);
    return this.findActiveBySessionPath(normalized) !== undefined;
  }

  async closeBySessionPath(sessionPath: string, force = false): Promise<boolean> {
    const normalized = normalizePathSafe(sessionPath);
    const matchingIds: string[] = [];
    for (const [id, managed] of this.sessions.entries()) {
      if (!managed.process.isRunning) continue;
      const currentPath = managed.process.currentSessionPath;
      if (currentPath && normalizePathSafe(currentPath) === normalized) {
        matchingIds.push(id);
      }
    }
    if (matchingIds.length === 0) return false;
    for (const id of matchingIds) {
      await this.close(id, force).catch(() => {});
    }
    return true;
  }

  async sendCommand(
    sessionId: string,
    command: RpcCommandPayload,
  ): Promise<DaemonMethodMap["pi.command"]["result"]> {
    if (typeof sessionId !== "string" || sessionId.length === 0) {
      throw new DaemonError("INVALID_PARAMS", "pi.command requires a non-empty 'sessionId'");
    }
    if (!command || typeof command !== "object" || typeof command.type !== "string") {
      throw new DaemonError("INVALID_PARAMS", "pi.command requires a valid 'command' object with 'type'");
    }

    const managed = this.sessions.get(sessionId);
    if (!managed) {
      throw new DaemonError("SESSION_NOT_FOUND", `No live session with id '${sessionId}'`);
    }
    if (!managed.process.isRunning) {
      throw new DaemonError("PI_NOT_RUNNING", `Pi process for session '${sessionId}' has exited`);
    }

    const response: RpcResponse = await managed.process.sendCommand(command);
    return { sessionId, response };
  }

  sendExtensionUIResponse(
    sessionId: string,
    response: RpcExtensionUIResponse,
  ): DaemonMethodMap["pi.extension_ui_response"]["result"] {
    if (typeof sessionId !== "string" || sessionId.length === 0) {
      throw new DaemonError(
        "INVALID_PARAMS",
        "pi.extension_ui_response requires a non-empty 'sessionId'",
      );
    }
    if (!isRpcExtensionUIResponse(response)) {
      throw new DaemonError(
        "INVALID_PARAMS",
        "pi.extension_ui_response requires a valid RpcExtensionUIResponse payload",
      );
    }

    const managed = this.sessions.get(sessionId);
    if (!managed) {
      throw new DaemonError("SESSION_NOT_FOUND", `No live session with id '${sessionId}'`);
    }
    if (!managed.process.isRunning) {
      throw new DaemonError("PI_NOT_RUNNING", `Pi process for session '${sessionId}' has exited`);
    }

    managed.process.sendExtensionUIResponse(response);
    return { forwarded: true };
  }

  /**
   * Remove a disconnected WebSocket client from all session subscriber sets without killing Pi processes.
   */
  removeClient(clientId: string): void {
    for (const managed of this.sessions.values()) {
      managed.subscribers.delete(clientId);
    }
  }

  /**
   * Gracefully terminate all managed Pi subprocesses (called on daemon shutdown).
   */
  async closeAll(): Promise<void> {
    const entries = Array.from(this.sessions.values());
    await Promise.allSettled(entries.map((entry) => entry.process.close(false)));
    this.sessions.clear();
  }

  private findActiveBySessionPath(normalizedPath: string): ManagedSession | undefined {
    for (const managed of this.sessions.values()) {
      if (!managed.process.isRunning) continue;
      const currentPath = managed.process.currentSessionPath;
      if (currentPath && normalizePathSafe(currentPath) === normalizedPath) {
        return managed;
      }
    }
    return undefined;
  }

  private subscribeAndReturn(
    clientId: string,
    managed: ManagedSession,
    reused: boolean,
  ): DaemonMethodMap["sessions.attach"]["result"] {
    managed.subscribers.add(clientId);
    const descriptor = managed.process.getDescriptor();
    this.hooks.onLifecycle(descriptor, reused ? "attached" : "started");

    // Replay any active blocking Extension UI dialogs to the attaching client.
    const pendingDialogs = managed.process.getPendingUiDialogs();
    if (pendingDialogs.length > 0) {
      this.hooks.onReplayPendingUiDialogs(clientId, descriptor.sessionId, pendingDialogs);
    }

    return { session: descriptor, reused };
  }

  private async spawnManagedSession(opts: {
    sessionId: string;
    cwd: string;
    mode: "new" | "resume" | "ephemeral";
    sessionPath?: string;
    provider?: string;
    model?: string;
    name?: string;
    extraArgs?: string[];
  }): Promise<ManagedSession> {
    const subscribers = new Set<string>();

    const proc = new PiRpcProcess(
      {
        sessionId: opts.sessionId,
        cwd: opts.cwd,
        piBinPath: this.options.piBinPath,
        mode: opts.mode,
        sessionPath: opts.sessionPath,
        agentDir: this.options.agentDir,
        sessionsDir: this.options.sessionsDir,
        provider: opts.provider,
        model: opts.model,
        name: opts.name,
        extraArgs: opts.extraArgs,
        commandTimeoutMs: this.options.commandTimeoutMs,
        shutdownGraceMs: this.options.shutdownGraceMs,
      },
      {
        onLifecycle: (descriptor, reason) => {
          this.hooks.onLifecycle(descriptor, reason);
        },
        onPiEvent: (sessionId, event) => {
          this.hooks.onPiEvent(sessionId, event, subscribers);
        },
        onExtensionUIRequest: (sessionId, request) => {
          this.hooks.onExtensionUIRequest(sessionId, request, subscribers);
        },
        onStderr: (sessionId, chunk) => {
          this.hooks.onStderr(sessionId, chunk, subscribers);
        },
        onTreeUpdated: (info) => {
          this.hooks.onTreeUpdated(info, subscribers);
        },
        onProcessExit: (info) => {
          this.hooks.onProcessExit(info, subscribers);
          // Remove exited process from active pool so live counts stay accurate.
          this.sessions.delete(info.sessionId);
        },
      },
    );

    const managed: ManagedSession = { process: proc, subscribers };
    this.sessions.set(opts.sessionId, managed);

    try {
      await proc.start();
    } catch (err) {
      this.sessions.delete(opts.sessionId);
      throw err;
    }

    this.hooks.onSessionAttached?.(opts.sessionId, opts.cwd);
    return managed;
  }
}
