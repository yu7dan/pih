import { execFile } from "node:child_process";
import { access, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { afterEach, describe, expect, it } from "vitest";
import { encodePiSessionDirName, serializeJsonlRecord } from "@pi-desktop/shared";
import { createDaemonServer, type DaemonServerHandle } from "../server.js";
import { TRASH_DIR_NAME, cleanSessionTitle } from "../sessions/session-ops.js";
import { TestDaemonClient } from "./helpers/ws-client.js";

const execFileAsync = promisify(execFile);
const __dirname = dirname(fileURLToPath(import.meta.url));
const MOCK_PI_BIN = resolve(__dirname, "helpers", "mock-pi-rpc.mjs");

async function git(cwd: string, args: string[]): Promise<string> {
  const { stdout } = await execFileAsync("git", args, {
    cwd,
    encoding: "utf8",
    windowsHide: true,
  });
  return stdout.trim();
}

function makeUsage() {
  return {
    input: 10,
    output: 20,
    cacheRead: 0,
    cacheWrite: 0,
    totalTokens: 30,
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
  };
}

async function exists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

describe("Phase 2A desktop backend capabilities", () => {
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

  it("cleans ugly agent/Orca/XML/markdown prompt prefixes into human-readable titles", () => {
    expect(
      cleanSessionTitle(
        `<USER_REQUEST>\nContent of urn:pi:context/123\n# Current Pi user request\nYou are working inside Orca, a multi-agent IDE.\nYour task ID is: task_123\n---\n=== TASK ===\n# Task: Phase 2A — Complete Desktop Backend Capabilities\nMore details...\n</USER_REQUEST>`,
      ),
    ).toBe("Phase 2A — Complete Desktop Backend Capabilities");

    expect(
      cleanSessionTitle(`[Orca: dispatch] ## **Fix \`auth\` refresh race condition**`),
    ).toBe("Fix auth refresh race condition");

    expect(
      cleanSessionTitle(
        "```ts\nconst x = 1;\n```\nRefactor the session sidebar to support pinning and archiving cleanly across restarts",
      ),
    ).toBe("Refactor the session sidebar to support pinning and archiving cleanly…");

    expect(cleanSessionTitle("Ignored raw prompt", "  Custom   Session Name  ")).toBe(
      "Custom Session Name",
    );

    expect(cleanSessionTitle("")).toBe("");
  });

  it("supports sessions.rename, sessions.update_meta, sessions.delete, sessions.restore, and enforces strict path containment", async () => {
    tempRoot = await mkdtemp(join(tmpdir(), "pi-daemon-phase2-sessions-"));
    const agentDir = join(tempRoot, "agent");
    const sessionsDir = join(agentDir, "sessions");
    const projectDir = join(tempRoot, "my-app");
    const outsideFile = join(tempRoot, "outside-secret.jsonl");
    await mkdir(projectDir, { recursive: true });
    await writeFile(outsideFile, '{"type":"session"}\n', "utf8");

    const encodedDir = encodePiSessionDirName(projectDir);
    const sessionFolder = join(sessionsDir, encodedDir);
    await mkdir(sessionFolder, { recursive: true });

    const sess1Path = join(sessionFolder, "2026-12-09T10-00-00_sess-1.jsonl");
    const sess2Path = join(sessionFolder, "2026-12-09T11-00-00_sess-2.jsonl");
    const symlinkEscapePath = join(sessionFolder, "escape-link.jsonl");

    await writeFile(
      sess1Path,
      [
        { type: "session", version: 3, id: "sess-1", timestamp: "2026-12-09T10:00:00.000Z", cwd: projectDir },
        {
          type: "message",
          id: "m1",
          parentId: null,
          timestamp: "2026-12-09T10:01:00.000Z",
          message: {
            role: "user",
            content: "[Orca: worker] # Task: Implement soft trash and restore",
            timestamp: 1700000100000,
          },
        },
      ]
        .map((r) => serializeJsonlRecord(r))
        .join(""),
      "utf8",
    );

    await writeFile(
      sess2Path,
      [
        { type: "session", version: 3, id: "sess-2", timestamp: "2026-12-09T11:00:00.000Z", cwd: projectDir },
        {
          type: "message",
          id: "m2",
          parentId: null,
          timestamp: "2026-12-09T11:01:00.000Z",
          message: { role: "user", content: "Second session prompt", timestamp: 1700000200000 },
        },
      ]
        .map((r) => serializeJsonlRecord(r))
        .join(""),
      "utf8",
    );

    await symlink(outsideFile, symlinkEscapePath);

    daemon = createDaemonServer({
      host: "127.0.0.1",
      port: 0,
      agentDir,
      sessionsDir,
      piBinPath: MOCK_PI_BIN,
      watchSessions: false,
    });
    const addr = await daemon.start();
    client = await TestDaemonClient.connect(addr.host, addr.port);

    // 0. cleanTitle derived automatically
    const initialList = await client.request("sessions.list", {});
    const s1Init = initialList.sessions.find((s) => s.sessionId === "sess-1");
    expect(s1Init?.cleanTitle).toBe("Implement soft trash and restore");
    expect(s1Init?.pinned).toBe(false);
    expect(s1Init?.archived).toBe(false);

    // 1. sessions.rename appends v3 session_info & persists desktop meta
    const evIdxBeforeRename = client.events.length;
    const renameRes = await client.request("sessions.rename", {
      sessionPath: sess1Path,
      name: "Soft Trash Feature",
    });
    expect(renameRes).toEqual({ sessionPath: sess1Path, name: "Soft Trash Feature" });

    const renamedEvent = await client.waitForEvent(
      "projects.updated",
      (ev) => ev.payload.reason === "session_modified",
      2000,
      evIdxBeforeRename,
    );
    expect(renamedEvent.payload.reason).toBe("session_modified");

    const fileAfterRename = await readFile(sess1Path, "utf8");
    expect(fileAfterRename).toContain('"type":"session_info"');
    expect(fileAfterRename).toContain('"name":"Soft Trash Feature"');
    expect(fileAfterRename).toContain('"parentId":"m1"');

    // Path traversal rejection on rename
    await expect(
      client.request("sessions.rename", { sessionPath: outsideFile, name: "Hacked" }),
    ).rejects.toThrow(/outside/i);

    // 2. sessions.update_meta (pin/archive/customTitle + clear customTitle)
    const metaRes = await client.request("sessions.update_meta", {
      sessionPath: sess1Path,
      pinned: true,
      archived: true,
      customTitle: "Pinned Override",
    });
    expect(metaRes).toEqual({
      sessionPath: sess1Path,
      pinned: true,
      archived: true,
      customTitle: "Pinned Override",
    });

    const listedAfterMeta = await client.request("sessions.list", {});
    const s1AfterMeta = listedAfterMeta.sessions.find((s) => s.sessionId === "sess-1");
    expect(s1AfterMeta?.pinned).toBe(true);
    expect(s1AfterMeta?.archived).toBe(true);
    expect(s1AfterMeta?.name).toBe("Pinned Override");
    expect(s1AfterMeta?.cleanTitle).toBe("Pinned Override");

    // 3. sessions.delete rejects path traversal and symlink escape
    await expect(
      client.request("sessions.delete", { sessionPaths: [sess1Path, outsideFile] }),
    ).rejects.toThrow(/outside/i);
    expect(await exists(sess1Path)).toBe(true); // atomic validation prevented partial delete

    await expect(
      client.request("sessions.delete", { sessionPaths: [symlinkEscapePath] }),
    ).rejects.toThrow(/symlink/i);
    expect(await exists(outsideFile)).toBe(true);

    // Attach a live RPC session to sess2Path to verify delete closes live RPC process cleanly
    const attached = await client.request("sessions.attach", {
      cwd: projectDir,
      sessionPath: sess2Path,
      mode: "resume",
    });
    expect(attached.session.sessionId).toBeTruthy();

    // 4. Soft-delete both sessions
    const evIdxBeforeDelete = client.events.length;
    const delRes = await client.request("sessions.delete", {
      sessionPaths: [sess1Path, sess2Path],
    });
    expect(delRes.count).toBe(2);
    expect(delRes.deletedPaths).toEqual([sess1Path, sess2Path]);
    expect(delRes.trashToken).toMatch(/^trash-/);
    expect(await exists(sess1Path)).toBe(false);
    expect(await exists(sess2Path)).toBe(false);
    expect(await exists(join(sessionsDir, TRASH_DIR_NAME, delRes.trashToken, "manifest.json"))).toBe(
      true,
    );

    await client.waitForEvent(
      "projects.updated",
      (ev) => ev.payload.reason === "session_deleted",
      2000,
      evIdxBeforeDelete,
    );

    // Live RPC session should be closed
    const liveAfterDelete = await client.request("sessions.list_live", {});
    expect(liveAfterDelete.sessions).toHaveLength(0);

    // .pi-desktop-trash MUST be excluded from indexing (even with includeEmpty: true)
    const sessionsWhileTrashed = await client.request("sessions.list", {});
    expect(sessionsWhileTrashed.sessions).toHaveLength(0);
    const projectsWhileTrashed = await client.request("projects.list", { includeEmpty: true });
    expect(
      projectsWhileTrashed.projects.some((p) => p.encodedSessionDir === TRASH_DIR_NAME),
    ).toBe(false);

    // 5. Restore from trash
    const evIdxBeforeRestore = client.events.length;
    const restoreRes = await client.request("sessions.restore", {
      trashToken: delRes.trashToken,
    });
    expect(restoreRes.count).toBe(2);
    expect(restoreRes.restoredPaths).toEqual([sess1Path, sess2Path]);
    expect(await exists(sess1Path)).toBe(true);
    expect(await exists(sess2Path)).toBe(true);
    expect(await exists(join(sessionsDir, TRASH_DIR_NAME, delRes.trashToken))).toBe(false);

    await client.waitForEvent(
      "projects.updated",
      (ev) => ev.payload.reason === "session_created",
      2000,
      evIdxBeforeRestore,
    );

    const sessionsAfterRestore = await client.request("sessions.list", {});
    expect(sessionsAfterRestore.sessions).toHaveLength(2);
  });

  it("exports active session branch as clean Markdown via sessions.export_markdown", async () => {
    tempRoot = await mkdtemp(join(tmpdir(), "pi-daemon-phase2-export-"));
    const agentDir = join(tempRoot, "agent");
    const sessionsDir = join(agentDir, "sessions");
    const projectDir = join(tempRoot, "export-proj");
    await mkdir(projectDir, { recursive: true });

    const sessionFolder = join(sessionsDir, encodePiSessionDirName(projectDir));
    await mkdir(sessionFolder, { recursive: true });
    const sessionPath = join(sessionFolder, "2026-12-09T12-00-00_sess-md.jsonl");

    const records = [
      { type: "session", version: 3, id: "sess-md", timestamp: "2026-12-09T12:00:00.000Z", cwd: projectDir },
      {
        type: "message",
        id: "u1",
        parentId: null,
        timestamp: "2026-12-09T12:00:01.000Z",
        message: { role: "user", content: "Inspect README.md", timestamp: 1700001000000 },
      },
      // Abandoned branch (should NOT appear in active leaf export)
      {
        type: "message",
        id: "a_old",
        parentId: "u1",
        timestamp: "2026-12-09T12:00:02.000Z",
        message: {
          role: "assistant",
          content: [{ type: "text", text: "ABANDONED_BRANCH_TEXT" }],
          api: "anthropic-messages",
          provider: "anthropic",
          model: "claude-sonnet-4-5",
          usage: makeUsage(),
          stopReason: "stop",
          timestamp: 1700001001000,
        },
      },
      // Active branch
      {
        type: "message",
        id: "a1",
        parentId: "u1",
        timestamp: "2026-12-09T12:00:03.000Z",
        message: {
          role: "assistant",
          content: [
            { type: "thinking", thinking: "Let me read README.md first." },
            { type: "toolCall", id: "tc1", name: "read", arguments: { path: "README.md" } },
          ],
          api: "anthropic-messages",
          provider: "anthropic",
          model: "claude-sonnet-4-5",
          usage: makeUsage(),
          stopReason: "toolUse",
          timestamp: 1700001002000,
        },
      },
      {
        type: "message",
        id: "tr1",
        parentId: "a1",
        timestamp: "2026-12-09T12:00:04.000Z",
        message: {
          role: "toolResult",
          toolCallId: "tc1",
          toolName: "read",
          content: [{ type: "text", text: "# Hello Pi" }],
          isError: false,
          timestamp: 1700001003000,
        },
      },
      {
        type: "message",
        id: "a2",
        parentId: "tr1",
        timestamp: "2026-12-09T12:00:05.000Z",
        message: {
          role: "assistant",
          content: [{ type: "text", text: "The README says Hello Pi." }],
          api: "anthropic-messages",
          provider: "anthropic",
          model: "claude-sonnet-4-5",
          usage: makeUsage(),
          stopReason: "stop",
          timestamp: 1700001004000,
        },
      },
    ];

    await writeFile(
      sessionPath,
      records.map((r) => serializeJsonlRecord(r)).join(""),
      "utf8",
    );

    daemon = createDaemonServer({
      host: "127.0.0.1",
      port: 0,
      agentDir,
      sessionsDir,
      watchSessions: false,
    });
    const addr = await daemon.start();
    client = await TestDaemonClient.connect(addr.host, addr.port);

    const exported = await client.request("sessions.export_markdown", { sessionPath });
    expect(exported.filename).toBe("inspect-readme-md-2026-12-09.md");
    expect(exported.markdown).toContain("# Inspect README.md");
    expect(exported.markdown).toContain("`anthropic/claude-sonnet-4-5`");
    expect(exported.markdown).toContain("<summary>Thinking</summary>");
    expect(exported.markdown).toContain("### Tool Call: `read`");
    expect(exported.markdown).toContain("### Tool Result: `read`");
    expect(exported.markdown).toContain("The README says Hello Pi.");
    expect(exported.markdown).not.toContain("ABANDONED_BRANCH_TEXT");
  });

  it("supports projects.add, projects.remove, and projects.update_meta", async () => {
    tempRoot = await mkdtemp(join(tmpdir(), "pi-daemon-phase2-projects-"));
    const agentDir = join(tempRoot, "agent");
    const sessionsDir = join(agentDir, "sessions");
    const projA = join(tempRoot, "proj-a");
    const projB = join(tempRoot, "proj-b");
    await mkdir(projA, { recursive: true });
    await mkdir(projB, { recursive: true });

    daemon = createDaemonServer({
      host: "127.0.0.1",
      port: 0,
      agentDir,
      sessionsDir,
      watchSessions: false,
    });
    const addr = await daemon.start();
    client = await TestDaemonClient.connect(addr.host, addr.port);

    const addedA = await client.request("projects.add", { cwd: projA });
    expect(addedA.project.cwd).toBe(resolve(projA));
    expect(addedA.project.customAdded).toBe(true);
    expect(addedA.project.exists).toBe(true);

    await client.request("projects.add", { cwd: projB });
    const pinB = await client.request("projects.update_meta", {
      cwd: projB,
      pinned: true,
      hidden: false,
    });
    expect(pinB).toEqual({ cwd: resolve(projB), pinned: true, hidden: false });

    const listed = await client.request("projects.list", {});
    expect(listed.projects).toHaveLength(2);
    expect(listed.projects[0]?.name).toBe("proj-b"); // pinned floats first
    expect(listed.projects[0]?.pinned).toBe(true);

    const hideA = await client.request("projects.update_meta", { cwd: projA, hidden: true });
    expect(hideA.hidden).toBe(true);

    const removedA = await client.request("projects.remove", { cwd: projA });
    expect(removedA).toEqual({ cwd: resolve(projA), removed: true });

    const listedAfterRemove = await client.request("projects.list", {});
    expect(listedAfterRemove.projects).toHaveLength(1);
    expect(listedAfterRemove.projects[0]?.name).toBe("proj-b");
  });

  it("supports workspace.list_files, workspace.read_file (with traversal/binary guards), and workspace.git_branches", async () => {
    tempRoot = await mkdtemp(join(tmpdir(), "pi-daemon-phase2-workspace-"));
    const agentDir = join(tempRoot, "agent");
    const sessionsDir = join(agentDir, "sessions");
    const repoDir = join(tempRoot, "git-repo");
    const bareRemote = join(tempRoot, "remote.git");
    const nonGitDir = join(tempRoot, "plain-dir");
    const outsideSecret = join(tempRoot, "secret.txt");

    await mkdir(join(repoDir, "src"), { recursive: true });
    await mkdir(join(repoDir, "ignored-dir"), { recursive: true });
    await mkdir(join(nonGitDir, "node_modules", "pkg"), { recursive: true });
    await mkdir(join(nonGitDir, "docs"), { recursive: true });
    await writeFile(outsideSecret, "TOP_SECRET_OUTSIDE", "utf8");

    // Non-git workspace files
    await writeFile(join(nonGitDir, "docs", "guide.md"), "# Guide\nHello", "utf8");
    await writeFile(join(nonGitDir, "node_modules", "pkg", "index.js"), "module.exports = 1;", "utf8");

    // Git workspace files
    await writeFile(join(repoDir, ".gitignore"), "ignored-dir/\n", "utf8");
    await writeFile(join(repoDir, "ignored-dir", "skip.txt"), "skip me", "utf8");
    await writeFile(join(repoDir, "src", "app.ts"), "export const answer = 42;\n", "utf8");
    await writeFile(join(repoDir, "src", "big.txt"), "A".repeat(200), "utf8");
    await writeFile(join(repoDir, "src", "binary.bin"), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0x01]));
    await symlink(outsideSecret, join(repoDir, "src", "escape-link.txt"));

    // Initialize git repo + bare remote + feature branch + ahead commit
    await git(tempRoot, ["init", "--bare", bareRemote]);
    await git(repoDir, ["init", "-b", "main"]);
    await git(repoDir, ["config", "user.name", "Pi Test"]);
    await git(repoDir, ["config", "user.email", "pi@test.local"]);
    await git(repoDir, ["add", ".gitignore", "src/app.ts", "src/big.txt", "src/binary.bin"]);
    await git(repoDir, ["commit", "-m", "initial"]);
    await git(repoDir, ["remote", "add", "origin", bareRemote]);
    await git(repoDir, ["push", "-u", "origin", "main"]);
    await git(repoDir, ["branch", "feature/inspector"]);
    await writeFile(join(repoDir, "src", "app.ts"), "export const answer = 43;\n", "utf8");
    await git(repoDir, ["add", "src/app.ts"]);
    await git(repoDir, ["commit", "-m", "ahead commit"]);

    daemon = createDaemonServer({
      host: "127.0.0.1",
      port: 0,
      agentDir,
      sessionsDir,
      watchSessions: false,
    });
    const addr = await daemon.start();
    client = await TestDaemonClient.connect(addr.host, addr.port);

    // 1. workspace.list_files in Git repo respects .gitignore and supports query + includeDirectories
    const gitFiles = await client.request("workspace.list_files", {
      cwd: repoDir,
      includeDirectories: true,
    });
    expect(gitFiles.files.some((f) => f.relativePath === "src/app.ts" && f.extension === "ts")).toBe(true);
    expect(gitFiles.files.some((f) => f.relativePath === "src" && f.isDirectory)).toBe(true);
    expect(gitFiles.files.some((f) => f.relativePath.includes("ignored-dir"))).toBe(false);

    const queried = await client.request("workspace.list_files", {
      cwd: repoDir,
      query: "app",
      maxResults: 2,
    });
    expect(queried.files[0]?.relativePath).toBe("src/app.ts");

    // 2. workspace.list_files in non-Git dir skips node_modules
    const plainFiles = await client.request("workspace.list_files", { cwd: nonGitDir });
    expect(plainFiles.files.map((f) => f.relativePath)).toEqual(["docs/guide.md"]);

    // 3. workspace.read_file: normal, truncated, binary, traversal, symlink escape
    const readApp = await client.request("workspace.read_file", {
      cwd: repoDir,
      relativePath: "src/app.ts",
    });
    expect(readApp).toMatchObject({
      relativePath: "src/app.ts",
      content: "export const answer = 43;\n",
      truncated: false,
      binary: false,
    });

    const readBig = await client.request("workspace.read_file", {
      cwd: repoDir,
      relativePath: "src/big.txt",
      maxBytes: 50,
    });
    expect(readBig.truncated).toBe(true);
    expect(readBig.content.length).toBe(50);
    expect(readBig.size).toBe(200);

    const readBin = await client.request("workspace.read_file", {
      cwd: repoDir,
      relativePath: "src/binary.bin",
    });
    expect(readBin.binary).toBe(true);
    expect(readBin.content).toBe("");
    expect(readBin.size).toBe(6);

    await expect(
      client.request("workspace.read_file", { cwd: repoDir, relativePath: "../secret.txt" }),
    ).rejects.toThrow(/escapes/i);

    await expect(
      client.request("workspace.read_file", { cwd: repoDir, relativePath: "src/escape-link.txt" }),
    ).rejects.toThrow(/symlink/i);

    // 4. workspace.git_branches
    const nonGitBranches = await client.request("workspace.git_branches", { cwd: nonGitDir });
    expect(nonGitBranches).toEqual({ isGitRepo: false, branches: [] });

    const gitBranches = await client.request("workspace.git_branches", { cwd: repoDir });
    expect(gitBranches.isGitRepo).toBe(true);
    expect(gitBranches.currentBranch).toBe("main");
    expect(gitBranches.branches).toHaveLength(2);
    const mainBranch = gitBranches.branches.find((b) => b.name === "main");
    expect(mainBranch?.current).toBe(true);
    expect(mainBranch?.upstream).toBe("origin/main");
    expect(mainBranch?.ahead).toBe(1);
    expect(mainBranch?.behind ?? 0).toBe(0);
    expect(gitBranches.branches.some((b) => b.name === "feature/inspector" && !b.current)).toBe(true);
  });

  it("persists DesktopSettings atomically via settings.get/update, inspects pi.resources without leaking secrets, and records daemon.logs", async () => {
    tempRoot = await mkdtemp(join(tmpdir(), "pi-daemon-phase2-settings-resources-"));
    const agentDir = join(tempRoot, "agent");
    const sessionsDir = join(agentDir, "sessions");
    const projectDir = join(tempRoot, "workspace");

    // Populate global & project Pi resources
    await mkdir(join(agentDir, "skills", "global-skill"), { recursive: true });
    await mkdir(join(agentDir, "extensions"), { recursive: true });
    await mkdir(join(agentDir, "prompts"), { recursive: true });
    await mkdir(join(agentDir, "themes"), { recursive: true });
    await mkdir(join(projectDir, ".pi", "skills", "local-skill"), { recursive: true });

    await writeFile(
      join(agentDir, "skills", "global-skill", "SKILL.md"),
      "---\nname: global-helper\ndescription: Helps with global workflows\n---\n# Global Skill\n",
      "utf8",
    );
    await writeFile(
      join(projectDir, ".pi", "skills", "local-skill", "SKILL.md"),
      "---\nname: repo-qa\ndescription: |\n  Runs project-specific QA checks.\n---\n# Local Skill\n",
      "utf8",
    );
    await writeFile(join(agentDir, "extensions", "my-ext.ts"), "export default () => {};\n", "utf8");
    await writeFile(
      join(agentDir, "prompts", "review.md"),
      "---\nname: Code Review\ndescription: Review a diff\n---\nPlease review.\n",
      "utf8",
    );
    await writeFile(
      join(agentDir, "themes", "neutral.json"),
      JSON.stringify({ name: "Neutral Theme", description: "Clean neutral palette" }),
      "utf8",
    );

    // Populate auth.json, models.json, settings.json with sensitive secrets
    const SECRETS = [
      "sk-ant-SUPER-SECRET-KEY-999",
      "oauth-access-SUPER-SECRET-TOKEN",
      "oauth-refresh-SUPER-SECRET-TOKEN",
      "inline-models-SECRET-KEY-777",
      "settings-nested-SECRET-TOKEN-888",
    ];
    await writeFile(
      join(agentDir, "auth.json"),
      JSON.stringify({
        anthropic: { type: "api_key", key: SECRETS[0] },
        openai: {
          type: "oauth",
          access: SECRETS[1],
          refresh: SECRETS[2],
          expires: 9999999999,
        },
      }),
      "utf8",
    );
    await writeFile(
      join(agentDir, "models.json"),
      JSON.stringify({
        providers: {
          anthropic: { models: [{ id: "claude-sonnet-4-5" }, { id: "claude-opus-4-5" }] },
          customLocal: {
            baseUrl: "http://127.0.0.1:11434/v1",
            apiKey: SECRETS[3],
            models: [{ id: "llama3" }],
          },
        },
      }),
      "utf8",
    );
    await writeFile(
      join(agentDir, "settings.json"),
      JSON.stringify({
        defaultProvider: "anthropic",
        defaultModel: "claude-sonnet-4-5",
        secretToken: SECRETS[4],
      }),
      "utf8",
    );

    daemon = createDaemonServer({
      host: "127.0.0.1",
      port: 0,
      agentDir,
      sessionsDir,
      watchSessions: false,
    });
    const addr = await daemon.start();
    client = await TestDaemonClient.connect(addr.host, addr.port);

    // 1. settings.get defaults
    const defaultSettings = await client.request("settings.get", {});
    expect(defaultSettings.settingsPath).toBe(join(agentDir, "pi-desktop-settings.json"));
    expect(defaultSettings.settings).toMatchObject({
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

    // 2. settings.update broadcasts settings.updated and persists to disk
    const evStartIdx = client.events.length;
    const updatedSettings = await client.request("settings.update", {
      patch: {
        theme: "dark",
        fontSize: 15,
        density: "compact",
        defaultEditor: "zed",
        defaultModel: { provider: "anthropic", id: "claude-sonnet-4-5" },
        defaultThinkingLevel: "high",
        showArchivedSessions: true,
      },
    });
    expect(updatedSettings.settings.theme).toBe("dark");
    expect(updatedSettings.settings.fontSize).toBe(15);
    expect(updatedSettings.settings.defaultEditor).toBe("zed");

    const pushedSettingsEv = await client.waitForEvent(
      "settings.updated",
      (ev) => ev.payload.settings.theme === "dark",
      2000,
      evStartIdx,
    );
    expect(pushedSettingsEv.payload.settings.density).toBe("compact");

    // Reject invalid settings patch
    await expect(
      client.request("settings.update", {
        patch: { theme: "neon-purple" as never },
      }),
    ).rejects.toThrow(/Invalid theme/i);

    // Verify atomic persistence across a fresh daemon restart
    await client.close();
    await daemon.stop();

    daemon = createDaemonServer({
      host: "127.0.0.1",
      port: 0,
      agentDir,
      sessionsDir,
      watchSessions: false,
    });
    const addr2 = await daemon.start();
    client = await TestDaemonClient.connect(addr2.host, addr2.port);

    const reloadedSettings = await client.request("settings.get", {});
    expect(reloadedSettings.settings.theme).toBe("dark");
    expect(reloadedSettings.settings.fontSize).toBe(15);
    expect(reloadedSettings.settings.defaultThinkingLevel).toBe("high");
    expect(reloadedSettings.settings.showArchivedSessions).toBe(true);

    // 3. pi.resources
    const resources = await client.request("pi.resources", { cwd: projectDir });
    expect(resources.agentDir).toBe(resolve(agentDir));
    expect(resources.skills).toEqual([
      expect.objectContaining({
        name: "repo-qa",
        description: "Runs project-specific QA checks.",
        scope: "project",
        kind: "skill",
      }),
      expect.objectContaining({
        name: "global-helper",
        description: "Helps with global workflows",
        scope: "global",
        kind: "skill",
      }),
    ]);
    expect(resources.extensions).toEqual([
      expect.objectContaining({ name: "my-ext", scope: "global", kind: "extension" }),
    ]);
    expect(resources.prompts).toEqual([
      expect.objectContaining({
        name: "Code Review",
        description: "Review a diff",
        scope: "global",
        kind: "prompt",
      }),
    ]);
    expect(resources.themes).toEqual([
      expect.objectContaining({
        name: "Neutral Theme",
        description: "Clean neutral palette",
        scope: "global",
        kind: "theme",
      }),
    ]);

    expect(resources.providers).toEqual([
      { provider: "anthropic", configured: true, authType: "api_key", modelCount: 2 },
      { provider: "customLocal", configured: true, authType: "api_key", modelCount: 1 },
      { provider: "openai", configured: true, authType: "oauth" },
    ]);
    expect(resources.piSettings).toEqual({
      defaultProvider: "anthropic",
      defaultModel: "claude-sonnet-4-5",
    });

    // STRICT SECURITY ASSERTION: No secret string may EVER appear anywhere in serialized output
    const serializedResources = JSON.stringify(resources);
    for (const secret of SECRETS) {
      expect(serializedResources).not.toContain(secret);
    }

    // 4. daemon.logs
    const logs = await client.request("daemon.logs", { limit: 10 });
    expect(logs.entries.length).toBeGreaterThanOrEqual(2);
    expect(logs.entries.some((e) => e.source === "daemon" && e.message.includes("Daemon started"))).toBe(
      true,
    );
    expect(logs.entries.some((e) => e.source === "ws" && e.message.includes("Client connected"))).toBe(
      true,
    );
    const limitedLogs = await client.request("daemon.logs", { limit: 1 });
    expect(limitedLogs.entries).toHaveLength(1);
  });
});
