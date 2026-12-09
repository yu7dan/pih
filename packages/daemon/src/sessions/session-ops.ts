import { randomUUID } from "node:crypto";
import {
  appendFile,
  copyFile,
  mkdir,
  readFile,
  realpath,
  rename,
  rm,
  stat,
  unlink,
  writeFile,
} from "node:fs/promises";
import { basename, dirname, isAbsolute, join, relative, resolve } from "node:path";
import {
  serializeJsonlRecord,
  type AgentMessage,
  type DaemonMethodMap,
  type SessionEntry,
  type SessionInfoEntry,
} from "@pi-desktop/shared";
import { DaemonError } from "../errors.js";
import type { DesktopStore } from "../meta/desktop-store.js";
import { buildSessionTree, parseSessionJsonl } from "./tree-builder.js";

export const TRASH_DIR_NAME = ".pi-desktop-trash";

const CLEAN_TITLE_MAX_LEN = 72;
const TRASH_TOKEN_REGEX = /^[a-zA-Z0-9._-]+$/;

interface TrashManifestEntry {
  originalPath: string;
  trashFileName: string;
}

interface TrashManifest {
  version: 1;
  trashToken: string;
  deletedAt: string;
  entries: TrashManifestEntry[];
}

export interface SessionOperationsDeps {
  sessionsDir: string;
  desktopStore: DesktopStore;
  isSessionPathLive: (sessionPath: string) => boolean;
  closeLiveBySessionPath: (sessionPath: string) => Promise<boolean>;
  invalidateSessionCache: (sessionPath?: string) => void;
  notifyProjectsUpdated: (
    reason: "session_created" | "session_modified" | "session_deleted" | "rescan",
  ) => void;
}

function truncateClean(text: string, maxLen: number): string {
  const collapsed = text.replace(/\s+/g, " ").trim();
  if (collapsed.length <= maxLen) return collapsed;
  const slice = collapsed.slice(0, maxLen - 1);
  const lastSpace = slice.lastIndexOf(" ");
  if (lastSpace >= Math.floor(maxLen * 0.6)) {
    return `${slice.slice(0, lastSpace).trimEnd()}…`;
  }
  return `${slice.trimEnd()}…`;
}

/**
 * Derive a clean, human-readable display title from a session's explicit name
 * or raw first user prompt, stripping agent harness boilerplate, XML wrappers,
 * markdown fences/headers, and excessive whitespace.
 */
export function cleanSessionTitle(raw: string, preferredName?: string): string {
  if (typeof preferredName === "string" && preferredName.trim().length > 0) {
    return truncateClean(preferredName, CLEAN_TITLE_MAX_LEN);
  }

  if (typeof raw !== "string" || raw.trim().length === 0) {
    return "";
  }

  let text = raw.replace(/\r\n?/g, "\n");

  // Unwrap <USER_REQUEST>...</USER_REQUEST> if present
  const userReqMatch = text.match(/<USER_REQUEST>([\s\S]*?)<\/USER_REQUEST>/i);
  if (userReqMatch?.[1]) {
    text = userReqMatch[1];
  } else {
    text = text.replace(/<\/?USER_REQUEST>/gi, "");
  }

  // Strip common system wrapper blocks
  text = text.replace(/<(?:system-reminder|system_instruction|context|metadata)>[\s\S]*?<\/(?:system-reminder|system_instruction|context|metadata)>/gi, "");

  // Extract the actual task section from Orca / harness dispatch wrappers
  const taskMarkerIdx = text.lastIndexOf("=== TASK ===");
  if (taskMarkerIdx !== -1) {
    text = text.slice(taskMarkerIdx + "=== TASK ===".length);
  } else {
    const piReqMatch = text.match(/#\s*Current Pi user request\s*\n?/i);
    if (piReqMatch && piReqMatch.index !== undefined) {
      text = text.slice(piReqMatch.index + piReqMatch[0].length);
    }
  }

  // Strip Orca worker preamble if still present (without === TASK ===)
  text = text.replace(
    /You are working inside Orca[^\n]*(?:\n(?:Your (?:coordinator's )?Orca session ID|Your task ID|The coordinator cannot see|Do only this task|Terminals you open)[^\n]*)*/gi,
    "",
  );
  text = text.replace(/^Content of urn:[^\n]*\n?/gim, "");

  // Strip fenced code blocks completely if there is prose around them; otherwise just remove fence markers
  const withoutFencedBlocks = text.replace(/```[^\n]*\n[\s\S]*?```/g, " ");
  if (withoutFencedBlocks.trim().length > 0) {
    text = withoutFencedBlocks;
  } else {
    text = text.replace(/```[^\n]*\n?/g, " ").replace(/```/g, " ");
  }

  // Filter lines to find the first meaningful line
  const lines = text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .filter((line) => !/^[-=_*]{3,}$/.test(line))
    .filter((line) => !/^(?:You are working inside Orca|Your coordinator|Your task ID|Your Orca session ID|The coordinator cannot see)/i.test(line));

  let candidate = lines[0] ?? text;

  // Strip leading bracketed prefixes like [Orca: ...], [System: ...], [Context: ...]
  candidate = candidate.replace(/^(?:\[(?:Orca|System|Context|Worker|Agent)[^\]]*\]\s*)+/i, "");
  // Strip markdown heading / blockquote / bullet prefixes
  candidate = candidate.replace(/^(?:>{1,3}\s*|#{1,6}\s*|[-*+]\s+)/, "");
  // Strip redundant "Task:" / "Prompt:" prefix
  candidate = candidate.replace(/^(?:Task|Prompt|Request)\s*:\s*/i, "");
  // Strip inline markdown formatting
  candidate = candidate.replace(/\*\*([^*]+)\*\*/g, "$1");
  candidate = candidate.replace(/__([^_]+)__/g, "$1");
  candidate = candidate.replace(/`([^`]+)`/g, "$1");
  // Collapse whitespace
  candidate = candidate.replace(/\s+/g, " ").trim();

  if (candidate.length === 0) {
    // Fallback to any cleaned text from raw
    const fallback = raw
      .replace(/<\/?[A-Z_]+>/g, " ")
      .replace(/```[^\n]*/g, " ")
      .replace(/[#>*_`]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return truncateClean(fallback, CLEAN_TITLE_MAX_LEN);
  }

  return truncateClean(candidate, CLEAN_TITLE_MAX_LEN);
}

function isContainedPath(rootDir: string, candidatePath: string): boolean {
  const rel = relative(rootDir, candidatePath);
  return rel.length > 0 && !rel.startsWith("..") && !isAbsolute(rel);
}

function isInsideTrash(sessionsDir: string, targetPath: string): boolean {
  const trashRoot = resolve(sessionsDir, TRASH_DIR_NAME);
  const resolvedTarget = resolve(targetPath);
  return resolvedTarget === trashRoot || isContainedPath(trashRoot, resolvedTarget);
}

async function moveFileSafe(src: string, dest: string): Promise<void> {
  await mkdir(dirname(dest), { recursive: true });
  try {
    await rename(src, dest);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === "EXDEV") {
      await copyFile(src, dest);
      await unlink(src);
      return;
    }
    throw err;
  }
}

function makeCodeFence(content: string, lang = ""): string {
  const matches = content.match(/`{3,}/g);
  const longest = matches ? Math.max(...matches.map((m) => m.length)) : 0;
  const fence = "`".repeat(Math.max(3, longest + 1));
  return `${fence}${lang}\n${content}\n${fence}`;
}

function formatMessageMarkdown(message: AgentMessage): string {
  if (message.role === "user") {
    if (typeof message.content === "string") {
      return `## User\n\n${message.content.trim()}`;
    }
    const parts: string[] = [];
    for (const block of message.content) {
      if (block.type === "text") {
        parts.push(block.text.trim());
      } else if (block.type === "image") {
        parts.push(`_[Image attachment: ${block.mimeType}]_`);
      }
    }
    return `## User\n\n${parts.filter(Boolean).join("\n\n")}`;
  }

  if (message.role === "assistant") {
    const header = `## Assistant (${message.provider}/${message.model})`;
    const sections: string[] = [header];

    for (const block of message.content) {
      if (block.type === "text" && block.text.trim().length > 0) {
        sections.push(block.text.trim());
      } else if (block.type === "thinking" && block.thinking.trim().length > 0) {
        sections.push(`<details>\n<summary>Thinking</summary>\n\n${block.thinking.trim()}\n\n</details>`);
      } else if (block.type === "toolCall") {
        const argsJson = JSON.stringify(block.arguments ?? {}, null, 2);
        sections.push(`### Tool Call: \`${block.name}\`\n\n${makeCodeFence(argsJson, "json")}`);
      }
    }

    if (message.errorMessage) {
      sections.push(`> **Error:** ${message.errorMessage}`);
    }

    return sections.join("\n\n");
  }

  if (message.role === "toolResult") {
    const statusLabel = message.isError ? " (error)" : "";
    const parts: string[] = [];
    for (const block of message.content) {
      if (block.type === "text" && block.text.trim().length > 0) {
        parts.push(block.text.trim());
      } else if (block.type === "image") {
        parts.push(`[Image: ${block.mimeType}]`);
      }
    }
    const body = parts.length > 0 ? makeCodeFence(parts.join("\n\n"), "text") : "_(empty result)_";
    return `### Tool Result: \`${message.toolName}\`${statusLabel}\n\n${body}`;
  }

  if (message.role === "bashExecution") {
    const status = message.exitCode !== undefined ? ` (exit ${message.exitCode})` : "";
    return `### Bash Execution${status}\n\n${makeCodeFence(`$ ${message.command}\n${message.output}`.trim(), "sh")}`;
  }

  if (message.role === "branchSummary") {
    return `> **Branch Summary:** ${message.summary}`;
  }

  if (message.role === "compactionSummary") {
    return `> **Compaction Summary (${message.tokensBefore} tokens):** ${message.summary}`;
  }

  if (message.role === "custom") {
    const text =
      typeof message.content === "string"
        ? message.content
        : message.content
            .map((b) => (b.type === "text" ? b.text : `[Image: ${b.mimeType}]`))
            .join("\n");
    return `### Custom (${message.customType})\n\n${text.trim()}`;
  }

  return "";
}

function sanitizeExportFilename(title: string, createdAt: string, sessionId: string): string {
  const datePart = createdAt.slice(0, 10).replace(/[^0-9-]/g, "") || "session";
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  const base = slug || `pi-session-${sessionId.slice(0, 8)}`;
  return `${base}-${datePart}.md`;
}

export class SessionOperations {
  private readonly sessionsDir: string;
  private readonly trashRoot: string;

  constructor(private readonly deps: SessionOperationsDeps) {
    this.sessionsDir = resolve(deps.sessionsDir);
    this.trashRoot = join(this.sessionsDir, TRASH_DIR_NAME);
  }

  private async assertValidSessionPath(rawPath: unknown, mustExist: boolean): Promise<string> {
    if (typeof rawPath !== "string" || rawPath.trim().length === 0 || rawPath.includes("\0")) {
      throw new DaemonError("INVALID_PARAMS", "A valid non-empty 'sessionPath' is required");
    }

    const resolvedTarget = resolve(rawPath);
    if (!isContainedPath(this.sessionsDir, resolvedTarget)) {
      throw new DaemonError(
        "INVALID_PARAMS",
        `Session path '${rawPath}' is outside the configured sessions directory`,
      );
    }

    if (isInsideTrash(this.sessionsDir, resolvedTarget)) {
      throw new DaemonError(
        "INVALID_PARAMS",
        `Session path '${rawPath}' cannot target the internal trash directory`,
      );
    }

    // Resolve realpaths when paths exist to block symlink traversal attacks.
    let canonicalRoot = this.sessionsDir;
    try {
      canonicalRoot = await realpath(this.sessionsDir);
    } catch {
      // sessionsDir may not exist yet
    }

    if (mustExist) {
      let targetStat;
      try {
        targetStat = await stat(resolvedTarget);
      } catch {
        throw new DaemonError("FS_ERROR", `Session file not found: '${resolvedTarget}'`);
      }
      if (!targetStat.isFile()) {
        throw new DaemonError("INVALID_PARAMS", `Session path is not a file: '${resolvedTarget}'`);
      }
      const canonicalTarget = await realpath(resolvedTarget);
      if (!isContainedPath(canonicalRoot, canonicalTarget)) {
        throw new DaemonError(
          "INVALID_PARAMS",
          `Session path '${rawPath}' escapes the sessions directory via symlink`,
        );
      }
    } else {
      try {
        const canonicalParent = await realpath(dirname(resolvedTarget));
        const candidateCanonical = join(canonicalParent, basename(resolvedTarget));
        if (!isContainedPath(canonicalRoot, candidateCanonical)) {
          throw new DaemonError(
            "INVALID_PARAMS",
            `Session path '${rawPath}' escapes the sessions directory via symlink`,
          );
        }
      } catch (err) {
        if (err instanceof DaemonError) throw err;
        // Parent may not exist yet; lexical check already enforced containment.
      }
    }

    return resolvedTarget;
  }

  async renameSession(
    params: DaemonMethodMap["sessions.rename"]["params"],
  ): Promise<DaemonMethodMap["sessions.rename"]["result"]> {
    if (typeof params.name !== "string" || params.name.trim().length === 0) {
      throw new DaemonError("INVALID_PARAMS", "sessions.rename requires a non-empty 'name'");
    }
    const trimmedName = params.name.trim();
    const resolvedPath = await this.assertValidSessionPath(params.sessionPath, true);

    // 1. Always persist customTitle in desktop meta
    await this.deps.desktopStore.updateSessionMeta(resolvedPath, { customTitle: trimmedName });

    // 2. Safely append Pi v3 session_info JSONL entry when file is not actively owned by a live RPC process
    if (!this.deps.isSessionPathLive(resolvedPath)) {
      try {
        const raw = await readFile(resolvedPath, "utf8");
        const parsed = parseSessionJsonl(raw);
        if (parsed.header && (parsed.header.version ?? 0) >= 3) {
          const lastEntry = parsed.entries[parsed.entries.length - 1];
          const infoEntry: SessionInfoEntry = {
            type: "session_info",
            id: randomUUID().replace(/-/g, "").slice(0, 8),
            parentId: lastEntry ? lastEntry.id : null,
            timestamp: new Date().toISOString(),
            name: trimmedName,
          };
          const prefix = raw.length > 0 && !raw.endsWith("\n") ? "\n" : "";
          await appendFile(
            resolvedPath,
            `${prefix}${serializeJsonlRecord({ ...infoEntry })}`,
            "utf8",
          );
        }
      } catch {
        // Keep customTitle in desktop meta if file is temporarily locked/unwritable
      }
    }

    this.deps.invalidateSessionCache(resolvedPath);
    this.deps.notifyProjectsUpdated("session_modified");

    return {
      sessionPath: resolvedPath,
      name: trimmedName,
    };
  }

  async deleteSessions(
    params: DaemonMethodMap["sessions.delete"]["params"],
  ): Promise<DaemonMethodMap["sessions.delete"]["result"]> {
    if (!Array.isArray(params.sessionPaths) || params.sessionPaths.length === 0) {
      throw new DaemonError(
        "INVALID_PARAMS",
        "sessions.delete requires a non-empty 'sessionPaths' array",
      );
    }

    // Validate ALL paths up front so a single traversal attempt aborts cleanly
    const validatedPaths: string[] = [];
    const seen = new Set<string>();
    for (const rawPath of params.sessionPaths) {
      const resolvedPath = await this.assertValidSessionPath(rawPath, false);
      if (!seen.has(resolvedPath)) {
        seen.add(resolvedPath);
        validatedPaths.push(resolvedPath);
      }
    }

    const trashToken = `trash-${Date.now()}-${randomUUID().slice(0, 8)}`;
    const trashBatchDir = join(this.trashRoot, trashToken);
    const manifestEntries: TrashManifestEntry[] = [];
    const deletedPaths: string[] = [];

    for (let i = 0; i < validatedPaths.length; i++) {
      const sessionPath = validatedPaths[i]!;

      // Verify file exists before moving
      let fileStat;
      try {
        fileStat = await stat(sessionPath);
      } catch {
        continue;
      }
      if (!fileStat.isFile()) continue;

      // Verify symlink target does not escape sessionsDir
      const canonicalRoot = await realpath(this.sessionsDir);
      const canonicalTarget = await realpath(sessionPath);
      if (!isContainedPath(canonicalRoot, canonicalTarget)) {
        throw new DaemonError(
          "INVALID_PARAMS",
          `Session path '${sessionPath}' escapes the sessions directory via symlink`,
        );
      }

      // Close any live RPC session attached to this file first
      if (this.deps.isSessionPathLive(sessionPath)) {
        await this.deps.closeLiveBySessionPath(sessionPath);
      }

      const trashFileName = `${i}_${basename(sessionPath)}`;
      const trashDest = join(trashBatchDir, trashFileName);
      await moveFileSafe(sessionPath, trashDest);

      manifestEntries.push({
        originalPath: sessionPath,
        trashFileName,
      });
      deletedPaths.push(sessionPath);
      this.deps.invalidateSessionCache(sessionPath);
    }

    if (manifestEntries.length > 0) {
      const manifest: TrashManifest = {
        version: 1,
        trashToken,
        deletedAt: new Date().toISOString(),
        entries: manifestEntries,
      };
      await mkdir(trashBatchDir, { recursive: true });
      await writeFile(
        join(trashBatchDir, "manifest.json"),
        `${JSON.stringify(manifest, null, 2)}\n`,
        "utf8",
      );
      this.deps.notifyProjectsUpdated("session_deleted");
    }

    return {
      deletedPaths,
      trashToken,
      count: deletedPaths.length,
    };
  }

  async restoreSessions(
    params: DaemonMethodMap["sessions.restore"]["params"],
  ): Promise<DaemonMethodMap["sessions.restore"]["result"]> {
    if (
      typeof params.trashToken !== "string" ||
      params.trashToken.trim().length === 0 ||
      !TRASH_TOKEN_REGEX.test(params.trashToken)
    ) {
      throw new DaemonError("INVALID_PARAMS", "sessions.restore requires a valid 'trashToken'");
    }

    const trashBatchDir = resolve(this.trashRoot, params.trashToken);
    if (!isContainedPath(this.trashRoot, trashBatchDir)) {
      throw new DaemonError("INVALID_PARAMS", "Invalid trashToken path");
    }

    const manifestPath = join(trashBatchDir, "manifest.json");
    let manifest: TrashManifest;
    try {
      const raw = await readFile(manifestPath, "utf8");
      manifest = JSON.parse(raw) as TrashManifest;
    } catch {
      throw new DaemonError("FS_ERROR", `Trash batch '${params.trashToken}' not found or invalid`);
    }

    if (!manifest || !Array.isArray(manifest.entries)) {
      throw new DaemonError("FS_ERROR", `Trash manifest for '${params.trashToken}' is corrupted`);
    }

    const restoredPaths: string[] = [];

    for (const entry of manifest.entries) {
      if (
        typeof entry.originalPath !== "string" ||
        typeof entry.trashFileName !== "string" ||
        entry.trashFileName.includes("/") ||
        entry.trashFileName.includes("\\") ||
        entry.trashFileName.includes("..")
      ) {
        continue;
      }

      const targetPath = await this.assertValidSessionPath(entry.originalPath, false);
      const srcPath = resolve(trashBatchDir, entry.trashFileName);
      if (!isContainedPath(trashBatchDir, srcPath)) continue;

      try {
        await moveFileSafe(srcPath, targetPath);
        restoredPaths.push(targetPath);
        this.deps.invalidateSessionCache(targetPath);
      } catch {
        // Continue restoring remaining entries even if one file is missing
      }
    }

    await rm(trashBatchDir, { recursive: true, force: true }).catch(() => {});

    if (restoredPaths.length > 0) {
      this.deps.notifyProjectsUpdated("session_created");
    }

    return {
      restoredPaths,
      count: restoredPaths.length,
    };
  }

  async updateSessionMeta(
    params: DaemonMethodMap["sessions.update_meta"]["params"],
  ): Promise<DaemonMethodMap["sessions.update_meta"]["result"]> {
    const resolvedPath = await this.assertValidSessionPath(params.sessionPath, false);

    if (params.pinned !== undefined && typeof params.pinned !== "boolean") {
      throw new DaemonError("INVALID_PARAMS", "pinned must be a boolean");
    }
    if (params.archived !== undefined && typeof params.archived !== "boolean") {
      throw new DaemonError("INVALID_PARAMS", "archived must be a boolean");
    }
    if (
      params.customTitle !== undefined &&
      params.customTitle !== null &&
      typeof params.customTitle !== "string"
    ) {
      throw new DaemonError("INVALID_PARAMS", "customTitle must be a string or null");
    }

    const result = await this.deps.desktopStore.updateSessionMeta(resolvedPath, {
      pinned: params.pinned,
      archived: params.archived,
      customTitle: params.customTitle,
    });

    this.deps.invalidateSessionCache(resolvedPath);
    this.deps.notifyProjectsUpdated("session_modified");
    return result;
  }

  async exportMarkdown(
    params: DaemonMethodMap["sessions.export_markdown"]["params"],
  ): Promise<DaemonMethodMap["sessions.export_markdown"]["result"]> {
    const resolvedPath = await this.assertValidSessionPath(params.sessionPath, true);

    let raw: string;
    try {
      raw = await readFile(resolvedPath, "utf8");
    } catch (err) {
      throw new DaemonError(
        "FS_ERROR",
        `Failed to read session file: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    const parsed = parseSessionJsonl(raw);
    if (!parsed.header) {
      throw new DaemonError(
        "FS_ERROR",
        `Session file '${resolvedPath}' does not contain a valid Pi session header`,
      );
    }

    const tree = buildSessionTree({
      sessionPath: resolvedPath,
      header: parsed.header,
      entries: parsed.entries,
    });

    const entryById = new Map<string, SessionEntry>();
    for (const entry of parsed.entries) {
      entryById.set(entry.id, entry);
    }

    const meta = await this.deps.desktopStore.getSessionMeta(resolvedPath);
    let sessionInfoName: string | undefined;
    let firstUserPrompt = "";
    let lastModel: string | undefined;

    const activeEntries: SessionEntry[] = [];
    for (const id of tree.activeBranchIds) {
      const entry = entryById.get(id);
      if (!entry) continue;
      activeEntries.push(entry);

      if (entry.type === "session_info" && entry.name) {
        sessionInfoName = entry.name;
      } else if (entry.type === "model_change") {
        lastModel = `${entry.provider}/${entry.modelId}`;
      } else if (entry.type === "message") {
        if (entry.message.role === "user" && !firstUserPrompt) {
          firstUserPrompt =
            typeof entry.message.content === "string"
              ? entry.message.content
              : entry.message.content
                  .filter((b) => b.type === "text")
                  .map((b) => (b.type === "text" ? b.text : ""))
                  .join(" ");
        } else if (entry.message.role === "assistant") {
          lastModel = `${entry.message.provider}/${entry.message.model}`;
        }
      }
    }

    const title =
      cleanSessionTitle(firstUserPrompt, meta.customTitle ?? sessionInfoName) ||
      `Pi Session ${parsed.header.id}`;

    const mdSections: string[] = [];
    mdSections.push(`# ${title}`);

    const metaLines = [
      `- **Session ID:** \`${parsed.header.id}\``,
      `- **Date:** ${parsed.header.timestamp}`,
      `- **Workspace:** \`${parsed.header.cwd}\``,
    ];
    if (lastModel) {
      metaLines.push(`- **Model:** \`${lastModel}\``);
    }
    mdSections.push(metaLines.join("\n"));
    mdSections.push("---");

    for (const entry of activeEntries) {
      if (entry.type === "message") {
        const rendered = formatMessageMarkdown(entry.message);
        if (rendered) mdSections.push(rendered);
      } else if (entry.type === "compaction") {
        mdSections.push(`> **Compaction Summary (${entry.tokensBefore} tokens):** ${entry.summary}`);
      } else if (entry.type === "branch_summary") {
        mdSections.push(`> **Branch Summary:** ${entry.summary}`);
      }
    }

    const markdown = `${mdSections.join("\n\n")}\n`;
    const filename = sanitizeExportFilename(title, parsed.header.timestamp, parsed.header.id);

    return { filename, markdown };
  }
}
