import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { encodePiSessionDirName, serializeJsonlRecord } from "@pi-desktop/shared";
import { createDaemonServer, type DaemonServerHandle } from "../server.js";
import { buildSessionTree, parseSessionJsonl } from "../sessions/tree-builder.js";
import { TestDaemonClient } from "./helpers/ws-client.js";

function makeUsage() {
  return {
    input: 100,
    output: 50,
    cacheRead: 0,
    cacheWrite: 0,
    totalTokens: 150,
    cost: { input: 0.001, output: 0.002, cacheRead: 0, cacheWrite: 0, total: 0.003 },
  };
}

describe("Read-only session indexer & Pi v3 JSONL tree builder", () => {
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

  it("parses all v3 entry types, branches, labels, context_edit, usage, U+2028/U+2029, and corrupt trailing lines", () => {
    const records = [
      {
        type: "session",
        version: 3,
        id: "sess-v3-complex",
        timestamp: "2026-12-09T10:00:00.000Z",
        cwd: "/Users/alice/project-a",
      },
      {
        type: "model_change",
        id: "e1",
        parentId: null,
        timestamp: "2026-12-09T10:00:01.000Z",
        provider: "anthropic",
        modelId: "claude-sonnet-4-5",
      },
      {
        type: "thinking_level_change",
        id: "e2",
        parentId: "e1",
        timestamp: "2026-12-09T10:00:02.000Z",
        thinkingLevel: "high",
      },
      {
        type: "message",
        id: "e3",
        parentId: "e2",
        timestamp: "2026-12-09T10:00:03.000Z",
        message: {
          role: "user",
          content: "Hello\u2028line\u2029world",
          timestamp: 1700000000000,
        },
      },
      // Branch A from e3
      {
        type: "message",
        id: "e4a",
        parentId: "e3",
        timestamp: "2026-12-09T10:00:04.000Z",
        message: {
          role: "assistant",
          content: [{ type: "text", text: "Branch A answer" }],
          api: "anthropic-messages",
          provider: "anthropic",
          model: "claude-sonnet-4-5",
          usage: makeUsage(),
          stopReason: "stop",
          timestamp: 1700000001000,
        },
      },
      // Branch B forked from e3
      {
        type: "message",
        id: "e4b",
        parentId: "e3",
        timestamp: "2026-12-09T10:00:05.000Z",
        message: {
          role: "assistant",
          content: [{ type: "text", text: "Branch B answer" }],
          api: "anthropic-messages",
          provider: "anthropic",
          model: "claude-sonnet-4-5",
          usage: makeUsage(),
          stopReason: "stop",
          timestamp: 1700000002000,
        },
      },
      // Unknown usage kind & custom entry & context_edit & label + clear label & session_info
      {
        type: "usage",
        id: "e5",
        parentId: "e4b",
        timestamp: "2026-12-09T10:00:06.000Z",
        kind: "future_custom_usage_kind",
        provider: "anthropic",
        model: "claude-sonnet-4-5",
        usage: makeUsage(),
      },
      {
        type: "context_edit",
        id: "e6",
        parentId: "e5",
        timestamp: "2026-12-09T10:00:07.000Z",
        targetId: "e3",
        replacement: { content: "Edited prompt" },
      },
      {
        type: "custom",
        id: "e7",
        parentId: "e6",
        timestamp: "2026-12-09T10:00:08.000Z",
        customType: "my-extension/state",
        data: { foo: "bar" },
      },
      {
        type: "label",
        id: "e8",
        parentId: "e7",
        timestamp: "2026-12-09T10:00:09.000Z",
        targetId: "e4a",
        label: "Old Experiment",
      },
      {
        type: "label",
        id: "e9",
        parentId: "e8",
        timestamp: "2026-12-09T10:00:10.000Z",
        targetId: "e4b",
        label: "Chosen Path",
      },
      {
        type: "label",
        id: "e10",
        parentId: "e9",
        timestamp: "2026-12-09T10:00:11.000Z",
        targetId: "e4a",
        label: undefined,
      },
      {
        type: "session_info",
        id: "e11",
        parentId: "e10",
        timestamp: "2026-12-09T10:00:12.000Z",
        name: "Renamed Complex Session",
      },
      // Second root (valid in Pi via resetLeaf) + orphaned node
      {
        type: "branch_summary",
        id: "e12",
        parentId: null,
        timestamp: "2026-12-09T10:00:13.000Z",
        fromId: "e11",
        summary: "Fresh root summary",
      },
      {
        type: "compaction",
        id: "e13",
        parentId: "missing-parent-id",
        timestamp: "2026-12-09T10:00:14.000Z",
        summary: "Orphan compaction",
        firstKeptEntryId: "e12",
        tokensBefore: 12000,
      },
    ];

    // Append a corrupt truncated trailing line to verify graceful tolerance
    const jsonl =
      records.map((r) => serializeJsonlRecord(r as Record<string, unknown>)).join("") +
      '{"type":"message","id":"truncated","parentId":"e13"';

    const parsed = parseSessionJsonl(jsonl);
    expect(parsed.header?.id).toBe("sess-v3-complex");
    expect(parsed.entries).toHaveLength(14);
    expect(parsed.skippedLines).toBe(1);

    const tree = buildSessionTree({
      sessionPath: "/tmp/sess-v3-complex.jsonl",
      header: parsed.header!,
      entries: parsed.entries,
      activeLeafId: "e11",
    });

    expect(tree.entryCount).toBe(14);
    expect(tree.roots).toHaveLength(3); // e1, e12 (parentId: null), e13 (orphaned)
    expect(tree.rawRoots).toHaveLength(3);
    expect(tree.forkPoints).toEqual(["e3"]);
    expect(tree.activeLeafId).toBe("e11");
    expect(tree.activeBranchIds).toEqual(["e1", "e2", "e3", "e4b", "e5", "e6", "e7", "e8", "e9", "e10", "e11"]);

    // Label on e4a was cleared by e10; label on e4b remains
    expect(tree.labels["e4a"]).toBeUndefined();
    expect(tree.labels["e4b"]?.label).toBe("Chosen Path");

    // Verify U+2028/U+2029 remained intact in e3
    const e1Node = tree.roots[0]!;
    const e3Node = e1Node.children[0]!.children[0]!;
    expect(e3Node.id).toBe("e3");
    expect(e3Node.isForkPoint).toBe(true);
    expect(e3Node.turnIndex).toBe(0);
    if (e3Node.entry.type === "message" && e3Node.entry.message.role === "user") {
      expect(e3Node.entry.message.content).toBe("Hello\u2028line\u2029world");
    }

    // Verify branches include trunk + fork + additional roots
    expect(tree.branches.length).toBe(4);
    const activeBranch = tree.branches.find((b) => b.isActive);
    expect(activeBranch?.forkPointEntryId).toBe("e3");
    expect(activeBranch?.leafEntryId).toBe("e11");
  });

  it("indexes multi-project sessions via WebSocket (projects.list, sessions.list, sessions.get_tree) and emits watcher events without mutating files", async () => {
    tempRoot = await mkdtemp(join(tmpdir(), "pi-daemon-sessions-test-"));
    const sessionsDir = join(tempRoot, "sessions");
    const projectA = join(tempRoot, "repo-alpha");
    const projectB = join(tempRoot, "repo-beta");
    await mkdir(projectA, { recursive: true });
    await mkdir(projectB, { recursive: true });

    const dirA = join(sessionsDir, encodePiSessionDirName(projectA));
    const dirB = join(sessionsDir, encodePiSessionDirName(projectB));
    await mkdir(dirA, { recursive: true });
    await mkdir(dirB, { recursive: true });

    const sessAPath = join(dirA, "2026-12-09T10-00-00_sess-a.jsonl");
    const sessBPath = join(dirB, "2026-12-09T11-00-00_sess-b.jsonl");

    const sessAContent = [
      { type: "session", version: 3, id: "sess-a", timestamp: "2026-12-09T10:00:00.000Z", cwd: projectA },
      {
        type: "message",
        id: "a1",
        parentId: null,
        timestamp: "2026-12-09T10:01:00.000Z",
        message: { role: "user", content: "Build feature alpha", timestamp: 1700000100000 },
      },
      { type: "session_info", id: "a2", parentId: "a1", timestamp: "2026-12-09T10:02:00.000Z", name: "Alpha Work" },
    ]
      .map((r) => serializeJsonlRecord(r))
      .join("");

    const sessBContent = [
      { type: "session", version: 3, id: "sess-b", timestamp: "2026-12-09T11:00:00.000Z", cwd: projectB },
      {
        type: "message",
        id: "b1",
        parentId: null,
        timestamp: "2026-12-09T11:01:00.000Z",
        message: {
          role: "user",
          content: [{ type: "text", text: "Fix bug in beta" }],
          timestamp: 1700000200000,
        },
      },
      {
        type: "model_change",
        id: "b2",
        parentId: "b1",
        timestamp: "2026-12-09T11:02:00.000Z",
        provider: "openai",
        modelId: "gpt-5",
      },
    ]
      .map((r) => serializeJsonlRecord(r))
      .join("");

    await writeFile(sessAPath, sessAContent, "utf8");
    await writeFile(sessBPath, sessBContent, "utf8");

    const statABefore = await stat(sessAPath);

    daemon = createDaemonServer({
      host: "127.0.0.1",
      port: 0,
      agentDir: tempRoot,
      sessionsDir,
      watchSessions: true,
    });
    const addr = await daemon.start();
    client = await TestDaemonClient.connect(addr.host, addr.port);

    // 1. projects.list
    const projectsRes = await client.request("projects.list", { includeSessions: true });
    expect(projectsRes.projects).toHaveLength(2);
    expect(projectsRes.projects[0]?.name).toBe("repo-beta"); // most recent activity first
    expect(projectsRes.projects[0]?.exists).toBe(true);
    expect(projectsRes.projects[0]?.sessionCount).toBe(1);
    expect(projectsRes.projects[1]?.name).toBe("repo-alpha");
    expect(projectsRes.projects[1]?.sessions?.[0]?.name).toBe("Alpha Work");

    // 2. sessions.list with cwd filter & limit
    const alphaSessions = await client.request("sessions.list", { cwd: projectA });
    expect(alphaSessions.sessions).toHaveLength(1);
    expect(alphaSessions.sessions[0]?.sessionId).toBe("sess-a");
    expect(alphaSessions.sessions[0]?.firstUserMessage).toBe("Build feature alpha");

    const limitedSessions = await client.request("sessions.list", { limit: 1 });
    expect(limitedSessions.sessions).toHaveLength(1);
    expect(limitedSessions.sessions[0]?.sessionId).toBe("sess-b");
    expect(limitedSessions.sessions[0]?.lastModel).toEqual({ provider: "openai", modelId: "gpt-5" });

    // 3. sessions.get_tree
    const treeRes = await client.request("sessions.get_tree", { sessionPath: sessAPath });
    expect(treeRes.tree.sessionId).toBe("sess-a");
    expect(treeRes.tree.entryCount).toBe(2);
    expect(treeRes.tree.activeLeafId).toBe("a2");

    // Verify strictly read-only: file mtime & contents unchanged
    const statAAfter = await stat(sessAPath);
    expect(statAAfter.mtimeMs).toBe(statABefore.mtimeMs);
    expect(await readFile(sessAPath, "utf8")).toBe(sessAContent);

    // 4. Filesystem watcher emits projects.updated + session.tree_updated when a new session file is written
    const startIdx = client.events.length;
    const projectsUpdatedPromise = client.waitForEvent(
      "projects.updated",
      (ev) => ev.payload.reason === "session_created",
      5000,
      startIdx,
    );
    const treeUpdatedPromise = client.waitForEvent(
      "session.tree_updated",
      (ev) => ev.payload.sessionId === "sess-c",
      5000,
      startIdx,
    );
    const sessCPath = join(dirA, "2026-12-09T12-00-00_sess-c.jsonl");
    await writeFile(
      sessCPath,
      serializeJsonlRecord({
        type: "session",
        version: 3,
        id: "sess-c",
        timestamp: "2026-12-09T12:00:00.000Z",
        cwd: projectA,
      }),
      "utf8",
    );
    const [updatedEv, treeUpdatedEv] = await Promise.all([
      projectsUpdatedPromise,
      treeUpdatedPromise,
    ]);
    expect(updatedEv.payload.reason).toBe("session_created");
    expect(treeUpdatedEv.payload.sessionPath).toBe(sessCPath);

    const alphaAfter = await client.request("sessions.list", { cwd: projectA });
    expect(alphaAfter.sessions).toHaveLength(2);
  });
});
