import { describe, expect, it } from "vitest";
import type {
  AgentMessage,
  AssistantMessage,
  Usage,
} from "@pi-desktop/shared";
import {
  createInitialSessionViewState,
  sessionReducer,
} from "../session-reducer.js";
import type { AssistantTurnItem } from "../types.js";

const SAMPLE_USAGE: Usage = {
  input: 120,
  output: 45,
  cacheRead: 0,
  cacheWrite: 0,
  totalTokens: 165,
  cost: { input: 0.001, output: 0.002, cacheRead: 0, cacheWrite: 0, total: 0.003 },
};

function makeAssistantMessage(
  content: AssistantMessage["content"],
  overrides: Partial<AssistantMessage> = {},
): AssistantMessage {
  return {
    role: "assistant",
    content,
    api: "anthropic-messages",
    provider: "anthropic",
    model: "claude-sonnet-4-5",
    usage: SAMPLE_USAGE,
    stopReason: "stop",
    timestamp: 1_700_000_000_000,
    ...overrides,
  };
}

describe("Pi 1.7.0 sessionReducer", () => {
  it("reassembles delta-only message_update streams across interleaved thinking, text, and toolcall blocks", () => {
    let state = createInitialSessionViewState("sess-1", "/repo", null, 1000);

    state = sessionReducer(state, {
      type: "PI_EVENT",
      event: { type: "agent_start" },
      now: 1010,
    });
    state = sessionReducer(state, {
      type: "PI_EVENT",
      event: {
        type: "message_start",
        message: makeAssistantMessage([], { stopReason: "pending", timestamp: 1020 }),
      },
      now: 1020,
    });

    // Block 0: thinking deltas (no `partial` snapshot on Pi 1.7.0 wire)
    state = sessionReducer(state, {
      type: "PI_EVENT",
      event: {
        type: "message_update",
        usage: SAMPLE_USAGE,
        assistantMessageEvent: { type: "thinking_start", contentIndex: 0 },
      },
      now: 1030,
    });
    state = sessionReducer(state, {
      type: "PI_EVENT",
      event: {
        type: "message_update",
        usage: SAMPLE_USAGE,
        assistantMessageEvent: { type: "thinking_delta", contentIndex: 0, delta: "Checking " },
      },
      now: 1040,
    });
    expect(state.phase).toBe("thinking");

    state = sessionReducer(state, {
      type: "PI_EVENT",
      event: {
        type: "message_update",
        usage: SAMPLE_USAGE,
        assistantMessageEvent: { type: "thinking_delta", contentIndex: 0, delta: "protocol." },
      },
      now: 1060,
    });
    state = sessionReducer(state, {
      type: "PI_EVENT",
      event: {
        type: "message_update",
        usage: SAMPLE_USAGE,
        assistantMessageEvent: {
          type: "thinking_end",
          contentIndex: 0,
          content: "Checking protocol.",
        },
      },
      now: 1130,
    });

    // Block 1: prose text deltas
    state = sessionReducer(state, {
      type: "PI_EVENT",
      event: {
        type: "message_update",
        usage: SAMPLE_USAGE,
        assistantMessageEvent: { type: "text_start", contentIndex: 1 },
      },
      now: 1140,
    });
    state = sessionReducer(state, {
      type: "PI_EVENT",
      event: {
        type: "message_update",
        usage: SAMPLE_USAGE,
        assistantMessageEvent: { type: "text_delta", contentIndex: 1, delta: "Reading " },
      },
      now: 1150,
    });
    state = sessionReducer(state, {
      type: "PI_EVENT",
      event: {
        type: "message_update",
        usage: SAMPLE_USAGE,
        assistantMessageEvent: { type: "text_delta", contentIndex: 1, delta: "file now." },
      },
      now: 1160,
    });
    expect(state.phase).toBe("streaming");

    state = sessionReducer(state, {
      type: "PI_EVENT",
      event: {
        type: "message_update",
        usage: SAMPLE_USAGE,
        assistantMessageEvent: { type: "text_end", contentIndex: 1, content: "Reading file now." },
      },
      now: 1170,
    });

    // Block 2: toolcall deltas with Pi 1.7.0 `id` + `toolName` on toolcall_start
    state = sessionReducer(state, {
      type: "PI_EVENT",
      event: {
        type: "message_update",
        usage: SAMPLE_USAGE,
        assistantMessageEvent: {
          type: "toolcall_start",
          contentIndex: 2,
          id: "tc-read-1",
          toolName: "read",
        },
      },
      now: 1180,
    });
    state = sessionReducer(state, {
      type: "PI_EVENT",
      event: {
        type: "message_update",
        usage: SAMPLE_USAGE,
        assistantMessageEvent: {
          type: "toolcall_delta",
          contentIndex: 2,
          delta: '{"path":"src/',
        },
      },
      now: 1190,
    });
    state = sessionReducer(state, {
      type: "PI_EVENT",
      event: {
        type: "message_update",
        usage: SAMPLE_USAGE,
        assistantMessageEvent: {
          type: "toolcall_delta",
          contentIndex: 2,
          delta: 'App.tsx"}',
        },
      },
      now: 1200,
    });

    let turn = state.items[0] as AssistantTurnItem;
    expect(turn.toolCalls[0]?.rawArgumentsJson).toBe('{"path":"src/App.tsx"}');
    expect(turn.toolCalls[0]?.status).toBe("streaming_args");

    state = sessionReducer(state, {
      type: "PI_EVENT",
      event: {
        type: "message_update",
        usage: SAMPLE_USAGE,
        assistantMessageEvent: {
          type: "toolcall_end",
          contentIndex: 2,
          toolCall: {
            type: "toolCall",
            id: "tc-read-1",
            name: "read",
            arguments: { path: "src/App.tsx" },
          },
        },
      },
      now: 1210,
    });

    // Block 3: second interleaved text segment
    state = sessionReducer(state, {
      type: "PI_EVENT",
      event: {
        type: "message_update",
        usage: SAMPLE_USAGE,
        assistantMessageEvent: { type: "text_delta", contentIndex: 3, delta: " Done." },
      },
      now: 1220,
    });
    state = sessionReducer(state, {
      type: "PI_EVENT",
      event: {
        type: "message_update",
        usage: SAMPLE_USAGE,
        assistantMessageEvent: { type: "text_end", contentIndex: 3, content: " Done." },
      },
      now: 1230,
    });

    turn = state.items[0] as AssistantTurnItem;
    expect(turn.blocks.map((b) => `${b.contentIndex}:${b.kind}`)).toEqual([
      "0:thinking",
      "1:text",
      "2:toolCall",
      "3:text",
    ]);
    expect(turn.thinkingSegments[0]?.text).toBe("Checking protocol.");
    expect(turn.thinkingSegments[0]?.durationMs).toBe(100);
    expect(turn.text).toBe("Reading file now. Done.");
    expect(turn.toolCalls[0]?.arguments).toEqual({ path: "src/App.tsx" });
    expect(turn.toolCalls[0]?.status).toBe("pending");

    // Finalize with message_end
    state = sessionReducer(state, {
      type: "PI_EVENT",
      event: {
        type: "message_end",
        message: makeAssistantMessage(
          [
            { type: "thinking", thinking: "Checking protocol." },
            { type: "text", text: "Reading file now." },
            { type: "toolCall", id: "tc-read-1", name: "read", arguments: { path: "src/App.tsx" } },
            { type: "text", text: " Done." },
          ],
          { stopReason: "toolUse", durationMs: 250 },
        ),
      },
      now: 1270,
    });

    turn = state.items[0] as AssistantTurnItem;
    expect(turn.isStreaming).toBe(false);
    expect(turn.stopReason).toBe("toolUse");
    expect(turn.durationMs).toBe(250);
    expect(state.activeAssistantId).toBeNull();
  });

  it("tracks top-level and nested parentToolCallId tool executions with elapsed timing", () => {
    let state = createInitialSessionViewState("sess-2", "/repo", null, 2000);

    state = sessionReducer(state, {
      type: "PI_EVENT",
      event: {
        type: "message_start",
        message: makeAssistantMessage([], { stopReason: "pending" }),
      },
      now: 2010,
    });
    state = sessionReducer(state, {
      type: "PI_EVENT",
      event: {
        type: "message_update",
        usage: SAMPLE_USAGE,
        assistantMessageEvent: {
          type: "toolcall_end",
          contentIndex: 0,
          toolCall: {
            type: "toolCall",
            id: "tc-parent",
            name: "codemode",
            arguments: { script: "inspect()" },
          },
        },
      },
      now: 2020,
    });

    // Parent starts
    state = sessionReducer(state, {
      type: "PI_EVENT",
      event: {
        type: "tool_execution_start",
        toolCallId: "tc-parent",
        toolName: "codemode",
        args: { script: "inspect()" },
      },
      now: 2050,
    });
    expect(state.phase).toBe("tool_running");
    expect(state.activeToolCallIds).toEqual(["tc-parent"]);

    // Nested child tool starts via parentToolCallId
    state = sessionReducer(state, {
      type: "PI_EVENT",
      event: {
        type: "tool_execution_start",
        toolCallId: "tc-child-1",
        toolName: "read",
        args: { path: "README.md" },
        parentToolCallId: "tc-parent",
      },
      now: 2100,
    });
    expect(state.activeToolCallIds).toEqual(["tc-parent", "tc-child-1"]);

    // Nested child streams partial update & finishes
    state = sessionReducer(state, {
      type: "PI_EVENT",
      event: {
        type: "tool_execution_update",
        toolCallId: "tc-child-1",
        toolName: "read",
        args: { path: "README.md" },
        partialResult: { content: [{ type: "text", text: "# Partial" }] },
        parentToolCallId: "tc-parent",
      },
      now: 2140,
    });
    state = sessionReducer(state, {
      type: "PI_EVENT",
      event: {
        type: "tool_execution_end",
        toolCallId: "tc-child-1",
        toolName: "read",
        result: { content: [{ type: "text", text: "# Full README" }] },
        isError: false,
        parentToolCallId: "tc-parent",
      },
      now: 2225,
    });

    // Parent finishes with explicit durationMs
    state = sessionReducer(state, {
      type: "PI_EVENT",
      event: {
        type: "tool_execution_end",
        toolCallId: "tc-parent",
        toolName: "codemode",
        result: { content: [{ type: "text", text: "ok" }] },
        isError: false,
        durationMs: 320,
      },
      now: 2370,
    });

    const turn = state.items[0] as AssistantTurnItem;
    expect(turn.toolCalls).toHaveLength(1);
    const parent = turn.toolCalls[0]!;
    expect(parent.status).toBe("done");
    expect(parent.durationMs).toBe(320);
    expect(parent.children).toHaveLength(1);
    expect(parent.children[0]?.id).toBe("tc-child-1");
    expect(parent.children[0]?.parentToolCallId).toBe("tc-parent");
    expect(parent.children[0]?.status).toBe("done");
    expect(parent.children[0]?.durationMs).toBe(125);
    expect(state.activeToolCallIds).toEqual([]);
  });

  it("keeps session active across agent_end(willRetry: true), retries, and compaction until agent_settled", () => {
    let state = createInitialSessionViewState("sess-3", "/repo", null, 3000);

    state = sessionReducer(state, {
      type: "PI_EVENT",
      event: { type: "agent_start" },
      now: 3010,
    });
    expect(state.isAgentRunning).toBe(true);

    // Inner loop ends with willRetry: true -> MUST stay active
    state = sessionReducer(state, {
      type: "PI_EVENT",
      event: { type: "agent_end", messages: [], willRetry: true },
      now: 3100,
    });
    expect(state.isAgentRunning).toBe(true);
    expect(state.willRetry).toBe(true);

    // Auto retry scheduled
    state = sessionReducer(state, {
      type: "PI_EVENT",
      event: {
        type: "auto_retry_start",
        attempt: 1,
        maxAttempts: 3,
        delayMs: 2000,
        errorMessage: "429 rate_limit",
      },
      now: 3110,
    });
    expect(state.phase).toBe("retrying");
    expect(state.retry?.attempt).toBe(1);

    state = sessionReducer(state, {
      type: "PI_EVENT",
      event: { type: "auto_retry_end", success: true, attempt: 1 },
      now: 3200,
    });
    expect(state.retry).toBeNull();
    expect(state.isAgentRunning).toBe(true);

    // Overflow compaction with summarization retry
    state = sessionReducer(state, {
      type: "PI_EVENT",
      event: { type: "compaction_start", reason: "overflow" },
      now: 3250,
    });
    expect(state.phase).toBe("compacting");
    expect(state.compaction.active).toBe(true);

    state = sessionReducer(state, {
      type: "PI_EVENT",
      event: {
        type: "compaction_end",
        reason: "overflow",
        result: { summary: "Condensed", firstKeptEntryId: "e1", tokensBefore: 180_000 },
        aborted: false,
        willRetry: false,
      },
      now: 3400,
    });
    expect(state.compaction.active).toBe(false);
    expect(state.isAgentRunning).toBe(true);

    // Only agent_settled marks Pi idle
    state = sessionReducer(state, {
      type: "PI_EVENT",
      event: { type: "agent_settled", aborted: false },
      now: 3500,
    });
    expect(state.isAgentRunning).toBe(false);
    expect(state.isStreaming).toBe(false);
    expect(state.willRetry).toBe(false);
    expect(state.phase).toBe("idle");
  });

  it("handles prompt dispositions ('handled' vs 'started' vs 'queued') and steer/follow_up queues", () => {
    let state = createInitialSessionViewState("sess-4", "/repo", null, 4000);

    // Prompt handled by extension command -> starts NO run and does NOT queue
    state = sessionReducer(state, {
      type: "PROMPT_RESULT",
      message: "/my-extension-cmd",
      disposition: "handled",
      now: 4010,
    });
    expect(state.isAgentRunning).toBe(false);
    expect(state.phase).toBe("idle");
    expect(state.queued).toEqual({ steering: [], followUp: [] });

    // Prompt started -> marks running
    state = sessionReducer(state, {
      type: "PROMPT_RESULT",
      message: "Refactor reducer",
      disposition: "started",
      now: 4020,
    });
    expect(state.isAgentRunning).toBe(true);

    // Steer queued
    state = sessionReducer(state, {
      type: "STEER_RESULT",
      message: "Use strict types",
      disposition: "queued",
      now: 4030,
    });
    expect(state.queued.steering).toEqual(["Use strict types"]);

    // Follow-up queued via prompt disposition 'queued'
    state = sessionReducer(state, {
      type: "PROMPT_RESULT",
      message: "Then run tests",
      disposition: "queued",
      streamingBehavior: "followUp",
      now: 4040,
    });
    expect(state.queued.followUp).toEqual(["Then run tests"]);

    // Follow-up handled -> does not add to queue
    state = sessionReducer(state, {
      type: "FOLLOW_UP_RESULT",
      message: "/status",
      disposition: "handled",
      now: 4050,
    });
    expect(state.queued.followUp).toEqual(["Then run tests"]);

    // Authoritative queue_update replaces queue when Pi consumes steer
    state = sessionReducer(state, {
      type: "PI_EVENT",
      event: {
        type: "queue_update",
        steering: [],
        followUp: ["Then run tests"],
      },
      now: 4060,
    });
    expect(state.queued).toEqual({ steering: [], followUp: ["Then run tests"] });

    // Clear queue
    state = sessionReducer(state, { type: "CLEAR_QUEUE_RESULT", now: 4070 });
    expect(state.queued).toEqual({ steering: [], followUp: [] });
  });

  it("queues blocking extension_ui_request dialogs, removes on response, and handles fire-and-forget notices", () => {
    let state = createInitialSessionViewState("sess-5", "/repo", null, 5000);

    // Blocking confirm dialog
    state = sessionReducer(state, {
      type: "EXTENSION_UI_REQUEST",
      request: {
        type: "extension_ui_request",
        id: "ui-1",
        method: "confirm",
        title: "Run migration?",
        message: "Applies 2 SQL scripts",
        timeout: 15_000,
      },
      now: 5010,
    });
    expect(state.pendingDialogs).toHaveLength(1);
    expect(state.pendingDialogs[0]?.expiresAt).toBe(20_010);
    expect(state.phase).toBe("awaiting_ui");

    // Blocking select dialog queues behind confirm
    state = sessionReducer(state, {
      type: "EXTENSION_UI_REQUEST",
      request: {
        type: "extension_ui_request",
        id: "ui-2",
        method: "select",
        title: "Choose target",
        options: ["staging", "prod"],
      },
      now: 5020,
    });
    expect(state.pendingDialogs).toHaveLength(2);

    // Fire-and-forget notices MUST NOT enter pendingDialogs
    state = sessionReducer(state, {
      type: "EXTENSION_UI_REQUEST",
      request: {
        type: "extension_ui_request",
        id: "ui-n1",
        method: "notify",
        message: "Build succeeded",
        notifyType: "info",
      },
      now: 5030,
    });
    state = sessionReducer(state, {
      type: "EXTENSION_UI_REQUEST",
      request: {
        type: "extension_ui_request",
        id: "ui-s1",
        method: "setStatus",
        statusKey: "git",
        statusText: "clean",
      },
      now: 5040,
    });
    state = sessionReducer(state, {
      type: "EXTENSION_UI_REQUEST",
      request: {
        type: "extension_ui_request",
        id: "ui-w1",
        method: "setWidget",
        widgetKey: "tests",
        widgetLines: ["12 passed"],
        widgetPlacement: "aboveEditor",
      },
      now: 5050,
    });
    state = sessionReducer(state, {
      type: "EXTENSION_UI_REQUEST",
      request: {
        type: "extension_ui_request",
        id: "ui-t1",
        method: "setTitle",
        title: "Migration Session",
      },
      now: 5060,
    });
    state = sessionReducer(state, {
      type: "EXTENSION_UI_REQUEST",
      request: {
        type: "extension_ui_request",
        id: "ui-e1",
        method: "set_editor_text",
        text: "git status",
      },
      now: 5070,
    });

    expect(state.pendingDialogs).toHaveLength(2);
    expect(state.notifications).toHaveLength(1);
    expect(state.statusPills.git?.text).toBe("clean");
    expect(state.widgets.tests?.lines).toEqual(["12 passed"]);
    expect(state.windowTitle).toBe("Migration Session");
    expect(state.editorTextOverride?.text).toBe("git status");

    // Responding removes dialogs cleanly
    state = sessionReducer(state, { type: "EXTENSION_UI_RESPONDED", id: "ui-1", now: 5080 });
    expect(state.pendingDialogs.map((d) => d.request.id)).toEqual(["ui-2"]);
    expect(state.phase).toBe("awaiting_ui");

    state = sessionReducer(state, { type: "EXTENSION_UI_RESPONDED", id: "ui-2", now: 5090 });
    expect(state.pendingDialogs).toHaveLength(0);
    expect(state.phase).toBe("idle");
  });

  it("hydrates get_messages history and binds ToolResultMessage onto matching ToolCall blocks", () => {
    const history: AgentMessage[] = [
      { role: "user", content: "Inspect package.json", timestamp: 6000 },
      makeAssistantMessage(
        [
          { type: "thinking", thinking: "Need to read package.json" },
          { type: "toolCall", id: "call-1", name: "read", arguments: { path: "package.json" } },
        ],
        { stopReason: "toolUse", timestamp: 6010 },
      ),
      {
        role: "toolResult",
        toolCallId: "call-1",
        toolName: "read",
        content: [{ type: "text", text: '{"name":"pi-desktop"}' }],
        isError: false,
        timestamp: 6050,
        durationMs: 40,
      },
      makeAssistantMessage([{ type: "text", text: "The package is pi-desktop." }], {
        stopReason: "stop",
        timestamp: 6100,
      }),
    ];

    let state = createInitialSessionViewState("sess-6", "/repo", null, 6200);
    state = sessionReducer(state, { type: "HYDRATE_MESSAGES", messages: history, now: 6210 });

    expect(state.hydrated).toBe(true);
    expect(state.items).toHaveLength(3);
    expect(state.items[0]?.kind).toBe("user");
    const firstAssistant = state.items[1] as AssistantTurnItem;
    expect(firstAssistant.toolCalls[0]?.status).toBe("done");
    expect(firstAssistant.toolCalls[0]?.durationMs).toBe(40);
    expect(firstAssistant.toolCalls[0]?.resultContent?.[0]).toEqual({
      type: "text",
      text: '{"name":"pi-desktop"}',
    });
    const secondAssistant = state.items[2] as AssistantTurnItem;
    expect(secondAssistant.text).toBe("The package is pi-desktop.");
  });

  it("correlates bash_execution_update streaming deltas onto the active BASH_STARTED item even when daemon RPC id differs", () => {
    let state = createInitialSessionViewState("sess-7", "/repo", null, 7000);
    state = sessionReducer(state, {
      type: "BASH_STARTED",
      id: "bash-1",
      command: 'echo "hello pi desktop"',
      excludeFromContext: true,
      now: 7010,
    });

    // Daemon assigns its own RPC id ("rpc-42") when emitting bash_execution_update
    state = sessionReducer(state, {
      type: "PI_EVENT",
      event: {
        type: "bash_execution_update",
        id: "rpc-42",
        delta: "hello pi desktop\n",
      },
      now: 7020,
    });

    expect(state.items).toHaveLength(1);
    expect(state.items[0]?.kind).toBe("bash");
    if (state.items[0]?.kind !== "bash") throw new Error("Expected bash item");
    expect(state.items[0].bash.command).toBe('echo "hello pi desktop"');
    expect(state.items[0].bash.output).toBe("hello pi desktop\n");
    expect(state.items[0].bash.status).toBe("running");

    state = sessionReducer(state, {
      type: "BASH_FINISHED",
      id: "bash-1",
      command: 'echo "hello pi desktop"',
      output: "hello pi desktop\n",
      exitCode: 0,
      cancelled: false,
      truncated: false,
      now: 7030,
    });

    expect(state.items).toHaveLength(1);
    if (state.items[0]?.kind !== "bash") throw new Error("Expected bash item");
    expect(state.items[0].bash.status).toBe("done");
    expect(state.items[0].bash.exitCode).toBe(0);
  });
});
