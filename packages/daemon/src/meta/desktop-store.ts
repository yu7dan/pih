import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import type {
  DesktopDensity,
  DesktopEditor,
  DesktopSettings,
  DesktopThemePreference,
  ThinkingLevel,
} from "@pi-desktop/shared";
import { DaemonError } from "../errors.js";

export const DEFAULT_DESKTOP_SETTINGS: Readonly<DesktopSettings> = Object.freeze({
  theme: "light",
  fontSize: 13,
  codeFontSize: 12,
  density: "comfortable",
  reduceMotion: false,
  defaultEditor: "cursor",
  sidebarWidth: 264,
  inspectorWidth: 340,
  showArchivedSessions: false,
});

export interface SessionMetaRecord {
  pinned?: boolean;
  archived?: boolean;
  customTitle?: string;
}

export interface ProjectMetaRecord {
  cwd: string;
  pinned?: boolean;
  hidden?: boolean;
  customAdded?: boolean;
}

export interface DesktopMetaData {
  version: 1;
  sessions: Record<string, SessionMetaRecord>;
  projects: Record<string, ProjectMetaRecord>;
}

const VALID_THEMES: ReadonlySet<DesktopThemePreference> = new Set(["light", "dark", "system"]);
const VALID_DENSITIES: ReadonlySet<DesktopDensity> = new Set(["compact", "comfortable"]);
const VALID_EDITORS: ReadonlySet<DesktopEditor> = new Set([
  "cursor",
  "vscode",
  "zed",
  "finder",
  "terminal",
]);
const VALID_THINKING_LEVELS: ReadonlySet<ThinkingLevel> = new Set([
  "off",
  "minimal",
  "low",
  "medium",
  "high",
  "xhigh",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function clampNumber(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)));
}

function emptyMeta(): DesktopMetaData {
  return {
    version: 1,
    sessions: {},
    projects: {},
  };
}

/**
 * Write JSON atomically using a unique sibling temporary file and `rename`.
 */
async function writeJsonAtomic(filePath: string, data: unknown): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${randomUUID().slice(0, 8)}.tmp`;
  const payload = `${JSON.stringify(data, null, 2)}\n`;
  try {
    await writeFile(tmpPath, payload, "utf8");
    await rename(tmpPath, filePath);
  } catch (err) {
    await rm(tmpPath, { force: true }).catch(() => {});
    throw err;
  }
}

function sanitizeLoadedSettings(raw: unknown): DesktopSettings {
  const result: DesktopSettings = { ...DEFAULT_DESKTOP_SETTINGS };
  if (!isRecord(raw)) return result;

  if (typeof raw.theme === "string" && VALID_THEMES.has(raw.theme as DesktopThemePreference)) {
    result.theme = raw.theme as DesktopThemePreference;
  }
  if (typeof raw.fontSize === "number" && Number.isFinite(raw.fontSize)) {
    result.fontSize = clampNumber(raw.fontSize, 10, 24);
  }
  if (typeof raw.codeFontSize === "number" && Number.isFinite(raw.codeFontSize)) {
    result.codeFontSize = clampNumber(raw.codeFontSize, 10, 24);
  }
  if (typeof raw.density === "string" && VALID_DENSITIES.has(raw.density as DesktopDensity)) {
    result.density = raw.density as DesktopDensity;
  }
  if (typeof raw.reduceMotion === "boolean") {
    result.reduceMotion = raw.reduceMotion;
  }
  if (
    typeof raw.defaultEditor === "string" &&
    VALID_EDITORS.has(raw.defaultEditor as DesktopEditor)
  ) {
    result.defaultEditor = raw.defaultEditor as DesktopEditor;
  }
  if (typeof raw.defaultCwd === "string" && raw.defaultCwd.trim().length > 0) {
    result.defaultCwd = raw.defaultCwd.trim();
  }
  if (
    isRecord(raw.defaultModel) &&
    typeof raw.defaultModel.provider === "string" &&
    raw.defaultModel.provider.trim().length > 0 &&
    typeof raw.defaultModel.id === "string" &&
    raw.defaultModel.id.trim().length > 0
  ) {
    result.defaultModel = {
      provider: raw.defaultModel.provider.trim(),
      id: raw.defaultModel.id.trim(),
    };
  }
  if (
    typeof raw.defaultThinkingLevel === "string" &&
    VALID_THINKING_LEVELS.has(raw.defaultThinkingLevel as ThinkingLevel)
  ) {
    result.defaultThinkingLevel = raw.defaultThinkingLevel as ThinkingLevel;
  }
  if (typeof raw.sidebarWidth === "number" && Number.isFinite(raw.sidebarWidth)) {
    result.sidebarWidth = clampNumber(raw.sidebarWidth, 180, 600);
  }
  if (typeof raw.inspectorWidth === "number" && Number.isFinite(raw.inspectorWidth)) {
    result.inspectorWidth = clampNumber(raw.inspectorWidth, 220, 800);
  }
  if (typeof raw.showArchivedSessions === "boolean") {
    result.showArchivedSessions = raw.showArchivedSessions;
  }

  return result;
}

function sanitizeLoadedMeta(raw: unknown): DesktopMetaData {
  const result = emptyMeta();
  if (!isRecord(raw)) return result;

  if (isRecord(raw.sessions)) {
    for (const [key, val] of Object.entries(raw.sessions)) {
      if (!isRecord(val)) continue;
      const normalizedKey = resolve(key);
      const rec: SessionMetaRecord = {};
      if (typeof val.pinned === "boolean") rec.pinned = val.pinned;
      if (typeof val.archived === "boolean") rec.archived = val.archived;
      if (typeof val.customTitle === "string" && val.customTitle.trim().length > 0) {
        rec.customTitle = val.customTitle.trim();
      }
      if (rec.pinned || rec.archived || rec.customTitle) {
        result.sessions[normalizedKey] = rec;
      }
    }
  }

  if (isRecord(raw.projects)) {
    for (const [key, val] of Object.entries(raw.projects)) {
      if (!isRecord(val)) continue;
      const normalizedCwd = resolve(typeof val.cwd === "string" ? val.cwd : key);
      const rec: ProjectMetaRecord = { cwd: normalizedCwd };
      if (typeof val.pinned === "boolean") rec.pinned = val.pinned;
      if (typeof val.hidden === "boolean") rec.hidden = val.hidden;
      if (typeof val.customAdded === "boolean") rec.customAdded = val.customAdded;
      if (rec.pinned || rec.hidden || rec.customAdded) {
        result.projects[normalizedCwd] = rec;
      }
    }
  }

  return result;
}

/**
 * Atomic JSON store for Pi Desktop settings (`<agentDir>/pi-desktop-settings.json`)
 * and desktop sidebar metadata (`<agentDir>/pi-desktop-meta.json`).
 *
 * Strictly scoped to the configured `agentDir` so tests remain 100% isolated.
 */
export class DesktopStore {
  readonly settingsPath: string;
  readonly metaPath: string;

  private settingsCache: DesktopSettings | null = null;
  private metaCache: DesktopMetaData | null = null;
  private settingsWriteQueue: Promise<unknown> = Promise.resolve();
  private metaWriteQueue: Promise<unknown> = Promise.resolve();

  constructor(agentDir: string) {
    const resolvedAgentDir = resolve(agentDir);
    this.settingsPath = join(resolvedAgentDir, "pi-desktop-settings.json");
    this.metaPath = join(resolvedAgentDir, "pi-desktop-meta.json");
  }

  async getSettings(): Promise<{ settings: DesktopSettings; settingsPath: string }> {
    const settings = await this.loadSettings();
    return {
      settings: { ...settings, defaultModel: settings.defaultModel ? { ...settings.defaultModel } : undefined },
      settingsPath: this.settingsPath,
    };
  }

  async updateSettings(patch: Partial<DesktopSettings>): Promise<DesktopSettings> {
    if (!isRecord(patch)) {
      throw new DaemonError("INVALID_PARAMS", "settings.update requires an object 'patch'");
    }

    const op = this.settingsWriteQueue.then(async () => {
      const current = await this.loadSettings();
      const next: DesktopSettings = {
        ...current,
        defaultModel: current.defaultModel ? { ...current.defaultModel } : undefined,
      };

      if ("theme" in patch && patch.theme !== undefined) {
        if (typeof patch.theme !== "string" || !VALID_THEMES.has(patch.theme as DesktopThemePreference)) {
          throw new DaemonError("INVALID_PARAMS", `Invalid theme: ${String(patch.theme)}`);
        }
        next.theme = patch.theme;
      }

      if ("fontSize" in patch && patch.fontSize !== undefined) {
        if (typeof patch.fontSize !== "number" || !Number.isFinite(patch.fontSize)) {
          throw new DaemonError("INVALID_PARAMS", "fontSize must be a finite number");
        }
        next.fontSize = clampNumber(patch.fontSize, 10, 24);
      }

      if ("codeFontSize" in patch && patch.codeFontSize !== undefined) {
        if (typeof patch.codeFontSize !== "number" || !Number.isFinite(patch.codeFontSize)) {
          throw new DaemonError("INVALID_PARAMS", "codeFontSize must be a finite number");
        }
        next.codeFontSize = clampNumber(patch.codeFontSize, 10, 24);
      }

      if ("density" in patch && patch.density !== undefined) {
        if (typeof patch.density !== "string" || !VALID_DENSITIES.has(patch.density as DesktopDensity)) {
          throw new DaemonError("INVALID_PARAMS", `Invalid density: ${String(patch.density)}`);
        }
        next.density = patch.density;
      }

      if ("reduceMotion" in patch && patch.reduceMotion !== undefined) {
        if (typeof patch.reduceMotion !== "boolean") {
          throw new DaemonError("INVALID_PARAMS", "reduceMotion must be a boolean");
        }
        next.reduceMotion = patch.reduceMotion;
      }

      if ("defaultEditor" in patch && patch.defaultEditor !== undefined) {
        if (
          typeof patch.defaultEditor !== "string" ||
          !VALID_EDITORS.has(patch.defaultEditor as DesktopEditor)
        ) {
          throw new DaemonError("INVALID_PARAMS", `Invalid defaultEditor: ${String(patch.defaultEditor)}`);
        }
        next.defaultEditor = patch.defaultEditor;
      }

      if ("defaultCwd" in patch) {
        const val = patch.defaultCwd as string | null | undefined;
        if (val === undefined || val === null || (typeof val === "string" && val.trim().length === 0)) {
          delete next.defaultCwd;
        } else if (typeof val === "string") {
          next.defaultCwd = val.trim();
        } else {
          throw new DaemonError("INVALID_PARAMS", "defaultCwd must be a string or null");
        }
      }

      if ("defaultModel" in patch) {
        const val = patch.defaultModel as { provider: string; id: string } | null | undefined;
        if (val === undefined || val === null) {
          delete next.defaultModel;
        } else if (
          isRecord(val) &&
          typeof val.provider === "string" &&
          val.provider.trim().length > 0 &&
          typeof val.id === "string" &&
          val.id.trim().length > 0
        ) {
          next.defaultModel = { provider: val.provider.trim(), id: val.id.trim() };
        } else {
          throw new DaemonError(
            "INVALID_PARAMS",
            "defaultModel must be { provider: string, id: string } or null",
          );
        }
      }

      if ("defaultThinkingLevel" in patch) {
        const val = patch.defaultThinkingLevel as ThinkingLevel | null | undefined;
        if (val === undefined || val === null) {
          delete next.defaultThinkingLevel;
        } else if (
          typeof val === "string" &&
          VALID_THINKING_LEVELS.has(val as ThinkingLevel)
        ) {
          next.defaultThinkingLevel = val;
        } else {
          throw new DaemonError(
            "INVALID_PARAMS",
            `Invalid defaultThinkingLevel: ${String(val)}`,
          );
        }
      }

      if ("sidebarWidth" in patch && patch.sidebarWidth !== undefined) {
        if (typeof patch.sidebarWidth !== "number" || !Number.isFinite(patch.sidebarWidth)) {
          throw new DaemonError("INVALID_PARAMS", "sidebarWidth must be a finite number");
        }
        next.sidebarWidth = clampNumber(patch.sidebarWidth, 180, 600);
      }

      if ("inspectorWidth" in patch && patch.inspectorWidth !== undefined) {
        if (typeof patch.inspectorWidth !== "number" || !Number.isFinite(patch.inspectorWidth)) {
          throw new DaemonError("INVALID_PARAMS", "inspectorWidth must be a finite number");
        }
        next.inspectorWidth = clampNumber(patch.inspectorWidth, 220, 800);
      }

      if ("showArchivedSessions" in patch && patch.showArchivedSessions !== undefined) {
        if (typeof patch.showArchivedSessions !== "boolean") {
          throw new DaemonError("INVALID_PARAMS", "showArchivedSessions must be a boolean");
        }
        next.showArchivedSessions = patch.showArchivedSessions;
      }

      await writeJsonAtomic(this.settingsPath, next);
      this.settingsCache = next;
      return {
        ...next,
        defaultModel: next.defaultModel ? { ...next.defaultModel } : undefined,
      };
    });

    this.settingsWriteQueue = op.catch(() => {});
    return op;
  }

  async getMeta(): Promise<DesktopMetaData> {
    return this.loadMeta();
  }

  async getSessionMeta(sessionPath: string): Promise<SessionMetaRecord> {
    const meta = await this.loadMeta();
    const rec = meta.sessions[resolve(sessionPath)];
    return rec ? { ...rec } : {};
  }

  async updateSessionMeta(
    sessionPath: string,
    update: { pinned?: boolean; archived?: boolean; customTitle?: string | null },
  ): Promise<{ sessionPath: string; pinned: boolean; archived: boolean; customTitle?: string }> {
    const resolvedPath = resolve(sessionPath);
    const op = this.metaWriteQueue.then(async () => {
      const meta = await this.loadMeta();
      const current = meta.sessions[resolvedPath] ?? {};
      const next: SessionMetaRecord = { ...current };

      if (typeof update.pinned === "boolean") {
        next.pinned = update.pinned;
      }
      if (typeof update.archived === "boolean") {
        next.archived = update.archived;
      }
      if (update.customTitle === null) {
        delete next.customTitle;
      } else if (typeof update.customTitle === "string") {
        const trimmed = update.customTitle.trim();
        if (trimmed.length === 0) {
          delete next.customTitle;
        } else {
          next.customTitle = trimmed;
        }
      }

      if (!next.pinned && !next.archived && !next.customTitle) {
        delete meta.sessions[resolvedPath];
      } else {
        meta.sessions[resolvedPath] = next;
      }

      await writeJsonAtomic(this.metaPath, meta);
      this.metaCache = meta;

      const result: {
        sessionPath: string;
        pinned: boolean;
        archived: boolean;
        customTitle?: string;
      } = {
        sessionPath: resolvedPath,
        pinned: Boolean(next.pinned),
        archived: Boolean(next.archived),
      };
      if (next.customTitle !== undefined) {
        result.customTitle = next.customTitle;
      }
      return result;
    });

    this.metaWriteQueue = op.catch(() => {});
    return op;
  }

  async addProject(cwd: string): Promise<ProjectMetaRecord> {
    const resolvedCwd = resolve(cwd);
    const op = this.metaWriteQueue.then(async () => {
      const meta = await this.loadMeta();
      const current = meta.projects[resolvedCwd];
      const next: ProjectMetaRecord = {
        ...current,
        cwd: resolvedCwd,
        customAdded: true,
        hidden: false,
      };
      meta.projects[resolvedCwd] = next;
      await writeJsonAtomic(this.metaPath, meta);
      this.metaCache = meta;
      return { ...next };
    });

    this.metaWriteQueue = op.catch(() => {});
    return op;
  }

  async removeProject(cwd: string): Promise<boolean> {
    const resolvedCwd = resolve(cwd);
    const op = this.metaWriteQueue.then(async () => {
      const meta = await this.loadMeta();
      const existing = meta.projects[resolvedCwd];
      if (!existing) {
        return false;
      }
      const hadCustom = Boolean(existing.customAdded);
      delete meta.projects[resolvedCwd];
      await writeJsonAtomic(this.metaPath, meta);
      this.metaCache = meta;
      return hadCustom || true;
    });

    this.metaWriteQueue = op.catch(() => {});
    return op;
  }

  async updateProjectMeta(
    cwd: string,
    update: { pinned?: boolean; hidden?: boolean },
  ): Promise<{ cwd: string; pinned: boolean; hidden: boolean }> {
    const resolvedCwd = resolve(cwd);
    const op = this.metaWriteQueue.then(async () => {
      const meta = await this.loadMeta();
      const current = meta.projects[resolvedCwd] ?? { cwd: resolvedCwd };
      const next: ProjectMetaRecord = { ...current, cwd: resolvedCwd };

      if (typeof update.pinned === "boolean") {
        next.pinned = update.pinned;
      }
      if (typeof update.hidden === "boolean") {
        next.hidden = update.hidden;
      }

      if (!next.pinned && !next.hidden && !next.customAdded) {
        delete meta.projects[resolvedCwd];
      } else {
        meta.projects[resolvedCwd] = next;
      }

      await writeJsonAtomic(this.metaPath, meta);
      this.metaCache = meta;

      return {
        cwd: resolvedCwd,
        pinned: Boolean(next.pinned),
        hidden: Boolean(next.hidden),
      };
    });

    this.metaWriteQueue = op.catch(() => {});
    return op;
  }

  private async loadSettings(): Promise<DesktopSettings> {
    if (this.settingsCache) return this.settingsCache;
    try {
      const raw = await readFile(this.settingsPath, "utf8");
      const parsed = JSON.parse(raw) as unknown;
      this.settingsCache = sanitizeLoadedSettings(parsed);
    } catch {
      this.settingsCache = { ...DEFAULT_DESKTOP_SETTINGS };
    }
    return this.settingsCache;
  }

  private async loadMeta(): Promise<DesktopMetaData> {
    if (this.metaCache) return this.metaCache;
    try {
      const raw = await readFile(this.metaPath, "utf8");
      const parsed = JSON.parse(raw) as unknown;
      this.metaCache = sanitizeLoadedMeta(parsed);
    } catch {
      this.metaCache = emptyMeta();
    }
    return this.metaCache;
  }
}
