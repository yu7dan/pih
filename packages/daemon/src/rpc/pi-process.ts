import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { StringDecoder } from "node:string_decoder";
import {
  isPiRpcEvent,
  isRpcExtensionUIDialogRequest,
  isRpcExtensionUIRequest,
  isRpcResponse,
  serializeJsonlRecord,
  splitJsonlBuffer,
  type LiveSessionDescriptor,
  type LiveSessionStatus,
  type PiModel,
  type PiRpcEvent,
  type RpcCommandPayload,
  type RpcExtensionUIDialogRequest,
  type RpcExtensionUIRequest,
  type RpcExtensionUIResponse,
  type RpcResponse,
  type RpcSessionState,
  type SessionLifecycleReason,
  type ThinkingLevel,
} from "@pi-desktop/shared";
import { DaemonError } from "../errors.js";

const STDERR_TAIL_MAX_CHARS = 8192;
const DEFAULT_COMMAND_TIMEOUT_MS = 120_000;
const LONG_COMMAND_TIMEOUT_MS = 600_000;
const DEFAULT_SHUTDOWN_GRACE_MS = 5_000;

export interface PiRpcProcessOptions {
  sessionId: string;
  cwd: string;
  piBinPath: string;
  mode: "new" | "resume" | "ephemeral";
  sessionPath?: string;
  agentDir?: string;
  sessionsDir?: string;
  provider?: string;
  model?: string;
  name?: string;
  extraArgs?: string[];
  commandTimeoutMs?: number;
  shutdownGraceMs?: number;
}

export interface PiRpcProcessCallbacks {
  onLifecycle: (descriptor: LiveSessionDescriptor, reason: SessionLifecycleReason) => void;
  onPiEvent: (sessionId: string, event: PiRpcEvent) => void;
  onExtensionUIRequest: (sessionId: string, request: RpcExtensionUIRequest) => void;
  onStderr: (sessionId: string, chunk: string) => void;
  onTreeUpdated: (info: {
    sessionId: string;
    sessionPath?: string;
    leafId: string | null;
    entryCount: number;
  }) => void;
  onProcessExit: (info: {
    sessionId: string;
    exitCode: number | null;
    signal: string | null;
    unexpected: boolean;
    stderrTail?: string;
  }) => void;
}

interface PendingCommand {
  id: string;
  command: RpcCommandPayload;
  resolve: (response: RpcResponse) => void;
  reject: (err: Error) => void;
  timer: NodeJS.Timeout;
}

interface PendingUiDialog {
  request: RpcExtensionUIDialogRequest;
  timeoutTimer?: NodeJS.Timeout;
}

function buildPiArgs(options: PiRpcProcessOptions): string[] {
  const args: string[] = ["--mode", "rpc"];

  if (options.mode === "ephemeral") {
    args.push("--no-session");
  } else if (options.mode === "resume" && options.sessionPath) {
    args.push("--session", options.sessionPath);
  }

  if (options.provider && options.model) {
    args.push("--provider", options.provider, "--model", options.model);
  } else if (options.model) {
    args.push("--model", options.model);
  }

  if (options.name) {
    args.push("--name", options.name);
  }

  if (options.extraArgs && options.extraArgs.length > 0) {
    args.push(...options.extraArgs);
  }

  return args;
}

export class PiRpcProcess {
  readonly sessionId: string;
  readonly cwd: string;

  private readonly options: PiRpcProcessOptions;
  private readonly callbacks: PiRpcProcessCallbacks;
  private readonly commandTimeoutMs: number;
  private readonly shutdownGraceMs: number;

  private child: ChildProcessWithoutNullStreams | null = null;
  private readonly stdoutDecoder = new StringDecoder("utf8");
  private readonly stderrDecoder = new StringDecoder("utf8");
  private stdoutBuffer = "";
  private stderrTail = "";

  private stdinQueue: string[] = [];
  private stdinDraining = false;

  private rpcSeq = 0;
  private readonly pendingCommands = new Map<string, PendingCommand>();
  private readonly pendingUiDialogs = new Map<string, PendingUiDialog>();

  private started = false;
  private closing = false;
  private exited = false;
  private closePromise: Promise<void> | null = null;

  private piSessionId: string | undefined;
  private sessionPath: string | undefined;
  private startedAt: string;
  private lastActivityAt: string;
  private isStreaming = false;
  private isCompacting = false;
  private isRetrying = false;
  private model: PiModel | undefined;
  private thinkingLevel: ThinkingLevel | undefined;
  private sessionName: string | undefined;
  private exitCode: number | null | undefined;
  private exitSignal: string | null | undefined;
  private lastError: string | undefined;
  private status: LiveSessionStatus = "starting";

  private leafId: string | null = null;
  private entryCount = 0;

  constructor(options: PiRpcProcessOptions, callbacks: PiRpcProcessCallbacks) {
    this.sessionId = options.sessionId;
    this.cwd = options.cwd;
    this.options = options;
    this.callbacks = callbacks;
    this.commandTimeoutMs = options.commandTimeoutMs ?? DEFAULT_COMMAND_TIMEOUT_MS;
    this.shutdownGraceMs = options.shutdownGraceMs ?? DEFAULT_SHUTDOWN_GRACE_MS;
    this.sessionPath = options.sessionPath;
    this.sessionName = options.name;
    const now = new Date().toISOString();
    this.startedAt = now;
    this.lastActivityAt = now;
  }

  get isRunning(): boolean {
    return this.child !== null && !this.exited;
  }

  get currentSessionPath(): string | undefined {
    return this.sessionPath;
  }

  get currentPiSessionId(): string | undefined {
    return this.piSessionId;
  }

  getPendingUiDialogs(): RpcExtensionUIDialogRequest[] {
    return Array.from(this.pendingUiDialogs.values(), (entry) => entry.request);
  }

  getDescriptor(): LiveSessionDescriptor {
    const desc: LiveSessionDescriptor = {
      sessionId: this.sessionId,
      cwd: this.cwd,
      status: this.status,
      startedAt: this.startedAt,
      lastActivityAt: this.lastActivityAt,
      isStreaming: this.isStreaming,
      isCompacting: this.isCompacting,
      pendingUiRequestCount: this.pendingUiDialogs.size,
    };
    if (this.piSessionId !== undefined) desc.piSessionId = this.piSessionId;
    if (this.sessionPath !== undefined) desc.sessionPath = this.sessionPath;
    if (this.child?.pid !== undefined) desc.pid = this.child.pid;
    if (this.model !== undefined) desc.model = this.model;
    if (this.thinkingLevel !== undefined) desc.thinkingLevel = this.thinkingLevel;
    if (this.sessionName !== undefined) desc.sessionName = this.sessionName;
    if (this.exitCode !== undefined) desc.exitCode = this.exitCode;
    if (this.exitSignal !== undefined) desc.exitSignal = this.exitSignal;
    if (this.lastError !== undefined) desc.lastError = this.lastError;
    return desc;
  }

  /**
   * Spawn the `pi --mode rpc` subprocess and probe initial state.
   */
  async start(): Promise<LiveSessionDescriptor> {
    const args = buildPiArgs(this.options);
    const env: NodeJS.ProcessEnv = { ...process.env };
    if (this.options.agentDir) {
      env.PI_CODING_AGENT_DIR = this.options.agentDir;
    }
    if (this.options.sessionsDir) {
      env.PI_CODING_AGENT_SESSION_DIR = this.options.sessionsDir;
    }

    let child: ChildProcessWithoutNullStreams;
    try {
      child = spawn(this.options.piBinPath, args, {
        cwd: this.cwd,
        env,
        stdio: ["pipe", "pipe", "pipe"],
        windowsHide: true,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.status = "error";
      this.lastError = msg;
      this.exited = true;
      throw new DaemonError("PI_SPAWN_FAILED", `Failed to spawn Pi binary '${this.options.piBinPath}': ${msg}`);
    }

    this.child = child;

    await new Promise<void>((resolve, reject) => {
      const onSpawn = () => {
        child.off("error", onError);
        resolve();
      };
      const onError = (err: Error) => {
        child.off("spawn", onSpawn);
        this.status = "error";
        this.lastError = err.message;
        this.exited = true;
        reject(
          new DaemonError(
            "PI_SPAWN_FAILED",
            `Failed to spawn Pi binary '${this.options.piBinPath}': ${err.message}`,
            { cwd: this.cwd, piBinPath: this.options.piBinPath },
          ),
        );
      };
      child.once("spawn", onSpawn);
      child.once("error", onError);
    });

    this.attachChildStreams(child);

    // Probe initial state via get_state to populate piSessionId, sessionFile, model, thinkingLevel.
    try {
      const response = await this.sendCommand({ type: "get_state" }, Math.min(this.commandTimeoutMs, 15_000));
      if (response.success && response.command === "get_state") {
        this.applySessionState(response.data);
      }
    } catch (err) {
      // If the child exited during startup probe, fail spawn cleanly with stderr context.
      if (this.exited) {
        const tail = this.stderrTail.trim();
        const detail = tail ? ` (stderr: ${tail.slice(-500)})` : "";
        throw new DaemonError(
          "PI_SPAWN_FAILED",
          `Pi RPC process exited during startup${detail}`,
          { exitCode: this.exitCode ?? null, exitSignal: this.exitSignal ?? null },
        );
      }
      // If the child is still running (e.g., a minimal mock or slow startup), continue as idle.
      this.lastError = err instanceof Error ? err.message : String(err);
    }

    this.started = true;
    this.recomputeStatus(false);
    return this.getDescriptor();
  }

  /**
   * Forward an `RpcCommandPayload` to Pi stdin with a unique correlation ID and await its `RpcResponse`.
   */
  sendCommand(command: RpcCommandPayload, timeoutOverrideMs?: number): Promise<RpcResponse> {
    if (!this.isRunning || !this.child) {
      return Promise.reject(
        new DaemonError("PI_NOT_RUNNING", `Pi RPC process for session '${this.sessionId}' is not running`),
      );
    }

    const id = `rpc-${++this.rpcSeq}`;
    const record = { ...command, id };
    const timeoutMs =
      timeoutOverrideMs ??
      (command.type === "bash" || command.type === "compact"
        ? Math.max(this.commandTimeoutMs, LONG_COMMAND_TIMEOUT_MS)
        : this.commandTimeoutMs);

    return new Promise<RpcResponse>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pendingCommands.delete(id);
        reject(
          new DaemonError(
            "PI_COMMAND_FAILED",
            `Pi RPC command '${command.type}' (id=${id}) timed out after ${timeoutMs}ms`,
            { command: command.type, rpcId: id },
          ),
        );
      }, timeoutMs);

      this.pendingCommands.set(id, { id, command, resolve, reject, timer });

      try {
        this.enqueueStdin(serializeJsonlRecord(record));
      } catch (err) {
        clearTimeout(timer);
        this.pendingCommands.delete(id);
        reject(
          new DaemonError(
            "PI_COMMAND_FAILED",
            `Failed to write RPC command '${command.type}' to Pi stdin: ${err instanceof Error ? err.message : String(err)}`,
          ),
        );
      }
    });
  }

  /**
   * Forward an Extension UI dialog response directly to Pi stdin.
   * Pi does not emit a normal `response` record for `extension_ui_response`.
   */
  sendExtensionUIResponse(response: RpcExtensionUIResponse): void {
    if (!this.isRunning || !this.child) {
      throw new DaemonError(
        "PI_NOT_RUNNING",
        `Pi RPC process for session '${this.sessionId}' is not running`,
      );
    }

    const pending = this.pendingUiDialogs.get(response.id);
    if (pending) {
      if (pending.timeoutTimer) clearTimeout(pending.timeoutTimer);
      this.pendingUiDialogs.delete(response.id);
    }

    this.touchActivity();
    this.enqueueStdin(serializeJsonlRecord(response));
    this.recomputeStatus(true);
  }

  /**
   * Gracefully shut down the Pi RPC subprocess (close stdin EOF + SIGTERM, fallback SIGKILL).
   */
  close(force = false): Promise<void> {
    if (this.exited || !this.child) {
      return Promise.resolve();
    }
    if (this.closePromise) {
      if (force) {
        try {
          this.child.kill("SIGKILL");
        } catch {
          // ignore
        }
      }
      return this.closePromise;
    }

    this.closing = true;
    const child = this.child;

    this.rejectAllPendingCommands(
      new DaemonError("PI_NOT_RUNNING", `Session '${this.sessionId}' is closing`),
    );
    this.clearPendingUiDialogs();

    this.closePromise = new Promise<void>((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        clearTimeout(killTimer);
        resolve();
      };

      child.once("exit", done);

      const graceMs = force ? 300 : this.shutdownGraceMs;
      const killTimer = setTimeout(() => {
        if (!this.exited) {
          try {
            child.kill("SIGKILL");
          } catch {
            // ignore
          }
        }
      }, graceMs);

      try {
        if (!child.stdin.destroyed && child.stdin.writable) {
          child.stdin.end();
        }
      } catch {
        // ignore
      }

      try {
        child.kill("SIGTERM");
      } catch {
        // ignore
      }
    });

    return this.closePromise;
  }

  private attachChildStreams(child: ChildProcessWithoutNullStreams): void {
    child.stdin.on("error", (err: NodeJS.ErrnoException) => {
      // EPIPE during shutdown is expected; surface unexpected write errors as stderr diagnostics.
      if (!this.closing && err.code !== "EPIPE") {
        this.appendStderr(`[daemon stdin error] ${err.message}\n`);
      }
    });

    child.stdin.on("drain", () => {
      this.stdinDraining = false;
      this.flushStdinQueue();
    });

    child.stdout.on("data", (chunk: Buffer) => {
      const decoded = this.stdoutDecoder.write(chunk);
      if (decoded.length === 0) return;
      this.stdoutBuffer += decoded;
      const { lines, remainder } = splitJsonlBuffer(this.stdoutBuffer);
      this.stdoutBuffer = remainder;
      for (const line of lines) {
        this.handleStdoutLine(line);
      }
    });

    child.stdout.on("end", () => {
      const tail = this.stdoutDecoder.end();
      if (tail.length > 0) {
        this.stdoutBuffer += tail;
      }
      const { lines, remainder } = splitJsonlBuffer(this.stdoutBuffer);
      this.stdoutBuffer = "";
      for (const line of lines) {
        this.handleStdoutLine(line);
      }
      const trimmedRemainder = remainder.replace(/\r$/, "");
      if (trimmedRemainder.length > 0) {
        this.handleStdoutLine(trimmedRemainder);
      }
    });

    child.stderr.on("data", (chunk: Buffer) => {
      const text = this.stderrDecoder.write(chunk);
      if (text.length > 0) {
        this.appendStderr(text);
      }
    });

    child.stderr.on("end", () => {
      const tail = this.stderrDecoder.end();
      if (tail.length > 0) {
        this.appendStderr(tail);
      }
    });

    child.on("error", (err: Error) => {
      this.lastError = err.message;
      this.appendStderr(`[daemon child error] ${err.message}\n`);
    });

    child.on("exit", (code: number | null, signal: NodeJS.Signals | null) => {
      this.exited = true;
      this.exitCode = code;
      this.exitSignal = signal;
      this.isStreaming = false;
      this.isCompacting = false;
      this.isRetrying = false;
      this.clearPendingUiDialogs();

      const unexpected = !this.closing;
      if (unexpected && code !== 0) {
        this.status = "error";
        this.lastError =
          this.lastError ??
          `Pi process exited unexpectedly (code=${String(code)}, signal=${String(signal)})`;
      } else {
        this.status = "exited";
      }
      this.touchActivity();

      this.rejectAllPendingCommands(
        new DaemonError(
          "PI_NOT_RUNNING",
          `Pi RPC process exited (code=${String(code)}, signal=${String(signal)})`,
          { exitCode: code, signal },
        ),
      );

      const stderrTail = this.stderrTail.trim();
      this.callbacks.onProcessExit({
        sessionId: this.sessionId,
        exitCode: code,
        signal,
        unexpected,
        stderrTail: stderrTail.length > 0 ? stderrTail : undefined,
      });

      this.callbacks.onLifecycle(
        this.getDescriptor(),
        this.closing ? "closed" : this.status === "error" ? "error" : "exited",
      );
    });
  }

  private enqueueStdin(serialized: string): void {
    if (!this.child || this.child.stdin.destroyed || !this.child.stdin.writable) {
      throw new Error("Pi stdin is not writable");
    }
    this.stdinQueue.push(serialized);
    this.flushStdinQueue();
  }

  private flushStdinQueue(): void {
    if (this.stdinDraining || !this.child) return;
    const stdin = this.child.stdin;
    while (this.stdinQueue.length > 0) {
      if (stdin.destroyed || !stdin.writable) {
        this.stdinQueue.length = 0;
        return;
      }
      const next = this.stdinQueue.shift()!;
      const ok = stdin.write(next, "utf8");
      if (!ok) {
        this.stdinDraining = true;
        return;
      }
    }
  }

  private appendStderr(chunk: string): void {
    this.stderrTail += chunk;
    if (this.stderrTail.length > STDERR_TAIL_MAX_CHARS) {
      this.stderrTail = this.stderrTail.slice(-STDERR_TAIL_MAX_CHARS);
    }
    this.callbacks.onStderr(this.sessionId, chunk);
  }

  private handleStdoutLine(line: string): void {
    let parsed: unknown;
    try {
      parsed = JSON.parse(line);
    } catch {
      // Non-JSON output on stdout should never crash the daemon; surface as stderr diagnostic.
      this.appendStderr(`[daemon stdout parse warning] ${line}\n`);
      return;
    }

    this.touchActivity();

    if (isRpcResponse(parsed)) {
      this.handleRpcResponse(parsed);
      return;
    }

    if (isRpcExtensionUIRequest(parsed)) {
      this.handleExtensionUIRequest(parsed);
      return;
    }

    if (isPiRpcEvent(parsed)) {
      this.handlePiRpcEvent(parsed);
      return;
    }

    // Forward-compatibility: unknown stdout JSON object — surface diagnostic rather than crash.
    this.appendStderr(`[daemon unknown stdout record] ${line}\n`);
  }

  private handleRpcResponse(response: RpcResponse): void {
    if (response.id) {
      const pending = this.pendingCommands.get(response.id);
      if (pending) {
        clearTimeout(pending.timer);
        this.pendingCommands.delete(response.id);
        this.observeCommandResponse(pending.command, response);
        pending.resolve(response);
        return;
      }
    }

    // Parse error from Pi has no `id` and command === "parse".
    if (!response.success && response.command === "parse" && !response.id) {
      const firstKey = this.pendingCommands.keys().next().value;
      if (firstKey !== undefined) {
        const pending = this.pendingCommands.get(firstKey);
        if (pending) {
          clearTimeout(pending.timer);
          this.pendingCommands.delete(firstKey);
          pending.resolve(response);
          return;
        }
      }
      this.appendStderr(`[pi rpc parse error] ${response.error}\n`);
    }
  }

  private observeCommandResponse(command: RpcCommandPayload, response: RpcResponse): void {
    if (!response.success) return;

    let metadataChanged = false;

    switch (response.command) {
      case "get_state":
        metadataChanged = this.applySessionState(response.data);
        break;
      case "set_model":
        this.model = response.data;
        metadataChanged = true;
        break;
      case "cycle_model":
        if (response.data) {
          this.model = response.data.model;
          this.thinkingLevel = response.data.thinkingLevel;
          metadataChanged = true;
        }
        break;
      case "set_thinking_level":
        if (command.type === "set_thinking_level") {
          this.thinkingLevel = command.level;
          metadataChanged = true;
        }
        break;
      case "cycle_thinking_level":
        if (response.data) {
          this.thinkingLevel = response.data.level;
          metadataChanged = true;
        }
        break;
      case "set_session_name":
        if (command.type === "set_session_name") {
          this.sessionName = command.name;
          metadataChanged = true;
        }
        break;
      case "switch_session":
      case "new_session":
      case "fork":
      case "clone":
        if (!response.data.cancelled) {
          void this.refreshState();
        }
        break;
      default:
        break;
    }

    if (metadataChanged && this.started) {
      this.recomputeStatus(true, true);
    }
  }

  private applySessionState(state: RpcSessionState): boolean {
    let changed = false;
    if (state.sessionId && state.sessionId !== this.piSessionId) {
      this.piSessionId = state.sessionId;
      changed = true;
    }
    if (state.sessionFile !== this.sessionPath) {
      this.sessionPath = state.sessionFile;
      changed = true;
    }
    if (state.model !== undefined && state.model.id !== this.model?.id) {
      this.model = state.model;
      changed = true;
    }
    if (state.thinkingLevel !== this.thinkingLevel) {
      this.thinkingLevel = state.thinkingLevel;
      changed = true;
    }
    if (state.sessionName !== this.sessionName) {
      this.sessionName = state.sessionName;
      changed = true;
    }
    if (state.isStreaming !== this.isStreaming) {
      this.isStreaming = state.isStreaming;
      changed = true;
    }
    if (state.isCompacting !== this.isCompacting) {
      this.isCompacting = state.isCompacting;
      changed = true;
    }
    return changed;
  }

  private async refreshState(): Promise<void> {
    if (!this.isRunning) return;
    try {
      const response = await this.sendCommand({ type: "get_state" }, 10_000);
      if (response.success && response.command === "get_state") {
        const changed = this.applySessionState(response.data);
        if (changed) {
          this.recomputeStatus(true, true);
        }
      }
    } catch {
      // Best-effort refresh; ignore if process closed mid-refresh.
    }
  }

  private handleExtensionUIRequest(request: RpcExtensionUIRequest): void {
    if (isRpcExtensionUIDialogRequest(request)) {
      const existing = this.pendingUiDialogs.get(request.id);
      if (existing?.timeoutTimer) {
        clearTimeout(existing.timeoutTimer);
      }

      let timeoutTimer: NodeJS.Timeout | undefined;
      if (
        "timeout" in request &&
        typeof request.timeout === "number" &&
        Number.isFinite(request.timeout) &&
        request.timeout > 0
      ) {
        // Pi auto-resolves dialogs server-side on expiry without emitting a cancel event.
        // Clean up our pending tracker shortly after timeout so status never gets stuck in waiting_ui.
        timeoutTimer = setTimeout(() => {
          if (this.pendingUiDialogs.delete(request.id)) {
            this.recomputeStatus(true, true);
          }
        }, request.timeout + 300);
      }

      this.pendingUiDialogs.set(request.id, { request, timeoutTimer });
      this.recomputeStatus(true, true);
    }

    this.callbacks.onExtensionUIRequest(this.sessionId, request);
  }

  private handlePiRpcEvent(event: PiRpcEvent): void {
    let forceEmit = false;

    switch (event.type) {
      case "agent_start":
        this.isStreaming = true;
        this.isRetrying = false;
        break;
      case "agent_end":
        if (event.willRetry) {
          this.isRetrying = true;
        }
        break;
      case "agent_settled":
        this.isStreaming = false;
        this.isCompacting = false;
        this.isRetrying = false;
        break;
      case "compaction_start":
        this.isCompacting = true;
        break;
      case "compaction_end":
        this.isCompacting = false;
        if (event.willRetry) {
          this.isRetrying = true;
        }
        break;
      case "auto_retry_start":
        this.isRetrying = true;
        break;
      case "auto_retry_end":
        this.isRetrying = false;
        break;
      case "summarization_retry_scheduled":
      case "summarization_retry_attempt_start":
        this.isRetrying = true;
        break;
      case "summarization_retry_finished":
        this.isRetrying = false;
        break;
      case "session_info_changed":
        if (this.sessionName !== event.name) {
          this.sessionName = event.name;
          forceEmit = true;
        }
        break;
      case "thinking_level_changed":
        if (this.thinkingLevel !== event.level) {
          this.thinkingLevel = event.level;
          forceEmit = true;
        }
        break;
      case "entry_appended":
        this.leafId = event.entry.id;
        this.entryCount += 1;
        if (event.entry.type === "session_info" && event.entry.name !== this.sessionName) {
          this.sessionName = event.entry.name;
          forceEmit = true;
        }
        this.callbacks.onTreeUpdated({
          sessionId: this.sessionId,
          sessionPath: this.sessionPath,
          leafId: this.leafId,
          entryCount: this.entryCount,
        });
        break;
      default:
        break;
    }

    this.recomputeStatus(true, forceEmit);
    this.callbacks.onPiEvent(this.sessionId, event);
  }

  private recomputeStatus(emitIfChanged: boolean, forceEmit = false): void {
    if (this.exited) return;

    const prevStatus = this.status;
    let nextStatus: LiveSessionStatus;

    if (!this.started) {
      nextStatus = "starting";
    } else if (this.pendingUiDialogs.size > 0) {
      nextStatus = "waiting_ui";
    } else if (this.isCompacting) {
      nextStatus = "compacting";
    } else if (this.isRetrying) {
      nextStatus = "retrying";
    } else if (this.isStreaming) {
      nextStatus = "streaming";
    } else {
      nextStatus = "idle";
    }

    this.status = nextStatus;

    if (emitIfChanged && (nextStatus !== prevStatus || forceEmit)) {
      this.callbacks.onLifecycle(this.getDescriptor(), "state_changed");
    }
  }

  private rejectAllPendingCommands(err: Error): void {
    for (const pending of this.pendingCommands.values()) {
      clearTimeout(pending.timer);
      pending.reject(err);
    }
    this.pendingCommands.clear();
  }

  private clearPendingUiDialogs(): void {
    for (const pending of this.pendingUiDialogs.values()) {
      if (pending.timeoutTimer) {
        clearTimeout(pending.timeoutTimer);
      }
    }
    this.pendingUiDialogs.clear();
  }

  private touchActivity(): void {
    this.lastActivityAt = new Date().toISOString();
  }
}
