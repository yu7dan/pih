import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

/**
 * Resolve the Pi CLI executable path.
 * Priority: explicit option override -> PI_BIN env var -> "pi" on PATH.
 */
export function resolvePiBinary(override?: string): string {
  const candidate = override?.trim() || process.env.PI_BIN?.trim();
  return candidate && candidate.length > 0 ? candidate : "pi";
}

/**
 * Best-effort detection of the installed Pi binary version (`pi --version`).
 */
export async function detectPiVersion(piBinPath: string, timeoutMs = 4000): Promise<string | undefined> {
  try {
    const { stdout } = await execFileAsync(piBinPath, ["--version"], {
      timeout: timeoutMs,
      encoding: "utf8",
      windowsHide: true,
    });
    const trimmed = stdout.trim();
    return trimmed.length > 0 ? trimmed.split(/\r?\n/)[0]?.trim() : undefined;
  } catch {
    return undefined;
  }
}
