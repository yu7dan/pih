import type { DaemonLogEntry, DaemonLogLevel } from "@pi-desktop/shared";

const DEFAULT_MAX_ENTRIES = 300;
const MAX_MESSAGE_LENGTH = 2000;

/**
 * Bounded in-memory ring buffer capturing daemon lifecycle, RPC subprocess,
 * stderr diagnostics, and error events for the `daemon.logs` method.
 */
export class DaemonLogBuffer {
  private readonly maxEntries: number;
  private readonly entries: DaemonLogEntry[] = [];
  private nextId = 1;

  constructor(maxEntries = DEFAULT_MAX_ENTRIES) {
    this.maxEntries = Math.max(1, Math.floor(maxEntries));
  }

  log(level: DaemonLogLevel, source: string, message: string): DaemonLogEntry {
    const trimmed = message.trim();
    const bounded =
      trimmed.length > MAX_MESSAGE_LENGTH
        ? `${trimmed.slice(0, MAX_MESSAGE_LENGTH - 1)}…`
        : trimmed;
    const entry: DaemonLogEntry = {
      id: this.nextId++,
      timestamp: new Date().toISOString(),
      level,
      source,
      message: bounded,
    };
    this.entries.push(entry);
    if (this.entries.length > this.maxEntries) {
      this.entries.splice(0, this.entries.length - this.maxEntries);
    }
    return entry;
  }

  info(source: string, message: string): DaemonLogEntry {
    return this.log("info", source, message);
  }

  warn(source: string, message: string): DaemonLogEntry {
    return this.log("warn", source, message);
  }

  error(source: string, message: string): DaemonLogEntry {
    return this.log("error", source, message);
  }

  getEntries(limit?: number): DaemonLogEntry[] {
    if (typeof limit === "number" && Number.isFinite(limit) && limit >= 0) {
      const count = Math.floor(limit);
      if (count === 0) return [];
      return this.entries.slice(-count);
    }
    return this.entries.slice();
  }
}
