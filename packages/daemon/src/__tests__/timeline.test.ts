import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { afterEach, describe, expect, it } from "vitest";
import { createDaemonServer, type DaemonServerHandle } from "../server.js";
import { captureWorkingTreeSnapshot } from "../timeline/git-ops.js";
import { TestDaemonClient } from "./helpers/ws-client.js";

const execFileAsync = promisify(execFile);
const __dirname = dirname(fileURLToPath(import.meta.url));
const MOCK_PI_BIN = resolve(__dirname, "helpers/mock-pi-rpc.mjs");

async function git(cwd: string, args: string[]): Promise<string> {
  const { stdout } = await execFileAsync("git", args, {
    cwd,
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: "Test User",
      GIT_AUTHOR_EMAIL: "test@example.com",
      GIT_COMMITTER_NAME: "Test User",
      GIT_COMMITTER_EMAIL: "test@example.com",
    },
  });
  return stdout;
}

describe("Non-invasive Git turn-diff timeline, revert, and checkout", () => {
  let tempRoot: string | undefined;
  let daemon: DaemonServerHandle | undefined;
  let client: TestDaemonClient | undefined;

  afterEach(async () => {
    if (client) {
      await client.close();
      client = undefined;
    }
    if (daemon) {
      await daemon.stop();
      daemon = undefined;
    }
    if (tempRoot) {
      await rm(tempRoot, { recursive: true, force: true });
      tempRoot = undefined;
    }
  });

  async function createTempGitRepo(): Promise<string> {
    tempRoot = await mkdtemp(join(tmpdir(), "pi-daemon-git-test-"));
    const repoDir = join(tempRoot, "repo");
    await git(tempRoot, ["init", "-b", "main", repoDir]);
    await writeFile(join(repoDir, "app.txt"), "line 1\nline 2\nline 3\n", "utf8");
    await writeFile(join(repoDir, "staged.txt"), "original staged\n", "utf8");
    await git(repoDir, ["add", "-A"]);
    await git(repoDir, ["commit", "-m", "initial commit"]);
    return repoDir;
  }

  it("never modifies .git/index while snapshotting staged + unstaged + untracked changes", async () => {
    const repoDir = await createTempGitRepo();

    // Stage a real user change into .git/index AND make an unstaged + untracked change
    await writeFile(join(repoDir, "staged.txt"), "user staged edit\n", "utf8");
    await git(repoDir, ["add", "staged.txt"]);
    await writeFile(join(repoDir, "app.txt"), "line 1\nunstaged edit\nline 3\n", "utf8");
    await writeFile(join(repoDir, "untracked.txt"), "hello untracked\n", "utf8");

    const indexPath = join(repoDir, ".git", "index");
    const indexStatBefore = await stat(indexPath);
    const indexBytesBefore = await readFile(indexPath);

    const treeSha = await captureWorkingTreeSnapshot(repoDir);
    expect(treeSha).toMatch(/^[0-9a-f]{40}$/);

    const indexStatAfter = await stat(indexPath);
    const indexBytesAfter = await readFile(indexPath);

    // Real .git/index must be byte-for-byte identical and mtime unchanged!
    expect(indexStatAfter.mtimeMs).toBe(indexStatBefore.mtimeMs);
    expect(indexBytesAfter.equals(indexBytesBefore)).toBe(true);

    // Verify staged.txt is still staged and untracked.txt is STILL untracked in real git status
    const porcelain = await git(repoDir, ["status", "--porcelain"]);
    expect(porcelain).toContain("M  staged.txt");
    expect(porcelain).toContain(" M app.txt");
    expect(porcelain).toContain("?? untracked.txt");
  });

  it("captures turn diffs end-to-end, returns hunks, enforces dirty-overwrite guard, reverts file/turn/hunk, and supports git.checkout", async () => {
    const repoDir = await createTempGitRepo();

    daemon = createDaemonServer({
      host: "127.0.0.1",
      port: 0,
      agentDir: tempRoot,
      sessionsDir: join(tempRoot!, "sessions"),
      piBinPath: MOCK_PI_BIN,
      watchSessions: false,
    });
    const addr = await daemon.start();
    client = await TestDaemonClient.connect(addr.host, addr.port);

    // 1. timeline.get_git_status
    const gitStatusRes = await client.request("timeline.get_git_status", { cwd: repoDir });
    expect(gitStatusRes.status.isGitRepo).toBe(true);
    expect(gitStatusRes.status.branch).toBe("main");
    expect(gitStatusRes.status.isDirty).toBe(false);

    // 2. Attach session and run a turn that edits app.txt and creates untracked notes.txt
    const attached = await client.request("sessions.attach", { cwd: repoDir, mode: "ephemeral" });
    const sessionId = attached.session.sessionId;

    const indexPath = join(repoDir, ".git", "index");
    const indexBytesBefore = await readFile(indexPath);

    const turnReadyPromise = client.waitForEvent(
      "timeline.turn_diff_updated",
      (ev) => ev.payload.snapshot.status === "ready",
    );
    await client.request("pi.command", {
      sessionId,
      command: { type: "prompt", message: "trigger-git-edit" },
    });
    const turnReadyEv = await turnReadyPromise;

    const snap = turnReadyEv.payload.snapshot;
    expect(snap.id).toBe("turn-1");
    expect(snap.captureMethod).toBe("git_tree_snapshot");
    expect(snap.baseTreeRef).toMatch(/^[0-9a-f]{40}$/);
    expect(snap.afterTreeRef).toMatch(/^[0-9a-f]{40}$/);
    expect(snap.files.map((f) => f.path).sort()).toEqual(["app.txt", "notes.txt"]);
    expect(snap.toolTouches.map((t) => t.toolName)).toEqual(["edit", "write"]);
    expect(snap.totalAdditions).toBeGreaterThanOrEqual(3);
    expect(snap.totalDeletions).toBe(1);

    // Verify .git/index STILL untouched after full turn capture
    expect((await readFile(indexPath)).equals(indexBytesBefore)).toBe(true);

    // 3. timeline.get_turns
    const turnsRes = await client.request("timeline.get_turns", { sessionId });
    expect(turnsRes.timeline.turns).toHaveLength(1);
    expect(turnsRes.timeline.cumulativeFiles).toHaveLength(2);
    expect(turnsRes.timeline.gitStatus.isDirty).toBe(true);
    expect(turnsRes.timeline.gitStatus.untrackedCount).toBe(1);

    // 4. timeline.get_file_diff
    const diffRes = await client.request("timeline.get_file_diff", {
      sessionId,
      turnId: "turn-1",
      filePath: "app.txt",
      includeRawUnifiedDiff: true,
    });
    expect(diffRes.diff.path).toBe("app.txt");
    expect(diffRes.diff.status).toBe("modified");
    expect(diffRes.diff.hunks.length).toBe(1);
    const hunkLines = diffRes.diff.hunks[0]!.lines;
    expect(hunkLines.some((l) => l.kind === "delete" && l.content === "line 2")).toBe(true);
    expect(hunkLines.some((l) => l.kind === "add" && l.content === "line 2 modified")).toBe(true);
    expect(hunkLines.some((l) => l.kind === "add" && l.content === "line 4 added")).toBe(true);
    expect(diffRes.diff.rawUnifiedDiff).toContain("@@ -1,3 +1,4 @@");

    // 5. Dirty-overwrite guard: user edits app.txt AFTER turn -> git.revert must refuse without confirmDirtyOverwrite
    await writeFile(join(repoDir, "app.txt"), "post-turn manual edit\n", "utf8");
    const blockedRevert = await client.requestRaw("git.revert", {
      target: {
        scope: "file",
        sessionId,
        turnId: "turn-1",
        filePath: "app.txt",
      },
    });
    expect(blockedRevert.ok).toBe(false);
    if (!blockedRevert.ok) {
      expect(blockedRevert.error.code).toBe("GIT_ERROR");
      expect(blockedRevert.error.details?.conflictingPaths).toEqual(["app.txt"]);
    }

    // 6. Revert file with confirmDirtyOverwrite: true -> restores pre-turn contents & provides backupTreeRef
    const fileRevert = await client.request("git.revert", {
      target: {
        scope: "file",
        sessionId,
        turnId: "turn-1",
        filePath: "app.txt",
        confirmDirtyOverwrite: true,
      },
    });
    expect(fileRevert.success).toBe(true);
    expect(fileRevert.restoredFiles).toEqual(["app.txt"]);
    expect(fileRevert.backupTreeRef).toMatch(/^[0-9a-f]{40}$/);
    expect(await readFile(join(repoDir, "app.txt"), "utf8")).toBe("line 1\nline 2\nline 3\n");
    expect((await readFile(indexPath)).equals(indexBytesBefore)).toBe(true);

    // 7. Revert entire turn (including removing newly added untracked notes.txt!)
    const turnRevert = await client.request("git.revert", {
      target: {
        scope: "turn",
        sessionId,
        turnId: "turn-1",
        confirmDirtyOverwrite: true,
      },
    });
    expect(turnRevert.success).toBe(true);
    await expect(stat(join(repoDir, "notes.txt"))).rejects.toThrow();

    // 8. git.checkout restores a modified file from HEAD
    await writeFile(join(repoDir, "app.txt"), "dirty for checkout\n", "utf8");
    const checkoutRes = await client.request("git.checkout", {
      cwd: repoDir,
      ref: "HEAD",
      filePaths: ["app.txt"],
    });
    expect(checkoutRes.success).toBe(true);
    expect(checkoutRes.restoredFiles).toEqual(["app.txt"]);
    expect(await readFile(join(repoDir, "app.txt"), "utf8")).toBe("line 1\nline 2\nline 3\n");
  });

  it("supports single-hunk revert while preserving other hunks in the same file", async () => {
    const repoDir = await createTempGitRepo();
    const initialLines = Array.from({ length: 20 }, (_, i) => `line ${i + 1}`).join("\n") + "\n";
    await writeFile(join(repoDir, "multi.txt"), initialLines, "utf8");
    await git(repoDir, ["add", "multi.txt"]);
    await git(repoDir, ["commit", "-m", "add multi.txt"]);

    const tracker = new (await import("../timeline/tracker.js")).TimelineTracker({
      onTurnDiffUpdated: () => {},
    });
    tracker.registerSession("sess-hunk", repoDir);
    tracker.handlePiEvent("sess-hunk", { type: "turn_start" });
    await tracker.flush("sess-hunk");

    // Edit two distant hunks (line 2 and line 19)
    const editedLines = initialLines
      .replace("line 2\n", "line 2 CHANGED\n")
      .replace("line 19\n", "line 19 CHANGED\n");
    await writeFile(join(repoDir, "multi.txt"), editedLines, "utf8");

    tracker.handlePiEvent("sess-hunk", {
      type: "turn_end",
      message: { role: "user", content: "", timestamp: Date.now() },
      toolResults: [],
    });
    await tracker.flush("sess-hunk");

    const diff = await tracker.getFileDiff({
      sessionId: "sess-hunk",
      turnId: "turn-1",
      filePath: "multi.txt",
    });
    expect(diff.hunks).toHaveLength(2);

    // Revert ONLY hunk 0 (line 2), preserving hunk 1 (line 19)!
    const indexPath = join(repoDir, ".git", "index");
    const indexBefore = await readFile(indexPath);

    const res = await tracker.revert({
      scope: "hunk",
      sessionId: "sess-hunk",
      turnId: "turn-1",
      filePath: "multi.txt",
      hunkIndex: 0,
    });
    expect(res.success).toBe(true);
    expect(res.backupTreeRef).toMatch(/^[0-9a-f]{40}$/);

    const afterText = await readFile(join(repoDir, "multi.txt"), "utf8");
    expect(afterText).toContain("line 2\n");
    expect(afterText).not.toContain("line 2 CHANGED");
    expect(afterText).toContain("line 19 CHANGED\n");
    expect((await readFile(indexPath)).equals(indexBefore)).toBe(true);
  });

  it("degrades gracefully for non-git directories", async () => {
    tempRoot = await mkdtemp(join(tmpdir(), "pi-daemon-nongit-test-"));
    const nonGitDir = join(tempRoot, "plain-folder");
    await import("node:fs/promises").then((fs) => fs.mkdir(nonGitDir, { recursive: true }));

    daemon = createDaemonServer({
      host: "127.0.0.1",
      port: 0,
      agentDir: tempRoot,
      sessionsDir: join(tempRoot, "sessions"),
      piBinPath: MOCK_PI_BIN,
      watchSessions: false,
    });
    const addr = await daemon.start();
    client = await TestDaemonClient.connect(addr.host, addr.port);

    const statusRes = await client.request("timeline.get_git_status", { cwd: nonGitDir });
    expect(statusRes.status.isGitRepo).toBe(false);
    expect(statusRes.status.isDirty).toBe(false);

    const attached = await client.request("sessions.attach", { cwd: nonGitDir, mode: "ephemeral" });
    const unavailablePromise = client.waitForEvent(
      "timeline.turn_diff_updated",
      (ev) => ev.payload.snapshot.status === "unavailable",
    );
    await client.request("pi.command", {
      sessionId: attached.session.sessionId,
      command: { type: "prompt", message: "hello in non-git" },
    });
    const ev = await unavailablePromise;
    expect(ev.payload.snapshot.captureMethod).toBe("fs_hash_fallback");
    expect(ev.payload.snapshot.unavailableReason).toContain("not a Git repository");
  });
});
