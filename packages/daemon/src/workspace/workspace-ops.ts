import { execFile } from "node:child_process";
import { open, readdir, realpath, stat } from "node:fs/promises";
import { extname, isAbsolute, join, posix, relative, resolve, sep } from "node:path";
import { promisify } from "node:util";
import type {
  DaemonMethodMap,
  GitBranchInfo,
  WorkspaceFileEntry,
} from "@pi-desktop/shared";
import { DaemonError } from "../errors.js";

const execFileAsync = promisify(execFile);

const DEFAULT_MAX_FILES = 400;
const MAX_ALLOWED_FILES = 5000;
const FALLBACK_SCAN_CAP = 20_000;
const DEFAULT_MAX_READ_BYTES = 256 * 1024;
const MAX_ALLOWED_READ_BYTES = 4 * 1024 * 1024;
const BINARY_CHECK_BYTES = 4096;

const IGNORED_DIRS = new Set([
  ".git",
  "node_modules",
  "dist",
  ".next",
  "build",
  ".turbo",
  ".cache",
  "coverage",
]);

function toPosixPath(p: string): string {
  return sep === "/" ? p : p.split(sep).join("/");
}

function getExtension(name: string): string | undefined {
  const ext = extname(name);
  if (!ext || ext === ".") return undefined;
  return ext.slice(1).toLowerCase();
}

function isContainedPath(rootDir: string, candidatePath: string): boolean {
  const rel = relative(rootDir, candidatePath);
  return rel.length > 0 && !rel.startsWith("..") && !isAbsolute(rel);
}

async function assertExistingDirectory(cwd: unknown, methodName: string): Promise<string> {
  if (typeof cwd !== "string" || cwd.trim().length === 0 || cwd.includes("\0")) {
    throw new DaemonError("INVALID_PARAMS", `${methodName} requires a non-empty 'cwd' string`);
  }
  const resolvedCwd = resolve(cwd);
  try {
    const s = await stat(resolvedCwd);
    if (!s.isDirectory()) {
      throw new DaemonError("FS_ERROR", `Workspace path is not a directory: '${resolvedCwd}'`);
    }
  } catch (err) {
    if (err instanceof DaemonError) throw err;
    throw new DaemonError("FS_ERROR", `Workspace directory not found: '${resolvedCwd}'`);
  }
  return resolvedCwd;
}

async function isGitRepository(cwd: string): Promise<boolean> {
  try {
    const { stdout } = await execFileAsync("git", ["rev-parse", "--is-inside-work-tree"], {
      cwd,
      timeout: 3000,
      encoding: "utf8",
      windowsHide: true,
    });
    return stdout.trim() === "true";
  } catch {
    return false;
  }
}

function scoreMatch(entry: WorkspaceFileEntry, queryLower: string): number {
  const nameLower = entry.name.toLowerCase();
  const pathLower = entry.relativePath.toLowerCase();

  if (nameLower === queryLower) return 1000;
  if (nameLower.startsWith(queryLower)) return 850;
  const nameSubIdx = nameLower.indexOf(queryLower);
  if (nameSubIdx !== -1) return 700 - nameSubIdx;

  const pathSubIdx = pathLower.indexOf(queryLower);
  if (pathSubIdx !== -1) return 500 - Math.min(200, pathSubIdx);

  // Fuzzy subsequence match across relativePath
  let qi = 0;
  let consecutive = 0;
  let maxConsecutive = 0;
  for (let pi = 0; pi < pathLower.length && qi < queryLower.length; pi++) {
    if (pathLower[pi] === queryLower[qi]) {
      qi += 1;
      consecutive += 1;
      if (consecutive > maxConsecutive) maxConsecutive = consecutive;
    } else {
      consecutive = 0;
    }
  }
  if (qi === queryLower.length) {
    return 200 + maxConsecutive * 10 - Math.min(150, pathLower.length);
  }

  return 0;
}

async function listFilesViaGit(
  cwd: string,
  includeDirectories: boolean,
): Promise<WorkspaceFileEntry[] | null> {
  try {
    const { stdout } = await execFileAsync(
      "git",
      ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
      {
        cwd,
        timeout: 8000,
        maxBuffer: 16 * 1024 * 1024,
        encoding: "utf8",
        windowsHide: true,
      },
    );

    const rawPaths = stdout.split("\0").filter((p) => p.length > 0);
    const entries: WorkspaceFileEntry[] = [];
    const seenDirs = new Set<string>();

    for (const rawRel of rawPaths) {
      const normalizedRel = toPosixPath(rawRel);
      const name = posix.basename(normalizedRel);
      const ext = getExtension(name);
      const fileEntry: WorkspaceFileEntry = {
        relativePath: normalizedRel,
        name,
        isDirectory: false,
      };
      if (ext) fileEntry.extension = ext;
      entries.push(fileEntry);

      if (includeDirectories) {
        let parent = posix.dirname(normalizedRel);
        while (parent && parent !== "." && !seenDirs.has(parent)) {
          seenDirs.add(parent);
          entries.push({
            relativePath: parent,
            name: posix.basename(parent),
            isDirectory: true,
          });
          parent = posix.dirname(parent);
        }
      }
    }

    return entries;
  } catch {
    return null;
  }
}

async function listFilesViaFsWalk(
  cwd: string,
  includeDirectories: boolean,
): Promise<{ entries: WorkspaceFileEntry[]; hitScanCap: boolean }> {
  const entries: WorkspaceFileEntry[] = [];
  let hitScanCap = false;

  const walk = async (dirPath: string, relPrefix: string): Promise<void> => {
    if (entries.length >= FALLBACK_SCAN_CAP) {
      hitScanCap = true;
      return;
    }

    let dirEntries;
    try {
      dirEntries = await readdir(dirPath, { withFileTypes: true });
    } catch {
      return;
    }

    for (const dirent of dirEntries) {
      if (entries.length >= FALLBACK_SCAN_CAP) {
        hitScanCap = true;
        return;
      }

      if (dirent.isDirectory()) {
        if (IGNORED_DIRS.has(dirent.name)) continue;
        const relPath = relPrefix ? `${relPrefix}/${dirent.name}` : dirent.name;
        if (includeDirectories) {
          entries.push({
            relativePath: relPath,
            name: dirent.name,
            isDirectory: true,
          });
        }
        await walk(join(dirPath, dirent.name), relPath);
      } else if (dirent.isFile()) {
        const relPath = relPrefix ? `${relPrefix}/${dirent.name}` : dirent.name;
        const ext = getExtension(dirent.name);
        const item: WorkspaceFileEntry = {
          relativePath: relPath,
          name: dirent.name,
          isDirectory: false,
        };
        if (ext) item.extension = ext;
        entries.push(item);
      }
    }
  };

  await walk(cwd, "");
  return { entries, hitScanCap };
}

/**
 * List workspace files quickly using `git ls-files` inside Git repos or a safe
 * recursive filesystem walk otherwise, with optional query filtering and cap.
 */
export async function listWorkspaceFiles(
  params: DaemonMethodMap["workspace.list_files"]["params"],
): Promise<DaemonMethodMap["workspace.list_files"]["result"]> {
  const resolvedCwd = await assertExistingDirectory(params.cwd, "workspace.list_files");
  const includeDirectories = params.includeDirectories ?? false;
  const maxResults =
    typeof params.maxResults === "number" && Number.isFinite(params.maxResults)
      ? Math.min(MAX_ALLOWED_FILES, Math.max(1, Math.floor(params.maxResults)))
      : DEFAULT_MAX_FILES;
  const query = typeof params.query === "string" ? params.query.trim().toLowerCase() : "";

  let allEntries: WorkspaceFileEntry[] | null = null;
  let hitScanCap = false;

  if (await isGitRepository(resolvedCwd)) {
    allEntries = await listFilesViaGit(resolvedCwd, includeDirectories);
  }
  if (!allEntries) {
    const walked = await listFilesViaFsWalk(resolvedCwd, includeDirectories);
    allEntries = walked.entries;
    hitScanCap = walked.hitScanCap;
  }

  let matched: WorkspaceFileEntry[];
  if (query.length > 0) {
    const scored: Array<{ entry: WorkspaceFileEntry; score: number }> = [];
    for (const entry of allEntries) {
      const score = scoreMatch(entry, query);
      if (score > 0) {
        scored.push({ entry, score });
      }
    }
    scored.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (a.entry.relativePath.length !== b.entry.relativePath.length) {
        return a.entry.relativePath.length - b.entry.relativePath.length;
      }
      return a.entry.relativePath.localeCompare(b.entry.relativePath);
    });
    matched = scored.map((s) => s.entry);
  } else {
    matched = allEntries.sort((a, b) => a.relativePath.localeCompare(b.relativePath));
  }

  const truncated = hitScanCap || matched.length > maxResults;
  const sliced = matched.slice(0, maxResults);

  // Populate file sizes for the bounded returned slice
  await Promise.all(
    sliced.map(async (entry) => {
      if (entry.isDirectory) return;
      try {
        const s = await stat(join(resolvedCwd, entry.relativePath));
        entry.size = s.size;
      } catch {
        // File might have been deleted between git ls-files and stat
      }
    }),
  );

  return {
    cwd: resolvedCwd,
    files: sliced,
    truncated,
  };
}

/**
 * Safely read a UTF-8 file inside `cwd` with strict containment & symlink-escape
 * checks, binary detection (null bytes in first 4KB), and byte-size cap.
 */
export async function readWorkspaceFile(
  params: DaemonMethodMap["workspace.read_file"]["params"],
): Promise<DaemonMethodMap["workspace.read_file"]["result"]> {
  const resolvedCwd = await assertExistingDirectory(params.cwd, "workspace.read_file");

  if (
    typeof params.relativePath !== "string" ||
    params.relativePath.trim().length === 0 ||
    params.relativePath.includes("\0")
  ) {
    throw new DaemonError(
      "INVALID_PARAMS",
      "workspace.read_file requires a valid non-empty 'relativePath'",
    );
  }

  if (isAbsolute(params.relativePath)) {
    throw new DaemonError(
      "INVALID_PARAMS",
      "workspace.read_file 'relativePath' must be relative to cwd",
    );
  }

  const rootReal = await realpath(resolvedCwd);
  const candidate = resolve(rootReal, params.relativePath);
  if (!isContainedPath(rootReal, candidate)) {
    throw new DaemonError(
      "INVALID_PARAMS",
      `Path '${params.relativePath}' escapes workspace directory`,
    );
  }

  let targetReal: string;
  try {
    targetReal = await realpath(candidate);
  } catch {
    throw new DaemonError("FS_ERROR", `File not found: '${params.relativePath}'`);
  }

  if (!isContainedPath(rootReal, targetReal)) {
    throw new DaemonError(
      "INVALID_PARAMS",
      `Path '${params.relativePath}' escapes workspace directory via symlink`,
    );
  }

  const fileStat = await stat(targetReal);
  if (!fileStat.isFile()) {
    throw new DaemonError("INVALID_PARAMS", `Path '${params.relativePath}' is not a regular file`);
  }

  const maxBytes =
    typeof params.maxBytes === "number" && Number.isFinite(params.maxBytes)
      ? Math.min(MAX_ALLOWED_READ_BYTES, Math.max(1, Math.floor(params.maxBytes)))
      : DEFAULT_MAX_READ_BYTES;

  const normalizedRel = toPosixPath(relative(rootReal, targetReal));

  if (fileStat.size === 0) {
    return {
      relativePath: normalizedRel,
      content: "",
      truncated: false,
      binary: false,
      size: 0,
    };
  }

  const bytesToRead = Math.min(fileStat.size, maxBytes);
  const buffer = Buffer.allocUnsafe(bytesToRead);

  const fh = await open(targetReal, "r");
  let bytesRead = 0;
  try {
    while (bytesRead < bytesToRead) {
      const res = await fh.read(buffer, bytesRead, bytesToRead - bytesRead, bytesRead);
      if (res.bytesRead === 0) break;
      bytesRead += res.bytesRead;
    }
  } finally {
    await fh.close();
  }

  const slice = buffer.subarray(0, bytesRead);
  const probeLen = Math.min(bytesRead, BINARY_CHECK_BYTES);
  let isBinary = false;
  for (let i = 0; i < probeLen; i++) {
    if (slice[i] === 0) {
      isBinary = true;
      break;
    }
  }

  if (isBinary) {
    return {
      relativePath: normalizedRel,
      content: "",
      truncated: false,
      binary: true,
      size: fileStat.size,
    };
  }

  return {
    relativePath: normalizedRel,
    content: slice.toString("utf8"),
    truncated: fileStat.size > maxBytes,
    binary: false,
    size: fileStat.size,
  };
}

function parseTrackCounts(track: string): { ahead?: number; behind?: number } {
  const result: { ahead?: number; behind?: number } = {};
  const aheadMatch = track.match(/ahead\s+(\d+)/);
  const behindMatch = track.match(/behind\s+(\d+)/);
  if (aheadMatch?.[1]) result.ahead = Number.parseInt(aheadMatch[1], 10);
  if (behindMatch?.[1]) result.behind = Number.parseInt(behindMatch[1], 10);
  return result;
}

/**
 * Inspect local Git branches, upstream tracking info, and ahead/behind counts
 * using `execFile` (no shell interpolation).
 */
export async function getWorkspaceGitBranches(
  params: DaemonMethodMap["workspace.git_branches"]["params"],
): Promise<DaemonMethodMap["workspace.git_branches"]["result"]> {
  const resolvedCwd = await assertExistingDirectory(params.cwd, "workspace.git_branches");

  if (!(await isGitRepository(resolvedCwd))) {
    return { isGitRepo: false, branches: [] };
  }

  let currentBranch: string | undefined;
  let statusUpstream: string | undefined;
  let statusAhead: number | undefined;
  let statusBehind: number | undefined;

  try {
    const { stdout: statusOut } = await execFileAsync(
      "git",
      ["status", "--porcelain=v2", "--branch"],
      { cwd: resolvedCwd, timeout: 4000, encoding: "utf8", windowsHide: true },
    );

    for (const line of statusOut.split(/\r?\n/)) {
      if (line.startsWith("# branch.head ")) {
        const head = line.slice("# branch.head ".length).trim();
        if (head && head !== "(detached)") {
          currentBranch = head;
        }
      } else if (line.startsWith("# branch.upstream ")) {
        const up = line.slice("# branch.upstream ".length).trim();
        if (up) statusUpstream = up;
      } else if (line.startsWith("# branch.ab ")) {
        const abMatch = line.match(/\+(\d+)\s+-(\d+)/);
        if (abMatch?.[1] && abMatch[2]) {
          statusAhead = Number.parseInt(abMatch[1], 10);
          statusBehind = Number.parseInt(abMatch[2], 10);
        }
      }
    }
  } catch {
    // Non-fatal; continue with `git branch`
  }

  const branches: GitBranchInfo[] = [];

  try {
    const { stdout: branchOut } = await execFileAsync(
      "git",
      ["branch", "--format=%(HEAD)\t%(refname:short)\t%(upstream:short)\t%(upstream:track)"],
      { cwd: resolvedCwd, timeout: 4000, encoding: "utf8", windowsHide: true },
    );

    for (const line of branchOut.split(/\r?\n/)) {
      if (!line.trim()) continue;
      const [headMarker, name, upstream, track] = line.split("\t");
      if (!name) continue;
      const current = headMarker === "*";
      if (current && !currentBranch) {
        currentBranch = name;
      }

      const info: GitBranchInfo = { name, current };
      const effectiveUpstream = upstream || (current ? statusUpstream : undefined);
      if (effectiveUpstream) info.upstream = effectiveUpstream;

      const trackCounts = track ? parseTrackCounts(track) : {};
      const ahead = trackCounts.ahead ?? (current ? statusAhead : undefined);
      const behind = trackCounts.behind ?? (current ? statusBehind : undefined);
      if (ahead !== undefined) info.ahead = ahead;
      if (behind !== undefined) info.behind = behind;

      branches.push(info);
    }
  } catch {
    // Could be an unborn repo with no commits yet
  }

  // Handle unborn repository where `git branch` outputs nothing yet `git status` reports branch.head
  if (branches.length === 0 && currentBranch) {
    const unborn: GitBranchInfo = { name: currentBranch, current: true };
    if (statusUpstream) unborn.upstream = statusUpstream;
    if (statusAhead !== undefined) unborn.ahead = statusAhead;
    if (statusBehind !== undefined) unborn.behind = statusBehind;
    branches.push(unborn);
  }

  branches.sort((a, b) => {
    if (a.current !== b.current) return a.current ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  const result: DaemonMethodMap["workspace.git_branches"]["result"] = {
    isGitRepo: true,
    branches,
  };
  if (currentBranch) {
    result.currentBranch = currentBranch;
  }
  return result;
}
