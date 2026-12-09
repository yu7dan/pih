import type { DaemonErrorCode } from "@pi-desktop/shared";

export class DaemonError extends Error {
  readonly code: DaemonErrorCode;
  readonly details?: Record<string, unknown>;

  constructor(code: DaemonErrorCode, message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = "DaemonError";
    this.code = code;
    this.details = details;
  }
}

export function isDaemonError(err: unknown): err is DaemonError {
  return err instanceof DaemonError;
}
