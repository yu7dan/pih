import { spawn, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

export interface DaemonSupervisorConfig {
  host: string;
  port: number;
  healthUrl: string;
}

export interface DaemonEnsureResult {
  healthy: boolean;
  managedByUs: boolean;
  pid?: number;
  error?: string;
}

async function checkDaemonHealth(healthUrl: string, timeoutMs = 1200): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(healthUrl, {
      method: "GET",
      signal: controller.signal,
    });
    if (!response.ok) return false;
    const body = (await response.json()) as { ok?: unknown; status?: unknown };
    return body?.ok === true && body?.status === "healthy";
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

function resolveDaemonEntryPath(): string | null {
  const candidates = [
    // Compiled layout: packages/desktop/dist-electron/daemon-supervisor.js -> packages/daemon/dist/index.js
    resolve(__dirname, "..", "..", "daemon", "dist", "index.js"),
    // Workspace root CWD fallback
    resolve(process.cwd(), "packages", "daemon", "dist", "index.js"),
    // Desktop package CWD fallback
    resolve(process.cwd(), "..", "daemon", "dist", "index.js"),
  ];

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolveDelay) => setTimeout(resolveDelay, ms));
}

/**
 * Supervises an optional local `@pi-desktop/daemon` child process.
 * If an external daemon is already listening and healthy, it attaches without spawning.
 * If spawned by Electron, it is shut down gracefully when the app quits.
 */
export class DaemonSupervisor {
  private child: ChildProcess | null = null;
  private managedByUs = false;
  private ensurePromise: Promise<DaemonEnsureResult> | null = null;
  private readonly stderrLines: string[] = [];

  constructor(private readonly config: DaemonSupervisorConfig) {}

  isManagedByUs(): boolean {
    return this.managedByUs;
  }

  async ensureRunning(): Promise<DaemonEnsureResult> {
    if (this.ensurePromise) {
      return this.ensurePromise;
    }

    this.ensurePromise = this.ensureRunningInternal().finally(() => {
      this.ensurePromise = null;
    });
    return this.ensurePromise;
  }

  private async ensureRunningInternal(): Promise<DaemonEnsureResult> {
    // 1. Check if an external (or already spawned) daemon is healthy
    if (await checkDaemonHealth(this.config.healthUrl)) {
      return {
        healthy: true,
        managedByUs: this.managedByUs,
        pid: this.child?.pid,
      };
    }

    // 2. Locate built daemon entrypoint
    const entryPath = resolveDaemonEntryPath();
    if (!entryPath) {
      return {
        healthy: false,
        managedByUs: false,
        error: "Could not find built local daemon at packages/daemon/dist/index.js",
      };
    }

    // 3. Spawn daemon using Electron's embedded Node runtime (ELECTRON_RUN_AS_NODE=1)
    const daemonCwd = dirname(dirname(entryPath));
    this.stderrLines.length = 0;

    const child = spawn(process.execPath, [entryPath], {
      cwd: daemonCwd,
      env: {
        ...process.env,
        ELECTRON_RUN_AS_NODE: "1",
        PI_DESKTOP_DAEMON_HOST: this.config.host,
        PI_DESKTOP_DAEMON_PORT: String(this.config.port),
      },
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });

    this.child = child;
    this.managedByUs = true;

    let earlyExitMessage: string | null = null;

    child.stderr?.setEncoding("utf8");
    child.stderr?.on("data", (chunk: string) => {
      const lines = chunk.split(/\r?\n/).filter(Boolean);
      for (const line of lines) {
        this.stderrLines.push(line);
        if (this.stderrLines.length > 40) {
          this.stderrLines.shift();
        }
      }
    });

    child.stdout?.resume();

    child.once("error", (err) => {
      earlyExitMessage = err.message;
    });

    child.once("exit", (code, signal) => {
      if (this.child === child) {
        this.child = null;
        this.managedByUs = false;
      }
      earlyExitMessage = `Daemon exited before becoming healthy (code=${String(code)}, signal=${String(signal)})`;
    });

    // 4. Wait until /health reports healthy
    const deadline = Date.now() + 8000;
    while (Date.now() < deadline) {
      if (earlyExitMessage) {
        // Another daemon might have raced and won the port; check health once more.
        if (await checkDaemonHealth(this.config.healthUrl)) {
          return { healthy: true, managedByUs: false };
        }
        const tail = this.stderrLines.slice(-4).join(" | ");
        return {
          healthy: false,
          managedByUs: false,
          error: tail ? `${earlyExitMessage}: ${tail}` : earlyExitMessage,
        };
      }

      if (await checkDaemonHealth(this.config.healthUrl, 600)) {
        return {
          healthy: true,
          managedByUs: true,
          pid: child.pid,
        };
      }

      await delay(140);
    }

    return {
      healthy: false,
      managedByUs: this.managedByUs,
      pid: child.pid,
      error: `Timed out waiting for local daemon health at ${this.config.healthUrl}`,
    };
  }

  async restart(graceTimeoutMs = 4000): Promise<DaemonEnsureResult> {
    await this.stop(graceTimeoutMs);
    return this.ensureRunning();
  }

  async stop(graceTimeoutMs = 4000): Promise<void> {
    if (!this.managedByUs || !this.child) {
      return;
    }

    const child = this.child;
    this.child = null;
    this.managedByUs = false;

    if (child.exitCode !== null || child.killed) {
      return;
    }

    await new Promise<void>((resolveStop) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        clearTimeout(killTimer);
        resolveStop();
      };

      const killTimer = setTimeout(() => {
        try {
          child.kill("SIGKILL");
        } catch {
          // Ignore already-exited errors
        }
        finish();
      }, graceTimeoutMs);

      child.once("exit", finish);
      child.once("error", finish);

      try {
        child.kill("SIGTERM");
      } catch {
        finish();
      }
    });
  }
}

export function getDaemonHealthUrl(host: string, port: number, healthPath: string): string {
  return `http://${host}:${port}${healthPath}`;
}

export function getDefaultDaemonCwd(): string {
  return join(process.cwd());
}
