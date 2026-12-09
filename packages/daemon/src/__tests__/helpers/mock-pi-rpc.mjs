#!/usr/bin/env node
/**
 * Deterministic mock `pi --mode rpc` subprocess for automated daemon tests.
 * Uses strict LF-only JSONL framing (never Node readline) to validate U+2028/U+2029 preservation.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { StringDecoder } from "node:string_decoder";

const args = process.argv.slice(2);
let sessionFile;
let sessionName;
let thinkingLevel = "medium";
let isStreaming = false;
let isCompacting = false;

for (let i = 0; i < args.length; i++) {
  if (args[i] === "--session" && args[i + 1]) {
    sessionFile = args[++i];
  } else if (args[i] === "--name" && args[i + 1]) {
    sessionName = args[++i];
  }
}

const piSessionId = "mock-pi-session-001";
const mockModel = {
  id: "mock-model-1",
  name: "Mock Model 1",
  api: "anthropic-messages",
  provider: "mock-provider",
  baseUrl: "https://example.invalid",
  reasoning: true,
  input: ["text"],
  contextWindow: 200000,
  maxTokens: 8192,
  cost: { input: 1, output: 2, cacheRead: 0, cacheWrite: 0 },
};

const emptyUsage = {
  input: 10,
  output: 20,
  cacheRead: 0,
  cacheWrite: 0,
  totalTokens: 30,
  cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
};

function emit(record) {
  process.stdout.write(`${JSON.stringify(record)}\n`);
}

let pendingDialogResolve = null;

function waitForDialogResponse() {
  return new Promise((resolve) => {
    pendingDialogResolve = resolve;
  });
}

async function handlePrompt(cmd) {
  const text = cmd.message ?? "";

  if (text === "trigger-crash") {
    emit({ id: cmd.id, type: "response", command: "prompt", success: true, data: { disposition: "started" } });
    process.stderr.write("fatal mock crash\n");
    process.exit(42);
  }

  emit({ id: cmd.id, type: "response", command: "prompt", success: true, data: { disposition: "started" } });
  isStreaming = true;
  emit({ type: "agent_start" });
  emit({ type: "turn_start" });

  if (text === "trigger-stderr") {
    process.stderr.write("mock diagnostic stderr line\n");
  }

  if (text === "trigger-ui-dialog") {
    // Fire-and-forget notification (must NOT increment pendingUiRequestCount)
    emit({
      type: "extension_ui_request",
      id: "ui-notify-1",
      method: "notify",
      message: "Preparing confirmation",
      notifyType: "info",
    });
    // Blocking confirm dialog
    emit({
      type: "extension_ui_request",
      id: "ui-confirm-1",
      method: "confirm",
      title: "Proceed?",
      message: "Confirm mock action",
    });
    const uiRes = await waitForDialogResponse();
    const replyText = `dialog_result:${JSON.stringify(uiRes)}`;
    const assistantMsg = {
      role: "assistant",
      content: [{ type: "text", text: replyText }],
      api: mockModel.api,
      provider: mockModel.provider,
      model: mockModel.id,
      usage: emptyUsage,
      stopReason: "stop",
      timestamp: Date.now(),
    };
    emit({ type: "message_start", message: assistantMsg });
    emit({
      type: "message_update",
      usage: emptyUsage,
      assistantMessageEvent: { type: "text_delta", contentIndex: 0, delta: replyText },
    });
    emit({ type: "message_end", message: assistantMsg });
    emit({ type: "turn_end", message: assistantMsg, toolResults: [] });
    emit({ type: "agent_end", messages: [assistantMsg], willRetry: false });
    isStreaming = false;
    emit({ type: "agent_settled", aborted: false });
    return;
  }

  if (text === "trigger-compaction-retry") {
    isCompacting = true;
    emit({ type: "compaction_start", reason: "threshold" });
    emit({
      type: "summarization_retry_scheduled",
      attempt: 1,
      maxAttempts: 2,
      delayMs: 10,
      errorMessage: "rate limit",
    });
    emit({
      type: "summarization_retry_attempt_start",
      source: "compaction",
      reason: "threshold",
    });
    emit({ type: "summarization_retry_finished" });
    isCompacting = false;
    emit({
      type: "compaction_end",
      reason: "threshold",
      result: { summary: "compacted", firstKeptEntryId: "e1", tokensBefore: 5000 },
      aborted: false,
      willRetry: false,
    });
    emit({
      type: "auto_retry_start",
      attempt: 1,
      maxAttempts: 2,
      delayMs: 10,
      errorMessage: "overloaded",
    });
    emit({ type: "auto_retry_end", success: true, attempt: 1 });
  }

  if (text === "trigger-git-edit") {
    // Allow daemon turn_start git snapshot to settle before editing files on disk.
    await new Promise((r) => setTimeout(r, 150));
    emit({
      type: "tool_execution_start",
      toolCallId: "tc-edit-1",
      toolName: "edit",
      args: { path: "app.txt" },
    });
    writeFileSync(join(process.cwd(), "app.txt"), "line 1\nline 2 modified\nline 3\nline 4 added\n", "utf8");
    emit({
      type: "tool_execution_end",
      toolCallId: "tc-edit-1",
      toolName: "edit",
      result: { content: [{ type: "text", text: "edited app.txt" }] },
      isError: false,
      durationMs: 12,
    });

    emit({
      type: "tool_execution_start",
      toolCallId: "tc-write-1",
      toolName: "write",
      args: { path: "notes.txt" },
    });
    writeFileSync(join(process.cwd(), "notes.txt"), "brand new untracked file\n", "utf8");
    emit({
      type: "tool_execution_end",
      toolCallId: "tc-write-1",
      toolName: "write",
      result: { content: [{ type: "text", text: "wrote notes.txt" }] },
      isError: false,
      durationMs: 8,
    });
  } else {
    // Emit nested tool execution preserving parentToolCallId
    emit({
      type: "tool_execution_start",
      toolCallId: "tc-parent",
      toolName: "outer_tool",
      args: { query: "test" },
    });
    emit({
      type: "tool_execution_start",
      toolCallId: "tc-child",
      toolName: "read",
      args: { path: "README.md" },
      parentToolCallId: "tc-parent",
    });
    emit({
      type: "tool_execution_update",
      toolCallId: "tc-child",
      toolName: "read",
      args: { path: "README.md" },
      partialResult: { content: [{ type: "text", text: "partial" }] },
      parentToolCallId: "tc-parent",
    });
    emit({
      type: "tool_execution_end",
      toolCallId: "tc-child",
      toolName: "read",
      result: { content: [{ type: "text", text: "done" }] },
      isError: false,
      durationMs: 5,
      parentToolCallId: "tc-parent",
    });
    emit({
      type: "tool_execution_end",
      toolCallId: "tc-parent",
      toolName: "outer_tool",
      result: { content: [{ type: "text", text: "parent done" }] },
      isError: false,
      durationMs: 9,
    });
  }

  const echoText = `echo:${text}`;
  const assistantMsg = {
    role: "assistant",
    content: [{ type: "text", text: echoText }],
    api: mockModel.api,
    provider: mockModel.provider,
    model: mockModel.id,
    usage: emptyUsage,
    stopReason: "stop",
    timestamp: Date.now(),
  };

  emit({ type: "message_start", message: assistantMsg });
  emit({
    type: "message_update",
    usage: emptyUsage,
    assistantMessageEvent: { type: "text_start", contentIndex: 0 },
  });
  emit({
    type: "message_update",
    usage: emptyUsage,
    assistantMessageEvent: { type: "text_delta", contentIndex: 0, delta: echoText },
  });
  emit({
    type: "message_update",
    usage: emptyUsage,
    assistantMessageEvent: { type: "text_end", contentIndex: 0, content: echoText },
  });
  emit({ type: "message_end", message: assistantMsg });
  emit({ type: "turn_end", message: assistantMsg, toolResults: [] });
  emit({ type: "agent_end", messages: [assistantMsg], willRetry: false });
  isStreaming = false;
  emit({ type: "agent_settled", aborted: false });
}

function handleRecord(record) {
  if (record.type === "extension_ui_response") {
    if (pendingDialogResolve) {
      const fn = pendingDialogResolve;
      pendingDialogResolve = null;
      fn(record);
    }
    return;
  }

  switch (record.type) {
    case "get_state":
      emit({
        id: record.id,
        type: "response",
        command: "get_state",
        success: true,
        data: {
          model: mockModel,
          thinkingLevel,
          isStreaming,
          isCompacting,
          steeringMode: "all",
          followUpMode: "all",
          sessionFile,
          sessionId: piSessionId,
          sessionName,
          autoCompactionEnabled: true,
          messageCount: 0,
          pendingMessageCount: 0,
        },
      });
      break;

    case "get_available_models":
      emit({
        id: record.id,
        type: "response",
        command: "get_available_models",
        success: true,
        data: { models: [mockModel] },
      });
      break;

    case "set_thinking_level":
      thinkingLevel = record.level;
      emit({
        id: record.id,
        type: "response",
        command: "set_thinking_level",
        success: true,
      });
      emit({ type: "thinking_level_changed", level: thinkingLevel });
      break;

    case "set_session_name":
      sessionName = record.name;
      emit({
        id: record.id,
        type: "response",
        command: "set_session_name",
        success: true,
      });
      emit({ type: "session_info_changed", name: sessionName });
      break;

    case "prompt":
      void handlePrompt(record);
      break;

    default:
      emit({
        id: record.id,
        type: "response",
        command: record.type ?? "unknown",
        success: false,
        error: `Unsupported mock command: ${String(record.type)}`,
      });
      break;
  }
}

const decoder = new StringDecoder("utf8");
let buffer = "";

process.stdin.on("data", (chunk) => {
  buffer += decoder.write(chunk);
  let start = 0;
  while (true) {
    const lf = buffer.indexOf("\n", start);
    if (lf === -1) {
      buffer = buffer.slice(start);
      break;
    }
    const end = lf > start && buffer.charCodeAt(lf - 1) === 0x0d ? lf - 1 : lf;
    if (end > start) {
      const line = buffer.slice(start, end);
      try {
        handleRecord(JSON.parse(line));
      } catch (err) {
        emit({
          type: "response",
          command: "parse",
          success: false,
          error: String(err),
        });
      }
    }
    start = lf + 1;
  }
});

process.stdin.on("end", () => {
  process.exit(0);
});

process.on("SIGTERM", () => {
  process.exit(0);
});
