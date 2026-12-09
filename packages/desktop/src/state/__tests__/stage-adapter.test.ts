import { describe, expect, it, vi } from "vitest";
import { createInitialSessionViewState, sessionReducer } from "../session-reducer.js";
import {
  buildCommandPaletteItems,
  getStageWorkspaceMeta,
  mapNotificationsToToasts,
  mapSessionToLiveStatus,
  mapSessionToStageMessages,
} from "../stage-adapter.js";
import type { ActiveSessionViewState, PiDesktopContextValue } from "../types.js";

function makePopulatedSession(): ActiveSessionViewState {
  const base = createInitialSessionViewState("sess-1", "/Users/dev/pi-desktop");
  return {
    ...base,
    sessionName: "Integration Check",
    model: {
      id: "claude-sonnet-4-5",
      name: "Claude Sonnet 4.5",
      provider: "anthropic",
      api: "anthropic-messages",
      baseUrl: "https://api.anthropic.com",
      reasoning: true,
      input: ["text", "image"],
      cost: { input: 3, output: 15, cacheRead: 0.3, cacheWrite: 3.75 },
      contextWindow: 200000,
      maxTokens: 8192,
    },
    thinkingLevel: "high",
    availableModels: [
      {
        id: "claude-sonnet-4-5",
        name: "Claude Sonnet 4.5",
        provider: "anthropic",
        api: "anthropic-messages",
        baseUrl: "https://api.anthropic.com",
        reasoning: true,
        input: ["text", "image"],
        cost: { input: 3, output: 15, cacheRead: 0.3, cacheWrite: 3.75 },
        contextWindow: 200000,
        maxTokens: 8192,
      },
    ],
    availableThinkingLevels: ["off", "low", "medium", "high"],
    commands: [
      {
        name: "compact",
        description: "Compact context",
        source: "prompt",
        sourceInfo: { path: "/tmp/compact.md", source: "prompt", scope: "user", origin: "top-level" },
      },
      {
        name: "review",
        description: "Run review skill",
        source: "skill",
        sourceInfo: { path: "/tmp/review/SKILL.md", source: "skill", scope: "project", origin: "top-level" },
      },
    ],
    phase: "tool_running",
    isAgentRunning: true,
    isStreaming: true,
    runStartedAt: 1_700_000_001_000,
    activeToolCallIds: ["tc-nested"],
    queued: {
      steering: ["Keep the patch minimal"],
      followUp: ["Run tests after"],
    },
    statusPills: {
      git: { key: "git", text: "main" },
    },
    widgets: {
      top: { key: "top", lines: ["Watcher active"], placement: "aboveEditor" },
      bottom: { key: "bottom", lines: ["Footer widget"], placement: "belowEditor" },
    },
    notifications: [
      { id: "n1", message: "Extension ready", notifyType: "info", timestamp: 1_700_000_002_000 },
    ],
    stats: {
      sessionFile: "/tmp/s1.jsonl",
      sessionId: "sess-1",
      userMessages: 1,
      assistantMessages: 1,
      toolCalls: 2,
      toolResults: 1,
      totalMessages: 2,
      tokens: { input: 1000, output: 400, cacheRead: 200, cacheWrite: 0, total: 1600 },
      cost: 0.012,
      contextUsage: { tokens: 1600, contextWindow: 200000, percent: 0.8 },
    },
    items: [
      {
        kind: "user",
        id: "u1",
        text: "Check the workspace",
        images: [],
        timestamp: 1_700_000_001_000,
        source: "prompt",
      },
      {
        kind: "assistant",
        id: "a1",
        timestamp: 1_700_000_001_500,
        isStreaming: true,
        model: "claude-sonnet-4-5",
        provider: "anthropic",
        thinkingLevel: "high",
        text: "Inspecting files now.",
        thinkingSegments: [
          {
            contentIndex: 0,
            text: "First read package.json",
            isStreaming: false,
            durationMs: 420,
          },
        ],
        toolCalls: [
          {
            id: "tc-parent",
            contentIndex: 1,
            name: "read",
            arguments: { path: "package.json" },
            rawArgumentsJson: '{"path":"package.json"}',
            status: "done",
            isError: false,
            startedAt: 1_700_000_002_000,
            endedAt: 1_700_000_002_100,
            durationMs: 100,
            result: { content: [{ type: "text", text: '{"name":"pi-desktop"}' }] },
            children: [
              {
                id: "tc-nested",
                name: "bash",
                arguments: { command: "git status" },
                rawArgumentsJson: '{"command":"git status"}',
                status: "running",
                parentToolCallId: "tc-parent",
                isError: false,
                startedAt: 1_700_000_002_200,
                partialResult: { content: [{ type: "text", text: "On branch main" }] },
                children: [],
              },
            ],
          },
        ],
        blocks: [
          {
            kind: "thinking",
            contentIndex: 0,
            segment: {
              contentIndex: 0,
              text: "First read package.json",
              isStreaming: false,
              durationMs: 420,
            },
          },
          { kind: "toolCall", contentIndex: 1, toolCallId: "tc-parent" },
          {
            kind: "text",
            contentIndex: 2,
            segment: { contentIndex: 2, text: "Inspecting files now.", isStreaming: true },
          },
        ],
      },
      {
        kind: "bash",
        id: "b1",
        bash: {
          id: "b1",
          command: 'echo "hello pi desktop"',
          output: "hello pi desktop\n",
          exitCode: 0,
          cancelled: false,
          truncated: false,
          status: "done",
          timestamp: 1_700_000_003_000,
        },
      },
      {
        kind: "compaction",
        id: "c1",
        summary: "Earlier turns compacted.",
        tokensBefore: 48000,
        timestamp: 1_700_000_004_000,
      },
      {
        kind: "branch_summary",
        id: "br1",
        summary: "Branched from checkpoint.",
        fromId: "entry-9",
        timestamp: 1_700_000_005_000,
      },
    ],
  };
}

describe("stage-adapter", () => {
  it("maps interleaved assistant blocks, nested tool calls, bash, compaction, and branch summaries", () => {
    const session = makePopulatedSession();
    const mapped = mapSessionToStageMessages(session);

    expect(mapped).toHaveLength(5);
    expect(mapped[0]?.kind).toBe("user");
    expect(mapped[1]?.kind).toBe("assistant");
    expect(mapped[2]?.kind).toBe("bash");
    expect(mapped[3]?.kind).toBe("compaction");
    expect(mapped[4]?.kind).toBe("branchSummary");

    const assistant = mapped[1];
    if (assistant?.kind !== "assistant") throw new Error("Expected assistant message");
    expect(assistant.blocks.map((b) => b.type)).toEqual(["thinking", "toolCall", "text"]);

    const toolBlock = assistant.blocks[1];
    if (toolBlock?.type !== "toolCall") throw new Error("Expected toolCall block");
    expect(toolBlock.toolCall.status).toBe("done");
    expect(toolBlock.toolCall.resultText).toBe('{"name":"pi-desktop"}');
    expect(toolBlock.toolCall.nestedCalls).toHaveLength(1);
    expect(toolBlock.toolCall.nestedCalls?.[0]?.id).toBe("tc-nested");
    expect(toolBlock.toolCall.nestedCalls?.[0]?.status).toBe("running");
    expect(toolBlock.toolCall.nestedCalls?.[0]?.partialText).toBe("On branch main");
  });

  it("maps active nested tool, widgets, status pills, queue, and usage into StageLiveStatus", () => {
    const session = makePopulatedSession();
    const liveStatus = mapSessionToLiveStatus(session);

    expect(liveStatus.phase).toBe("tool");
    expect(liveStatus.activeToolName).toBe("bash");
    expect(liveStatus.activeToolTarget).toBe("git status");
    expect(liveStatus.queuedSteers).toEqual(["Keep the patch minimal"]);
    expect(liveStatus.queuedFollowUps).toEqual(["Run tests after"]);
    expect(liveStatus.statusPills).toEqual([{ key: "git", text: "main" }]);
    // Only aboveEditor widgets go to StageLiveStatus (belowEditor stays under Composer)
    expect(liveStatus.widgets).toHaveLength(1);
    expect(liveStatus.widgets[0]?.key).toBe("top");
    expect(liveStatus.usage?.totalTokens).toBe(1600);
    expect(liveStatus.contextPercent).toBe(0.8);
  });

  it("maps notifications to ExtensionToastItem and resolves workspace meta", () => {
    const session = makePopulatedSession();
    const toasts = mapNotificationsToToasts(session.notifications);
    expect(toasts).toEqual([
      {
        id: "n1",
        message: "Extension ready",
        notifyType: "info",
        createdAt: 1_700_000_002_000,
      },
    ]);

    const meta = getStageWorkspaceMeta(session, [
      {
        id: "p1",
        name: "pi-desktop",
        cwd: "/Users/dev/pi-desktop",
        encodedSessionDir: "--Users-dev-pi-desktop--",
        sessionDirPath: "/tmp/sessions/--Users-dev-pi-desktop--",
        exists: true,
        isGitRepo: true,
        gitBranch: "main",
        sessionCount: 2,
        liveSessionCount: 1,
        lastActivityAt: "2026-12-09T00:00:00.000Z",
      },
    ]);
    expect(meta).toEqual({
      workspaceName: "pi-desktop",
      gitBranch: "main",
      activeModelName: "Claude Sonnet 4.5",
    });
  });

  it("populates CommandPalette across sessions, models, thinking, slash commands, and actions", () => {
    const session = makePopulatedSession();
    const ctx: PiDesktopContextValue = {
      connectionStatus: "connected",
      daemonInfo: null,
      connectionError: null,
      wsUrl: "ws://127.0.0.1:47821/ws",
      reconnectDaemon: vi.fn(),
      projects: [
        {
          id: "p1",
          name: "pi-desktop",
          cwd: "/Users/dev/pi-desktop",
          encodedSessionDir: "--Users-dev-pi-desktop--",
          sessionDirPath: "/tmp/sessions/--Users-dev-pi-desktop--",
          exists: true,
          isGitRepo: true,
          gitBranch: "main",
          sessionCount: 1,
          liveSessionCount: 1,
          lastActivityAt: "2026-12-09T00:00:00.000Z",
        },
      ],
      sessions: [
        {
          sessionPath: "/tmp/s-old.jsonl",
          sessionId: "old-1234",
          cwd: "/Users/dev/pi-desktop",
          encodedProjectDir: "--Users-dev-pi-desktop--",
          name: "Older Session",
          createdAt: "2026-12-08T00:00:00.000Z",
          modifiedAt: "2026-12-08T12:00:00.000Z",
          messageCount: 12,
          entryCount: 14,
          branchCount: 1,
          firstUserMessage: "Older session prompt",
          isLive: false,
        },
      ],
      liveSessions: [
        {
          sessionId: "sess-1",
          cwd: "/Users/dev/pi-desktop",
          sessionName: "Integration Check",
          status: "streaming",
          isStreaming: true,
          isCompacting: false,
          pendingUiRequestCount: 0,
          startedAt: "2026-12-09T00:00:00.000Z",
          lastActivityAt: "2026-12-09T00:01:00.000Z",
        },
      ],
      isLoadingWorkspace: false,
      refreshWorkspace: vi.fn(),
      activeSessionId: "sess-1",
      activeSession: session,
      sessionsById: { "sess-1": session },
      startNewSession: vi.fn(),
      resumeSession: vi.fn(),
      selectLiveSession: vi.fn(),
      closeSession: vi.fn(),
      openFolderAndStartSession: vi.fn(),
      deselectSession: vi.fn(),
      sendPrompt: vi.fn(),
      sendSteer: vi.fn(),
      sendFollowUp: vi.fn(),
      clearQueue: vi.fn(),
      abortRun: vi.fn(),
      runBash: vi.fn(),
      abortBash: vi.fn(),
      setModel: vi.fn(),
      setThinkingLevel: vi.fn(),
      cycleThinkingLevel: vi.fn(),
      compactSession: vi.fn(),
      renameSession: vi.fn(),
      respondExtensionUI: vi.fn(),
      dismissNotification: vi.fn(),
      refreshActiveSessionStats: vi.fn(),
      theme: "dark",
      setTheme: vi.fn(),
      toggleTheme: vi.fn(),
      sidebarOpen: true,
      setSidebarOpen: vi.fn(),
      toggleSidebar: vi.fn(),
      commandPaletteOpen: true,
      setCommandPaletteOpen: vi.fn(),
      toggleCommandPalette: vi.fn(),
      restoredDraft: null,
    };

    const items = buildCommandPaletteItems(ctx);
    const groups = new Set(items.map((i) => i.group));
    expect(groups).toEqual(new Set(["sessions", "model", "thinking", "commands", "actions"]));
    expect(items.some((i) => i.id === "action-abort")).toBe(true);
    expect(items.some((i) => i.id === "action-compact")).toBe(true);
    expect(items.some((i) => i.id === "action-toggle-theme")).toBe(true);
    expect(items.some((i) => i.id === "action-toggle-sidebar")).toBe(true);
    expect(items.some((i) => i.id === "slash-skill-review")).toBe(true);
  });

  it("propagates entryId from entry_appended and HYDRATE_ENTRIES onto StageMessageItem and preserves toast actions", () => {
    let session = makePopulatedSession();

    // Hydrate entries matching the user and assistant items
    session = sessionReducer(session, {
      type: "HYDRATE_ENTRIES",
      entries: [
        {
          type: "message",
          id: "entry-u1",
          parentId: null,
          timestamp: "2026-12-09T00:00:01Z",
          message: { role: "user", content: "Check the workspace", timestamp: 1_700_000_001_000 },
        },
        {
          type: "message",
          id: "entry-a1",
          parentId: "entry-u1",
          timestamp: "2026-12-09T00:00:02Z",
          message: {
            role: "assistant",
            content: [{ type: "text", text: "Inspecting files now." }],
            api: "anthropic-messages",
            provider: "anthropic",
            model: "claude-sonnet-4-5",
            usage: {
              input: 10,
              output: 5,
              cacheRead: 0,
              cacheWrite: 0,
              totalTokens: 15,
              cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
            },
            stopReason: "stop",
            timestamp: 1_700_000_001_500,
          },
        },
      ],
    });

    const mapped = mapSessionToStageMessages(session);
    expect(mapped[0]?.kind === "user" && mapped[0].entryId).toBe("entry-u1");
    expect(mapped[1]?.kind === "assistant" && mapped[1].entryId).toBe("entry-a1");

    // Also verify live `entry_appended` attaches entryId to a newly arrived user item
    const fresh = createInitialSessionViewState("sess-2", "/repo");
    const withMsg = sessionReducer(fresh, {
      type: "PI_EVENT",
      event: {
        type: "message_start",
        message: { role: "user", content: "Live turn", timestamp: 1_700_000_010_000 },
      },
    });
    const withEntry = sessionReducer(withMsg, {
      type: "PI_EVENT",
      event: {
        type: "entry_appended",
        entry: {
          type: "message",
          id: "entry-live-1",
          parentId: null,
          timestamp: "2026-12-09T00:00:10Z",
          message: { role: "user", content: "Live turn", timestamp: 1_700_000_010_000 },
        },
      },
    });
    const liveMapped = mapSessionToStageMessages(withEntry);
    expect(liveMapped[0]?.kind === "user" && liveMapped[0].entryId).toBe("entry-live-1");

    // Verify Undo action & durationMs survive mapNotificationsToToasts
    const onUndo = vi.fn();
    const toasts = mapNotificationsToToasts([
      {
        id: "t-undo",
        message: "Session moved to trash",
        notifyType: "info",
        timestamp: 1_700_000_020_000,
        durationMs: 7000,
        action: { label: "Undo", onClick: onUndo },
      },
    ]);
    expect(toasts).toEqual([
      {
        id: "t-undo",
        message: "Session moved to trash",
        notifyType: "info",
        createdAt: 1_700_000_020_000,
        durationMs: 7000,
        action: { label: "Undo", onClick: onUndo },
      },
    ]);
  });
});
