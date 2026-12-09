import { execFile } from "node:child_process";
import { watch, type FSWatcher } from "node:fs";
import { readdir, readFile, stat } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { promisify } from "node:util";
import {
  encodePiSessionDirName,
  isSessionEntry,
  isSessionHeader,
  splitJsonlBuffer,
  type DaemonMethodMap,
  type LiveSessionDescriptor,
  type ProjectSummary,
  type SessionSummary,
  type SessionTree,
  type UserContentBlock,
} from "@pi-desktop/shared";
import { DaemonError } from "../errors.js";
import { buildSessionTree, parseSessionJsonl } from "./tree-builder.js";

const execFileAsync = promisify(execFile);
const FIRST_USER_MSG_MAX_LEN = 200;

export interface SessionIndexerOptions {
  sessionsDir: string;
  getLiveSessions?: () => LiveSessionDescriptor[];
  onProjectsUpdated?: (
    reason: "session_created" | "session_modified" | "session_deleted" | "rescan",
  ) => void;
  onSessionFileUpdated?: (info: {
    sessionId: string;
    sessionPath: string;
    leafId: string | null;
    entryCount: number;
  }) => void;
}

interface CachedSessionScan {
  mtimeMs: number;
  size: number;
  summary: Omit<SessionSummary, "isLive" | "liveStatus">;
  leafId: string | null;
}

interface CachedProjectMeta {
  checkedAtMs: number;
  exists: boolean;
  isGitRepo: boolean;
  gitBranch?: string;
}

const PROJECT_META_TTL_MS = 10_000;

function extractUserMessageText(content: string | UserContentBlock[]): string {
  if (typeof content === "string") {
    return content.trim();
  }
  const parts: string[] = [];
  for (const block of content) {
    if (block.type === "text" && block.text.trim().length > 0) {
      parts.push(block.text.trim());
    }
  }
  return parts.join(" ").trim();
}

function truncateText(text: string, maxLen: number): string {
  const singleLine = text.replace(/\s+/g, " ").trim();
  if (singleLine.length <= maxLen) return singleLine;
  return `${singleLine.slice(0, maxLen - 1)}…`;
}

function normalizeCwd(cwd: string): string {
  return resolve(cwd);
}

export class SessionIndexer {
  private readonly sessionsDir: string;
  private readonly getLiveSessions: () => LiveSessionDescriptor[];
  private readonly onProjectsUpdated?: SessionIndexerOptions["onProjectsUpdated"];
  private readonly onSessionFileUpdated?: SessionIndexerOptions["onSessionFileUpdated"];

  private readonly scanCache = new Map<string, CachedSessionScan>();
  private readonly projectMetaCache = new Map<string, CachedProjectMeta>();

  private watchers: FSWatcher[] = [];
  private knownFiles = new Set<string>();
  private pendingWatchPaths = new Set<string>();
  private watchDebounceTimer: NodeJS.Timeout | null = null;
  private watching = false;

  constructor(options: SessionIndexerOptions) {
    this.sessionsDir = resolve(options.sessionsDir);
    this.getLiveSessions = options.getLiveSessions ?? (() => []);
    this.onProjectsUpdated = options.onProjectsUpdated;
    this.onSessionFileUpdated = options.onSessionFileUpdated;
  }

  /**
   * Discover all projects under `sessionsDir` (plus any currently active live session cwds).
   * Strictly read-only.
   */
  async listProjects(
    params: DaemonMethodMap["projects.list"]["params"] = {},
  ): Promise<DaemonMethodMap["projects.list"]["result"]> {
    const allSessions = await this.scanAllSessions();
    const liveSessions = this.getLiveSessions();

    // Group sessions by encodedProjectDir (canonical key) and track cwd.
    const groups = new Map<
      string,
      {
        encodedSessionDir: string;
        cwd: string;
        sessionDirPath: string;
        sessions: SessionSummary[];
        liveCount: number;
        lastActivityAt?: string;
      }
    >();

    // Also inspect empty directories under sessionsDir if includeEmpty is requested.
    if (params.includeEmpty) {
      const dirEntries = await this.safeReadDir(this.sessionsDir);
      for (const entry of dirEntries) {
        if (!entry.isDirectory()) continue;
        if (!groups.has(entry.name)) {
          groups.set(entry.name, {
            encodedSessionDir: entry.name,
            cwd: entry.name,
            sessionDirPath: join(this.sessionsDir, entry.name),
            sessions: [],
            liveCount: 0,
          });
        }
      }
    }

    for (const session of allSessions) {
      const key = session.encodedProjectDir;
      let group = groups.get(key);
      if (!group) {
        group = {
          encodedSessionDir: key,
          cwd: session.cwd,
          sessionDirPath: join(this.sessionsDir, key),
          sessions: [],
          liveCount: 0,
        };
        groups.set(key, group);
      } else if (group.cwd === group.encodedSessionDir && session.cwd) {
        group.cwd = session.cwd;
      }
      group.sessions.push(session);
      if (!group.lastActivityAt || session.modifiedAt > group.lastActivityAt) {
        group.lastActivityAt = session.modifiedAt;
      }
    }

    // Merge live sessions (even if ephemeral or before their first file flush).
    for (const live of liveSessions) {
      const encoded = encodePiSessionDirName(live.cwd);
      let group = groups.get(encoded);
      if (!group) {
        group = {
          encodedSessionDir: encoded,
          cwd: live.cwd,
          sessionDirPath: join(this.sessionsDir, encoded),
          sessions: [],
          liveCount: 0,
        };
        groups.set(encoded, group);
      }
      group.liveCount += 1;
      if (!group.lastActivityAt || live.lastActivityAt > group.lastActivityAt) {
        group.lastActivityAt = live.lastActivityAt;
      }
    }

    const projects: ProjectSummary[] = [];

    for (const group of groups.values()) {
      if (!params.includeEmpty && group.sessions.length === 0 && group.liveCount === 0) {
        continue;
      }

      group.sessions.sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));
      const meta = await this.probeProjectMeta(group.cwd);

      const summary: ProjectSummary = {
        id: group.encodedSessionDir,
        cwd: group.cwd,
        name: basename(group.cwd) || group.cwd,
        encodedSessionDir: group.encodedSessionDir,
        sessionDirPath: group.sessionDirPath,
        exists: meta.exists,
        isGitRepo: meta.isGitRepo,
        sessionCount: group.sessions.length,
        liveSessionCount: group.liveCount,
      };
      if (meta.gitBranch !== undefined) {
        summary.gitBranch = meta.gitBranch;
      }
      if (group.lastActivityAt !== undefined) {
        summary.lastActivityAt = group.lastActivityAt;
      }
      if (params.includeSessions) {
        summary.sessions = group.sessions;
      }
      projects.push(summary);
    }

    projects.sort((a, b) => {
      const timeCmp = (b.lastActivityAt ?? "").localeCompare(a.lastActivityAt ?? "");
      if (timeCmp !== 0) return timeCmp;
      return a.name.localeCompare(b.name);
    });

    return { projects };
  }

  /**
   * List indexed sessions, optionally filtered by `cwd`, `projectDir`, and `limit`.
   */
  async listSessions(
    params: DaemonMethodMap["sessions.list"]["params"] = {},
  ): Promise<DaemonMethodMap["sessions.list"]["result"]> {
    let sessions = await this.scanAllSessions();

    if (params.cwd) {
      const targetCwd = normalizeCwd(params.cwd);
      const targetEncoded = encodePiSessionDirName(targetCwd);
      sessions = sessions.filter(
        (s) => normalizeCwd(s.cwd) === targetCwd || s.encodedProjectDir === targetEncoded,
      );
    }

    if (params.projectDir) {
      const targetDir = params.projectDir;
      const targetBase = basename(targetDir);
      sessions = sessions.filter(
        (s) =>
          s.encodedProjectDir === targetDir ||
          s.encodedProjectDir === targetBase ||
          resolve(join(this.sessionsDir, s.encodedProjectDir)) === resolve(targetDir),
      );
    }

    sessions.sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));

    if (typeof params.limit === "number" && Number.isFinite(params.limit) && params.limit > 0) {
      sessions = sessions.slice(0, Math.floor(params.limit));
    }

    return { sessions };
  }

  /**
   * Parse a Pi v3 JSONL session file into a complete `SessionTree` (strictly read-only).
   */
  async getTree(
    params: DaemonMethodMap["sessions.get_tree"]["params"],
  ): Promise<DaemonMethodMap["sessions.get_tree"]["result"]> {
    if (typeof params.sessionPath !== "string" || params.sessionPath.trim().length === 0) {
      throw new DaemonError("INVALID_PARAMS", "sessions.get_tree requires a non-empty 'sessionPath'");
    }

    const sessionPath = resolve(params.sessionPath);
    let content: string;
    try {
      content = await readFile(sessionPath, "utf8");
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new DaemonError("FS_ERROR", `Failed to read session file '${sessionPath}': ${msg}`);
    }

    const parsed = parseSessionJsonl(content);
    if (!parsed.header) {
      throw new DaemonError(
        "FS_ERROR",
        `Session file '${sessionPath}' does not contain a valid Pi session header`,
      );
    }

    const tree: SessionTree = buildSessionTree({
      sessionPath,
      header: parsed.header,
      entries: parsed.entries,
    });

    return { tree };
  }

  /**
   * Start debounced filesystem watching on `sessionsDir`.
   * Gracefully no-ops if `sessionsDir` does not exist or watching is unsupported.
   */
  async startWatching(): Promise<void> {
    if (this.watching) return;
    this.watching = true;

    try {
      const dirStat = await stat(this.sessionsDir);
      if (!dirStat.isDirectory()) return;
    } catch {
      return;
    }

    // Seed known .jsonl files so we can classify created vs modified vs deleted.
    await this.refreshKnownFiles();

    try {
      const watcher = watch(this.sessionsDir, { recursive: true }, (_eventType, filename) => {
        if (!filename) {
          this.scheduleWatchFlush("__rescan__");
          return;
        }
        const fullPath = resolve(this.sessionsDir, filename.toString());
        if (fullPath.endsWith(".jsonl")) {
          this.scheduleWatchFlush(fullPath);
        } else {
          this.scheduleWatchFlush("__rescan__");
        }
      });
      watcher.on("error", () => {
        // Ignore transient macOS/Linux watch errors without crashing daemon.
      });
      this.watchers.push(watcher);
    } catch {
      // Fallback: watch top-level directory non-recursively.
      try {
        const watcher = watch(this.sessionsDir, () => {
          this.scheduleWatchFlush("__rescan__");
        });
        watcher.on("error", () => {});
        this.watchers.push(watcher);
      } catch {
        // Watching unavailable; degrade silently.
      }
    }
  }

  stopWatching(): void {
    this.watching = false;
    if (this.watchDebounceTimer) {
      clearTimeout(this.watchDebounceTimer);
      this.watchDebounceTimer = null;
    }
    this.pendingWatchPaths.clear();
    for (const watcher of this.watchers) {
      try {
        watcher.close();
      } catch {
        // ignore
      }
    }
    this.watchers = [];
  }

  private scheduleWatchFlush(pathOrSentinel: string): void {
    if (!this.watching) return;
    this.pendingWatchPaths.add(pathOrSentinel);
    if (this.watchDebounceTimer) {
      clearTimeout(this.watchDebounceTimer);
    }
    this.watchDebounceTimer = setTimeout(() => {
      this.watchDebounceTimer = null;
      void this.flushWatchEvents();
    }, 120);
  }

  private async flushWatchEvents(): Promise<void> {
    const batch = Array.from(this.pendingWatchPaths);
    this.pendingWatchPaths.clear();
    if (batch.length === 0) return;

    const prevKnown = new Set(this.knownFiles);
    await this.refreshKnownFiles();

    let created = false;
    let deleted = false;
    let modified = false;

    for (const p of this.knownFiles) {
      if (!prevKnown.has(p)) created = true;
    }
    for (const p of prevKnown) {
      if (!this.knownFiles.has(p)) {
        deleted = true;
        this.scanCache.delete(p);
      }
    }

    for (const item of batch) {
      if (item === "__rescan__") continue;
      this.scanCache.delete(item);
      if (this.knownFiles.has(item)) {
        if (prevKnown.has(item)) modified = true;
        const encodedDir = basename(resolve(item, ".."));
        const scanned = await this.scanSessionFile(item, encodedDir);
        if (scanned) {
          this.onSessionFileUpdated?.({
            sessionId: scanned.summary.sessionId,
            sessionPath: scanned.summary.sessionPath,
            leafId: scanned.leafId,
            entryCount: scanned.summary.entryCount,
          });
        }
      }
    }

    const reason: "session_created" | "session_modified" | "session_deleted" | "rescan" = created
      ? "session_created"
      : deleted
        ? "session_deleted"
        : modified
          ? "session_modified"
          : "rescan";

    this.onProjectsUpdated?.(reason);
  }

  private async refreshKnownFiles(): Promise<void> {
    const next = new Set<string>();
    const projectDirs = await this.safeReadDir(this.sessionsDir);
    for (const dirEntry of projectDirs) {
      if (!dirEntry.isDirectory()) continue;
      const dirPath = join(this.sessionsDir, dirEntry.name);
      const files = await this.safeReadDir(dirPath);
      for (const fileEntry of files) {
        if (fileEntry.isFile() && fileEntry.name.endsWith(".jsonl")) {
          next.add(resolve(dirPath, fileEntry.name));
        }
      }
    }
    this.knownFiles = next;
  }

  private async scanAllSessions(): Promise<SessionSummary[]> {
    const liveSessions = this.getLiveSessions();
    const liveByPath = new Map<string, LiveSessionDescriptor>();
    const liveByPiId = new Map<string, LiveSessionDescriptor>();

    for (const live of liveSessions) {
      if (live.sessionPath) {
        liveByPath.set(resolve(live.sessionPath), live);
      }
      if (live.piSessionId) {
        liveByPiId.set(live.piSessionId, live);
      }
    }

    const results: SessionSummary[] = [];
    const seenPaths = new Set<string>();
    const projectDirs = await this.safeReadDir(this.sessionsDir);

    for (const dirEntry of projectDirs) {
      if (!dirEntry.isDirectory()) continue;
      const encodedProjectDir = dirEntry.name;
      const dirPath = join(this.sessionsDir, encodedProjectDir);
      const files = await this.safeReadDir(dirPath);

      for (const fileEntry of files) {
        if (!fileEntry.isFile() || !fileEntry.name.endsWith(".jsonl")) continue;
        const fullPath = resolve(dirPath, fileEntry.name);
        seenPaths.add(fullPath);

        const scanned = await this.scanSessionFile(fullPath, encodedProjectDir);
        if (!scanned) continue;

        const live = liveByPath.get(fullPath) ?? liveByPiId.get(scanned.summary.sessionId);
        const summary: SessionSummary = {
          ...scanned.summary,
          isLive: live !== undefined,
        };
        if (live) {
          summary.liveStatus = live.status;
          if (live.sessionName && !summary.name) {
            summary.name = live.sessionName;
          }
        }
        results.push(summary);
      }
    }

    // Evict cache entries for deleted files.
    for (const cachedPath of this.scanCache.keys()) {
      if (!seenPaths.has(cachedPath)) {
        this.scanCache.delete(cachedPath);
      }
    }

    return results;
  }

  private async scanSessionFile(
    sessionPath: string,
    encodedProjectDir: string,
  ): Promise<CachedSessionScan | null> {
    let fileStat;
    try {
      fileStat = await stat(sessionPath);
    } catch {
      this.scanCache.delete(sessionPath);
      return null;
    }

    const cached = this.scanCache.get(sessionPath);
    if (cached && cached.mtimeMs === fileStat.mtimeMs && cached.size === fileStat.size) {
      return cached;
    }

    let content: string;
    try {
      content = await readFile(sessionPath, "utf8");
    } catch {
      return null;
    }

    const { lines, remainder } = splitJsonlBuffer(content);
    const candidates = remainder.trim().length > 0 ? [...lines, remainder] : lines;

    let headerId: string | undefined;
    let headerCwd: string | undefined;
    let headerTimestamp: string | undefined;
    let parentSessionPath: string | undefined;

    let name: string | undefined;
    let messageCount = 0;
    let entryCount = 0;
    let firstUserMessage = "";
    let lastModel: { provider: string; modelId: string } | undefined;
    let lastTimestamp: string | undefined;
    let leafId: string | null = null;

    // Track leaf count lightly without retaining full payloads in memory.
    const entryIds = new Set<string>();
    const hasChild = new Set<string>();

    for (const line of candidates) {
      if (line.trim().length === 0) continue;
      let parsed: unknown;
      try {
        parsed = JSON.parse(line);
      } catch {
        continue;
      }

      if (!headerId && isSessionHeader(parsed)) {
        headerId = parsed.id;
        headerCwd = parsed.cwd;
        headerTimestamp = parsed.timestamp;
        parentSessionPath = parsed.parentSession;
        lastTimestamp = parsed.timestamp;
        continue;
      }

      if (!isSessionEntry(parsed)) continue;

      entryCount += 1;
      leafId = parsed.id;
      entryIds.add(parsed.id);
      if (parsed.parentId !== null) {
        hasChild.add(parsed.parentId);
      }
      if (!lastTimestamp || parsed.timestamp > lastTimestamp) {
        lastTimestamp = parsed.timestamp;
      }

      switch (parsed.type) {
        case "session_info":
          name = parsed.name;
          break;
        case "model_change":
          lastModel = { provider: parsed.provider, modelId: parsed.modelId };
          break;
        case "message":
          messageCount += 1;
          if (parsed.message.role === "user" && firstUserMessage.length === 0) {
            const text = extractUserMessageText(parsed.message.content);
            if (text.length > 0) {
              firstUserMessage = truncateText(text, FIRST_USER_MSG_MAX_LEN);
            }
          } else if (parsed.message.role === "assistant") {
            lastModel = {
              provider: parsed.message.provider,
              modelId: parsed.message.model,
            };
          }
          break;
        default:
          break;
      }
    }

    if (!headerId || !headerCwd || !headerTimestamp) {
      return null;
    }

    let leafCount = 0;
    for (const id of entryIds) {
      if (!hasChild.has(id)) leafCount += 1;
    }

    const modifiedAt = lastTimestamp ?? fileStat.mtime.toISOString();
    const summary: Omit<SessionSummary, "isLive" | "liveStatus"> = {
      sessionId: headerId,
      sessionPath,
      cwd: headerCwd,
      encodedProjectDir,
      createdAt: headerTimestamp,
      modifiedAt,
      messageCount,
      entryCount,
      branchCount: leafCount,
      firstUserMessage,
    };
    if (name !== undefined && name.length > 0) summary.name = name;
    if (parentSessionPath !== undefined) summary.parentSessionPath = parentSessionPath;
    if (lastModel !== undefined) summary.lastModel = lastModel;

    const result: CachedSessionScan = {
      mtimeMs: fileStat.mtimeMs,
      size: fileStat.size,
      summary,
      leafId,
    };
    this.scanCache.set(sessionPath, result);
    return result;
  }

  private async probeProjectMeta(cwd: string): Promise<CachedProjectMeta> {
    const now = Date.now();
    const cached = this.projectMetaCache.get(cwd);
    if (cached && now - cached.checkedAtMs < PROJECT_META_TTL_MS) {
      return cached;
    }

    let exists = false;
    try {
      const s = await stat(cwd);
      exists = s.isDirectory();
    } catch {
      exists = false;
    }

    if (!exists) {
      const meta: CachedProjectMeta = { checkedAtMs: now, exists: false, isGitRepo: false };
      this.projectMetaCache.set(cwd, meta);
      return meta;
    }

    let isGitRepo = false;
    let gitBranch: string | undefined;
    try {
      const { stdout } = await execFileAsync(
        "git",
        ["rev-parse", "--is-inside-work-tree", "--abbrev-ref", "HEAD"],
        { cwd, timeout: 2500, encoding: "utf8", windowsHide: true },
      );
      const lines = stdout.trim().split(/\r?\n/);
      if (lines[0]?.trim() === "true") {
        isGitRepo = true;
        const branch = lines[1]?.trim();
        if (branch && branch !== "HEAD") {
          gitBranch = branch;
        }
      }
    } catch {
      // Could be non-git or unborn HEAD; check rev-parse --is-inside-work-tree alone.
      try {
        const { stdout } = await execFileAsync("git", ["rev-parse", "--is-inside-work-tree"], {
          cwd,
          timeout: 2500,
          encoding: "utf8",
          windowsHide: true,
        });
        isGitRepo = stdout.trim() === "true";
      } catch {
        isGitRepo = false;
      }
    }

    const meta: CachedProjectMeta = {
      checkedAtMs: now,
      exists,
      isGitRepo,
      gitBranch,
    };
    this.projectMetaCache.set(cwd, meta);
    return meta;
  }

  private async safeReadDir(dirPath: string) {
    try {
      return await readdir(dirPath, { withFileTypes: true });
    } catch {
      return [];
    }
  }
}
