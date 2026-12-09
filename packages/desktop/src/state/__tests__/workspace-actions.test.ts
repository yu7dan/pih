import { describe, expect, it, vi } from "vitest";
import type { DaemonMethod, DaemonMethodMap } from "@pi-desktop/shared";
import type { PushToastInput } from "../toast-store.js";
import { createWorkspaceActions, type DaemonRequester } from "../workspace-actions.js";

function createMockDaemon(
  handlers: Partial<{
    [M in DaemonMethod]: (
      params: DaemonMethodMap[M]["params"],
    ) => DaemonMethodMap[M]["result"] | Promise<DaemonMethodMap[M]["result"]>;
  }>,
) {
  const calls: Array<{ method: DaemonMethod; params: unknown }> = [];
  const client: DaemonRequester = {
    request: async <TMethod extends DaemonMethod>(
      method: TMethod,
      params: DaemonMethodMap[TMethod]["params"],
    ): Promise<DaemonMethodMap[TMethod]["result"]> => {
      calls.push({ method, params });
      const handler = handlers[method];
      if (!handler) {
        throw new Error(`Unhandled mock daemon method: ${method}`);
      }
      return (await handler(params)) as DaemonMethodMap[TMethod]["result"];
    },
  };
  return { client, calls };
}

describe("workspace-actions", () => {
  it("deletes sessions, pushes an Undo toast, and restores when Undo is clicked", async () => {
    const pushedToasts: PushToastInput[] = [];
    const refreshWorkspace = vi.fn().mockResolvedValue(undefined);
    const { client, calls } = createMockDaemon({
      "sessions.delete": ({ sessionPaths }) => ({
        deletedPaths: sessionPaths,
        trashToken: "trash-abc123",
        count: sessionPaths.length,
      }),
      "sessions.restore": ({ trashToken }) => ({
        restoredPaths: ["/tmp/s1.jsonl", "/tmp/s2.jsonl"],
        count: trashToken === "trash-abc123" ? 2 : 0,
      }),
    });

    const ops = createWorkspaceActions({
      getClient: () => client,
      getActiveSessionId: () => "sess-1",
      refreshWorkspace,
      pushToast: (toast) => {
        pushedToasts.push(toast);
        return `toast-${pushedToasts.length}`;
      },
    });

    const deleted = await ops.deleteSessions(["/tmp/s1.jsonl", "/tmp/s2.jsonl"]);
    expect(deleted).toEqual({
      deletedPaths: ["/tmp/s1.jsonl", "/tmp/s2.jsonl"],
      trashToken: "trash-abc123",
      count: 2,
    });

    // Undo toast was pushed automatically
    expect(pushedToasts).toHaveLength(1);
    expect(pushedToasts[0]?.message).toBe("2 sessions moved to trash");
    expect(pushedToasts[0]?.action?.label).toBe("Undo");

    // Clicking Undo invokes sessions.restore with the trashToken
    await pushedToasts[0]?.action?.onClick();
    expect(calls[1]).toEqual({
      method: "sessions.restore",
      params: { trashToken: "trash-abc123" },
    });
    expect(pushedToasts).toHaveLength(2);
    expect(pushedToasts[1]?.message).toBe("2 sessions restored");
    expect(refreshWorkspace).toHaveBeenCalledTimes(2);
  });

  it("exports session markdown via daemon and native Electron save dialog", async () => {
    const exportMarkdownFile = vi.fn().mockResolvedValue({
      saved: true,
      filePath: "/Users/dev/Desktop/chat.md",
    });
    const { client, calls } = createMockDaemon({
      "sessions.export_markdown": () => ({
        filename: "chat.md",
        markdown: "# Chat\n\nHello",
      }),
    });

    const ops = createWorkspaceActions({
      getClient: () => client,
      getActiveSessionId: () => null,
      exportMarkdownFile,
    });

    const res = await ops.exportSessionMarkdown("/tmp/s1.jsonl");
    expect(calls[0]).toEqual({
      method: "sessions.export_markdown",
      params: { sessionPath: "/tmp/s1.jsonl" },
    });
    expect(exportMarkdownFile).toHaveBeenCalledWith("chat.md", "# Chat\n\nHello");
    expect(res).toEqual({
      filename: "chat.md",
      markdown: "# Chat\n\nHello",
      saved: true,
      filePath: "/Users/dev/Desktop/chat.md",
      canceled: undefined,
      error: undefined,
    });
  });

  it("maps session, project, workspace, git, timeline, fork, resources, and logs RPCs", async () => {
    const rehydrateSession = vi.fn().mockResolvedValue(undefined);
    const refreshWorkspace = vi.fn().mockResolvedValue(undefined);

    const { client, calls } = createMockDaemon({
      "sessions.rename": ({ sessionPath, name }) => ({ sessionPath, name }),
      "sessions.update_meta": ({ sessionPath, pinned, archived, customTitle }) => ({
        sessionPath,
        pinned: Boolean(pinned),
        archived: Boolean(archived),
        customTitle: customTitle ?? undefined,
      }),
      "projects.add": ({ cwd }) => ({
        project: {
          id: "p-1",
          cwd,
          name: "repo",
          encodedSessionDir: "--repo--",
          sessionDirPath: "/tmp/--repo--",
          exists: true,
          isGitRepo: true,
          sessionCount: 0,
          liveSessionCount: 0,
        },
      }),
      "projects.remove": ({ cwd }) => ({ cwd, removed: true }),
      "projects.update_meta": ({ cwd, pinned, hidden }) => ({
        cwd,
        pinned: Boolean(pinned),
        hidden: Boolean(hidden),
      }),
      "workspace.list_files": ({ cwd }) => ({
        cwd,
        files: [{ relativePath: "src/index.ts", name: "index.ts", isDirectory: false }],
        truncated: false,
      }),
      "workspace.read_file": ({ relativePath }) => ({
        relativePath,
        content: "export {};",
        truncated: false,
        binary: false,
        size: 10,
      }),
      "workspace.git_branches": () => ({
        isGitRepo: true,
        currentBranch: "main",
        branches: [{ name: "main", current: true }],
      }),
      "git.checkout": ({ ref }) => ({
        success: true,
        checkedOutRef: ref,
        restoredFiles: [],
      }),
      "sessions.get_tree": ({ sessionPath }) => ({
        tree: {
          sessionId: "s1",
          sessionPath,
          header: { type: "session", id: "s1", timestamp: "2026-01-01T00:00:00Z", cwd: "/repo" },
          roots: [],
          rawRoots: [],
          activeLeafId: null,
          activeBranchIds: [],
          branches: [],
          forkPoints: [],
          labels: {},
          entryCount: 0,
        },
      }),
      "pi.command": () => ({
        sessionId: "sess-active",
        response: {
          type: "response",
          command: "fork",
          success: true,
          data: { text: "retry prompt", cancelled: false },
        },
      }),
      "timeline.get_turns": ({ sessionId }) => ({
        timeline: {
          sessionId,
          cwd: "/repo",
          gitStatus: {
            isGitRepo: true,
            stagedCount: 0,
            unstagedCount: 0,
            untrackedCount: 0,
            hasConflicts: false,
            isDirty: false,
          },
          turns: [],
          cumulativeFiles: [],
          totalAdditions: 0,
          totalDeletions: 0,
        },
      }),
      "timeline.get_file_diff": ({ filePath }) => ({
        diff: {
          path: filePath,
          status: "modified",
          additions: 2,
          deletions: 1,
          isBinary: false,
          hunks: [],
        },
      }),
      "timeline.get_git_status": () => ({
        status: {
          isGitRepo: true,
          branch: "main",
          stagedCount: 0,
          unstagedCount: 1,
          untrackedCount: 0,
          hasConflicts: false,
          isDirty: true,
        },
      }),
      "git.revert": () => ({ success: true, restoredFiles: ["src/index.ts"] }),
      "pi.resources": () => ({
        agentDir: "/home/.pi/agent",
        skills: [],
        extensions: [],
        prompts: [],
        themes: [],
        providers: [],
      }),
      "daemon.logs": () => ({
        entries: [
          { id: 1, timestamp: "2026-01-01T00:00:00Z", level: "info", source: "rpc", message: "ok" },
        ],
      }),
    });

    const ops = createWorkspaceActions({
      getClient: () => client,
      getActiveSessionId: () => "sess-active",
      refreshWorkspace,
      rehydrateSession,
    });

    expect(await ops.renameSession("/tmp/s1.jsonl", "Renamed")).toEqual({
      sessionPath: "/tmp/s1.jsonl",
      name: "Renamed",
    });
    expect(await ops.updateSessionMeta("/tmp/s1.jsonl", { pinned: true })).toEqual({
      sessionPath: "/tmp/s1.jsonl",
      pinned: true,
      archived: false,
      customTitle: undefined,
    });
    expect((await ops.addProject("/repo")).cwd).toBe("/repo");
    expect(await ops.removeProject("/repo")).toEqual({ cwd: "/repo", removed: true });
    expect(await ops.updateProjectMeta("/repo", { pinned: true })).toEqual({
      cwd: "/repo",
      pinned: true,
      hidden: false,
    });
    expect((await ops.listWorkspaceFiles("/repo", { query: "index" })).files).toHaveLength(1);
    expect((await ops.readWorkspaceFile("/repo", "src/index.ts", { maxBytes: 4096 })).content).toBe(
      "export {};",
    );
    expect((await ops.getGitBranches("/repo")).currentBranch).toBe("main");
    expect((await ops.checkoutGitBranch("/repo", "feature/ui")).checkedOutRef).toBe("feature/ui");
    expect((await ops.getSessionTree("/tmp/s1.jsonl")).sessionId).toBe("s1");

    const forkRes = await ops.forkFromEntry("entry-42");
    expect(forkRes).toEqual({ text: "retry prompt", cancelled: false });
    expect(rehydrateSession).toHaveBeenCalledWith("sess-active");

    expect((await ops.getTurnDiffs("sess-active")).sessionId).toBe("sess-active");
    const fileDiff = await ops.getFileDiff("sess-active", 3, "src/index.ts");
    expect(fileDiff.path).toBe("src/index.ts");
    const diffCall = calls.find((c) => c.method === "timeline.get_file_diff");
    expect(diffCall?.params).toEqual({
      sessionId: "sess-active",
      turnId: "turn-3",
      filePath: "src/index.ts",
    });

    expect((await ops.getGitStatus("/repo")).isDirty).toBe(true);
    expect(
      (
        await ops.revertGit({
          scope: "file",
          sessionId: "sess-active",
          turnId: "turn-3",
          filePath: "src/index.ts",
        })
      ).success,
    ).toBe(true);
    expect((await ops.getPiResources("/repo")).agentDir).toBe("/home/.pi/agent");
    expect(await ops.getDaemonLogs(50)).toHaveLength(1);
  });

  it("throws descriptive errors when daemon client is unavailable", async () => {
    const ops = createWorkspaceActions({
      getClient: () => null,
      getActiveSessionId: () => null,
    });

    await expect(ops.getDaemonLogs()).rejects.toThrow("not connected");
  });
});
