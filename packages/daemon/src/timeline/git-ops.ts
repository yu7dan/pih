import { execFile, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { chmod, mkdir, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { promisify } from "node:util";
import type {
  DiffHunk,
  DiffLine,
  FileChangeStatus,
  FileDiffDetail,
  FileDiffSummary,
  GitWorkingTreeStatus,
} from "@pi-desktop/shared";
import { DaemonError } from "../errors.js";

const execFileAsync = promisify(execFile);

const GIT_MAX_BUFFER = 20 * 1024 * 1024;
const MAX_RAW_DIFF_BYTES = 512 * 1024;

function gitEnv(extra?: Record<string, string>): NodeJS.ProcessEnv {
  return {
    ...process.env,
    GIT_TERMINAL_PROMPT: "0",
    LC_ALL: "C",
    ...extra,
  };
}

async function runGit(
  cwd: string,
  args: string[],
  extraEnv?: Record<string, string>,
): Promise<{ stdout: string; stderr: string }> {
  const { stdout, stderr } = await execFileAsync("git", args, {
    cwd,
    env: gitEnv(extraEnv),
    encoding: "utf8",
    maxBuffer: GIT_MAX_BUFFER,
    windowsHide: true,
  });
  return { stdout, stderr };
}

async function runGitBuffer(
  cwd: string,
  args: string[],
  extraEnv?: Record<string, string>,
): Promise<Buffer> {
  const { stdout } = await execFileAsync("git", args, {
    cwd,
    env: gitEnv(extraEnv),
    encoding: "buffer",
    maxBuffer: GIT_MAX_BUFFER,
    windowsHide: true,
  });
  return stdout;
}

async function runGitWithStdin(cwd: string, args: string[], input: string): Promise<string> {
  return new Promise((resolvePromise, rejectPromise) => {
    const child = spawn("git", args, {
      cwd,
      env: gitEnv(),
      stdio: ["pipe", "pipe", "pipe"],
      windowsHide: true,
    });
    let stdout = "";
    let stderr = "";

    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk: string) => {
      stderr += chunk;
    });
    child.on("error", (err) => rejectPromise(err));
    child.on("exit", (code) => {
      if (code === 0) {
        resolvePromise(stdout);
      } else {
        rejectPromise(new Error(stderr.trim() || `git ${args[0] ?? ""} exited with code ${String(code)}`));
      }
    });

    child.stdin.end(input, "utf8");
  });
}

function assertSafeRepoRelativePath(repoRoot: string, filePath: string): string {
  if (!filePath || filePath.trim().length === 0) {
    throw new DaemonError("INVALID_PARAMS", "filePath must be a non-empty string");
  }
  const normalized = filePath.replace(/\\/g, "/");
  if (isAbsolute(normalized) || normalized.startsWith("/")) {
    throw new DaemonError("INVALID_PARAMS", `filePath must be repo-relative: '${filePath}'`);
  }
  const abs = resolve(repoRoot, normalized);
  const rel = relative(repoRoot, abs);
  if (rel.startsWith("..") || isAbsolute(rel)) {
    throw new DaemonError("INVALID_PARAMS", `filePath escapes repository root: '${filePath}'`);
  }
  return rel.replace(/\\/g, "/");
}

function mapGitStatusCode(code: string): FileChangeStatus {
  const lead = code.charAt(0).toUpperCase();
  switch (lead) {
    case "A":
      return "added";
    case "M":
      return "modified";
    case "D":
      return "deleted";
    case "R":
      return "renamed";
    case "C":
      return "copied";
    case "T":
      return "typechange";
    default:
      return "modified";
  }
}

/**
 * Resolve the Git repository root for `cwd`, or `null` if `cwd` is not inside a Git repo.
 */
export async function resolveGitRepoRoot(cwd: string): Promise<string | null> {
  try {
    const dirStat = await stat(cwd);
    if (!dirStat.isDirectory()) return null;
  } catch {
    return null;
  }

  try {
    const { stdout } = await runGit(cwd, ["rev-parse", "--show-toplevel"]);
    const root = stdout.trim();
    return root.length > 0 ? root : null;
  } catch {
    return null;
  }
}

/**
 * Inspect working-tree status for `cwd`. Gracefully degrades for non-git directories.
 */
export async function getGitWorkingTreeStatus(cwd: string): Promise<GitWorkingTreeStatus> {
  const repoRoot = await resolveGitRepoRoot(cwd);
  if (!repoRoot) {
    return {
      isGitRepo: false,
      stagedCount: 0,
      unstagedCount: 0,
      untrackedCount: 0,
      hasConflicts: false,
      isDirty: false,
    };
  }

  let stdout: string;
  try {
    const res = await runGit(repoRoot, ["status", "--porcelain=v2", "--branch"]);
    stdout = res.stdout;
  } catch {
    return {
      isGitRepo: true,
      repoRoot,
      stagedCount: 0,
      unstagedCount: 0,
      untrackedCount: 0,
      hasConflicts: false,
      isDirty: false,
    };
  }

  let branch: string | undefined;
  let headCommit: string | undefined;
  let detached = false;
  let ahead: number | undefined;
  let behind: number | undefined;
  let stagedCount = 0;
  let unstagedCount = 0;
  let untrackedCount = 0;
  let hasConflicts = false;

  for (const line of stdout.split(/\r?\n/)) {
    if (line.length === 0) continue;

    if (line.startsWith("# branch.oid ")) {
      const oid = line.slice("# branch.oid ".length).trim();
      if (oid && oid !== "(initial)") {
        headCommit = oid;
      }
      continue;
    }

    if (line.startsWith("# branch.head ")) {
      const head = line.slice("# branch.head ".length).trim();
      if (head === "(detached)") {
        detached = true;
      } else if (head.length > 0) {
        branch = head;
      }
      continue;
    }

    if (line.startsWith("# branch.ab ")) {
      const match = /\+(\d+)\s+-(\d+)/.exec(line);
      if (match) {
        ahead = Number.parseInt(match[1]!, 10);
        behind = Number.parseInt(match[2]!, 10);
      }
      continue;
    }

    if (line.startsWith("1 ") || line.startsWith("2 ")) {
      const xy = line.slice(2, 4);
      if (xy.charAt(0) !== ".") stagedCount += 1;
      if (xy.charAt(1) !== ".") unstagedCount += 1;
      continue;
    }

    if (line.startsWith("u ")) {
      hasConflicts = true;
      unstagedCount += 1;
      continue;
    }

    if (line.startsWith("? ")) {
      untrackedCount += 1;
      continue;
    }
  }

  const status: GitWorkingTreeStatus = {
    isGitRepo: true,
    repoRoot,
    detached,
    stagedCount,
    unstagedCount,
    untrackedCount,
    hasConflicts,
    isDirty: stagedCount > 0 || unstagedCount > 0 || untrackedCount > 0 || hasConflicts,
  };
  if (branch !== undefined) status.branch = branch;
  if (headCommit !== undefined) status.headCommit = headCommit;
  if (ahead !== undefined) status.ahead = ahead;
  if (behind !== undefined) status.behind = behind;

  return status;
}

/**
 * Non-invasively capture the entire working tree (tracked + non-ignored untracked files)
 * as an immutable Git tree SHA using a temporary `GIT_INDEX_FILE` outside `.git/`.
 *
 * NEVER touches the user's real `.git/index`, `HEAD`, branches, or stash.
 */
export async function captureWorkingTreeSnapshot(repoRoot: string): Promise<string> {
  const tempIndexPath = join(tmpdir(), `pi-desktop-git-index-${randomUUID()}`);
  const env = { GIT_INDEX_FILE: tempIndexPath };

  try {
    // Check whether HEAD points to an existing commit (handle unborn HEAD cleanly).
    let hasHead = false;
    try {
      await runGit(repoRoot, ["rev-parse", "--verify", "HEAD"]);
      hasHead = true;
    } catch {
      hasHead = false;
    }

    if (hasHead) {
      await runGit(repoRoot, ["read-tree", "HEAD"], env);
    } else {
      await runGit(repoRoot, ["read-tree", "--empty"], env);
    }

    // Stage all working-tree tracked changes, deletions, and non-ignored untracked files into the temporary index.
    await runGit(repoRoot, ["add", "-A"], env);

    const { stdout } = await runGit(repoRoot, ["write-tree"], env);
    const treeSha = stdout.trim();
    if (!treeSha) {
      throw new Error("git write-tree returned empty SHA");
    }
    return treeSha;
  } catch (err) {
    throw new DaemonError(
      "GIT_ERROR",
      `Failed to capture non-invasive git tree snapshot: ${err instanceof Error ? err.message : String(err)}`,
    );
  } finally {
    await rm(tempIndexPath, { force: true }).catch(() => {});
    await rm(`${tempIndexPath}.lock`, { force: true }).catch(() => {});
  }
}

/**
 * Compute per-file diff summaries between two Git tree SHAs using `git diff-tree`.
 */
export async function diffTreesSummary(
  repoRoot: string,
  baseTreeRef: string,
  afterTreeRef: string,
  pathFilter?: string[],
): Promise<FileDiffSummary[]> {
  if (baseTreeRef === afterTreeRef) {
    return [];
  }

  const pathArgs = pathFilter && pathFilter.length > 0 ? ["--", ...pathFilter] : [];

  const [nameStatusRes, numstatRes] = await Promise.all([
    runGit(repoRoot, [
      "diff-tree",
      "-r",
      "--no-commit-id",
      "-z",
      "--name-status",
      "-M",
      "-C",
      baseTreeRef,
      afterTreeRef,
      ...pathArgs,
    ]),
    runGit(repoRoot, [
      "diff-tree",
      "-r",
      "--no-commit-id",
      "-z",
      "--numstat",
      "-M",
      "-C",
      baseTreeRef,
      afterTreeRef,
      ...pathArgs,
    ]),
  ]);

  // Parse `-z --name-status`
  const statusEntries = new Map<string, { status: FileChangeStatus; oldPath?: string }>();
  const nsTokens = nameStatusRes.stdout.split("\0");
  let idx = 0;
  while (idx < nsTokens.length) {
    const code = nsTokens[idx];
    if (!code) {
      idx += 1;
      continue;
    }
    const lead = code.charAt(0).toUpperCase();
    if (lead === "R" || lead === "C") {
      const oldPath = nsTokens[idx + 1];
      const newPath = nsTokens[idx + 2];
      if (oldPath && newPath) {
        statusEntries.set(newPath, { status: mapGitStatusCode(code), oldPath });
      }
      idx += 3;
    } else {
      const path = nsTokens[idx + 1];
      if (path) {
        statusEntries.set(path, { status: mapGitStatusCode(code) });
      }
      idx += 2;
    }
  }

  // Parse `-z --numstat`
  // Format:
  //   normal:  "<add>\t<del>\t<path>\0"
  //   rename:  "<add>\t<del>\t\0<oldPath>\0<newPath>\0"
  const summaries: FileDiffSummary[] = [];
  const numTokens = numstatRes.stdout.split("\0");
  let nIdx = 0;
  while (nIdx < numTokens.length) {
    const token = numTokens[nIdx];
    if (!token) {
      nIdx += 1;
      continue;
    }

    const tab1 = token.indexOf("\t");
    const tab2 = tab1 !== -1 ? token.indexOf("\t", tab1 + 1) : -1;
    if (tab1 === -1 || tab2 === -1) {
      nIdx += 1;
      continue;
    }

    const addStr = token.slice(0, tab1);
    const delStr = token.slice(tab1 + 1, tab2);
    const remainderPath = token.slice(tab2 + 1);

    let filePath: string;
    let oldPathFromNumstat: string | undefined;

    if (remainderPath.length === 0) {
      // Rename/copy entry spans the next two NUL-separated tokens.
      oldPathFromNumstat = numTokens[nIdx + 1];
      filePath = numTokens[nIdx + 2] ?? "";
      nIdx += 3;
    } else {
      filePath = remainderPath;
      nIdx += 1;
    }

    if (!filePath) continue;

    const isBinary = addStr === "-" && delStr === "-";
    const additions = isBinary ? 0 : Number.parseInt(addStr, 10) || 0;
    const deletions = isBinary ? 0 : Number.parseInt(delStr, 10) || 0;
    const statusInfo = statusEntries.get(filePath);

    const summary: FileDiffSummary = {
      path: filePath,
      status: statusInfo?.status ?? "modified",
      additions,
      deletions,
      isBinary,
    };
    const oldPath = statusInfo?.oldPath ?? oldPathFromNumstat;
    if (oldPath !== undefined && oldPath !== filePath) {
      summary.oldPath = oldPath;
    }
    summaries.push(summary);
  }

  return summaries;
}

const HUNK_HEADER_RE = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@(?:\s?(.*))?$/;

/**
 * Parse a unified diff string into structured `DiffHunk[]` and `DiffLine[]` entries.
 */
export function parseUnifiedDiff(raw: string): DiffHunk[] {
  const hunks: DiffHunk[] = [];
  let currentHunk: DiffHunk | null = null;
  let oldLine = 0;
  let newLine = 0;

  const lines = raw.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const headerMatch = HUNK_HEADER_RE.exec(line);
    if (headerMatch) {
      const oldStart = Number.parseInt(headerMatch[1]!, 10);
      const oldLines = headerMatch[2] !== undefined ? Number.parseInt(headerMatch[2], 10) : 1;
      const newStart = Number.parseInt(headerMatch[3]!, 10);
      const newLines = headerMatch[4] !== undefined ? Number.parseInt(headerMatch[4], 10) : 1;
      const section = headerMatch[5]?.trim();

      currentHunk = {
        header: line,
        oldStart,
        oldLines,
        newStart,
        newLines,
        lines: [],
      };
      if (section && section.length > 0) {
        currentHunk.sectionHeader = section;
      }
      oldLine = oldStart;
      newLine = newStart;
      hunks.push(currentHunk);
      continue;
    }

    if (!currentHunk) continue;

    // Stop current hunk if a new file header begins.
    if (line.startsWith("diff --git ")) {
      currentHunk = null;
      continue;
    }

    // Trailing empty line at EOF after final `\n` is not part of the hunk.
    if (line.length === 0 && i === lines.length - 1) {
      continue;
    }

    const prefix = line.charAt(0);
    if (prefix === "+") {
      const diffLine: DiffLine = {
        kind: "add",
        content: line.slice(1),
        oldLineNumber: null,
        newLineNumber: newLine++,
      };
      currentHunk.lines.push(diffLine);
    } else if (prefix === "-") {
      const diffLine: DiffLine = {
        kind: "delete",
        content: line.slice(1),
        oldLineNumber: oldLine++,
        newLineNumber: null,
      };
      currentHunk.lines.push(diffLine);
    } else if (prefix === " ") {
      const diffLine: DiffLine = {
        kind: "context",
        content: line.slice(1),
        oldLineNumber: oldLine++,
        newLineNumber: newLine++,
      };
      currentHunk.lines.push(diffLine);
    } else if (prefix === "\\") {
      const diffLine: DiffLine = {
        kind: "no_newline",
        content: line.slice(2),
        oldLineNumber: null,
        newLineNumber: null,
      };
      currentHunk.lines.push(diffLine);
    }
  }

  return hunks;
}

/**
 * Compute structured hunk-level `FileDiffDetail` for a single file between two Git tree SHAs.
 */
export async function diffTreesFileDetail(
  repoRoot: string,
  baseTreeRef: string,
  afterTreeRef: string,
  filePath: string,
  includeRawUnifiedDiff = false,
): Promise<FileDiffDetail> {
  const safePath = assertSafeRepoRelativePath(repoRoot, filePath);
  const summaries = await diffTreesSummary(repoRoot, baseTreeRef, afterTreeRef, [safePath]);
  const baseSummary: FileDiffSummary = summaries[0] ?? {
    path: safePath,
    status: "modified",
    additions: 0,
    deletions: 0,
    isBinary: false,
  };

  if (baseSummary.isBinary) {
    return {
      ...baseSummary,
      hunks: [],
    };
  }

  const diffPaths = baseSummary.oldPath ? [baseSummary.oldPath, safePath] : [safePath];
  const { stdout } = await runGit(repoRoot, [
    "diff",
    "-U3",
    "-M",
    "-C",
    "--no-color",
    baseTreeRef,
    afterTreeRef,
    "--",
    ...diffPaths,
  ]);

  const byteSize = Buffer.byteLength(stdout, "utf8");
  let diffText = stdout;
  let truncated = false;
  let isLarge = false;

  if (byteSize > MAX_RAW_DIFF_BYTES) {
    diffText = Buffer.from(stdout, "utf8").subarray(0, MAX_RAW_DIFF_BYTES).toString("utf8");
    const lastLf = diffText.lastIndexOf("\n");
    if (lastLf > 0) {
      diffText = diffText.slice(0, lastLf);
    }
    truncated = true;
    isLarge = true;
  }

  const hunks = parseUnifiedDiff(diffText);
  const detail: FileDiffDetail = {
    ...baseSummary,
    byteSize,
    hunks,
  };
  if (isLarge) detail.isLarge = true;
  if (truncated) detail.truncated = true;
  if (includeRawUnifiedDiff) detail.rawUnifiedDiff = diffText;

  return detail;
}

/**
 * Restore a single repo-relative file in the working tree to its exact state in `treeRef`
 * (or delete it if it did not exist in `treeRef`) WITHOUT touching `.git/index`.
 */
export async function restoreFileFromTree(
  repoRoot: string,
  treeRef: string,
  filePath: string,
): Promise<void> {
  const safePath = assertSafeRepoRelativePath(repoRoot, filePath);
  const absPath = join(repoRoot, safePath);

  const { stdout } = await runGit(repoRoot, ["ls-tree", treeRef, "--", safePath]);
  const line = stdout.trim();

  if (!line) {
    // File did not exist in baseTreeRef (it was added during the turn) -> remove it.
    await rm(absPath, { force: true });
    return;
  }

  // Format: "<mode> <type> <object>\t<file>"
  const match = /^(\d+)\s+(\w+)\s+([0-9a-f]+)\t/.exec(line);
  if (!match) {
    throw new DaemonError("GIT_ERROR", `Unexpected git ls-tree output for '${safePath}'`);
  }

  const mode = match[1]!;
  const objectSha = match[3]!;
  const content = await runGitBuffer(repoRoot, ["cat-file", "blob", objectSha]);

  await mkdir(dirname(absPath), { recursive: true });
  await writeFile(absPath, content);
  if (mode === "100755") {
    await chmod(absPath, 0o755);
  }
}

/**
 * Reverse-apply a single `DiffHunk` to the working tree using `git apply --reverse`
 * (does NOT touch `.git/index`).
 */
export async function revertHunkInWorkingTree(
  repoRoot: string,
  filePath: string,
  hunk: DiffHunk,
): Promise<void> {
  const safePath = assertSafeRepoRelativePath(repoRoot, filePath);
  const patchLines: string[] = [
    `diff --git a/${safePath} b/${safePath}`,
    `--- a/${safePath}`,
    `+++ b/${safePath}`,
    hunk.header,
  ];

  for (const line of hunk.lines) {
    if (line.kind === "add") {
      patchLines.push(`+${line.content}`);
    } else if (line.kind === "delete") {
      patchLines.push(`-${line.content}`);
    } else if (line.kind === "context") {
      patchLines.push(` ${line.content}`);
    } else if (line.kind === "no_newline") {
      patchLines.push(`\\ ${line.content}`);
    }
  }

  const patch = `${patchLines.join("\n")}\n`;
  try {
    await runGitWithStdin(repoRoot, ["apply", "--reverse", "--whitespace=nowarn", "-"], patch);
  } catch (err) {
    throw new DaemonError(
      "GIT_ERROR",
      `Failed to revert hunk in '${safePath}': ${err instanceof Error ? err.message : String(err)}`,
    );
  }
}

/**
 * Checkout a git ref or restore specific paths from a ref within a workspace.
 */
export async function checkoutGitRef(
  cwd: string,
  ref: string,
  filePaths?: string[],
): Promise<{ success: boolean; checkedOutRef: string; restoredFiles: string[] }> {
  if (typeof ref !== "string" || ref.trim().length === 0) {
    throw new DaemonError("INVALID_PARAMS", "git.checkout requires a non-empty 'ref'");
  }
  const trimmedRef = ref.trim();
  if (trimmedRef.startsWith("-")) {
    throw new DaemonError("INVALID_PARAMS", `Invalid git ref '${trimmedRef}'`);
  }

  const repoRoot = await resolveGitRepoRoot(cwd);
  if (!repoRoot) {
    throw new DaemonError("GIT_ERROR", `Directory '${cwd}' is not a Git repository`);
  }

  try {
    if (filePaths && filePaths.length > 0) {
      const safePaths = filePaths.map((p) => assertSafeRepoRelativePath(repoRoot, p));
      await runGit(repoRoot, ["checkout", trimmedRef, "--", ...safePaths]);
      return {
        success: true,
        checkedOutRef: trimmedRef,
        restoredFiles: safePaths,
      };
    }

    await runGit(repoRoot, ["checkout", trimmedRef]);
    return {
      success: true,
      checkedOutRef: trimmedRef,
      restoredFiles: [],
    };
  } catch (err) {
    if (err instanceof DaemonError) throw err;
    throw new DaemonError(
      "GIT_ERROR",
      `git checkout failed: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
}
