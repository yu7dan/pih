import { describe, expect, it } from "vitest";
import {
  DAEMON_PROTOCOL_VERSION,
  createDaemonErrorResponse,
  createDaemonEvent,
  createDaemonRequest,
  createDaemonSuccessResponse,
  encodePiSessionDirName,
  isDaemonEvent,
  isDaemonEventName,
  isDaemonMethod,
  isDaemonRequest,
  isDaemonResponse,
  type DaemonMethod,
  isFileEntry,
  isPiRpcEvent,
  isPiRpcStdoutRecord,
  isRpcExtensionUIDialogRequest,
  isRpcExtensionUIRequest,
  isRpcExtensionUIResponse,
  isRpcResponse,
  isSessionEntry,
  isSessionHeader,
  parseClientMessage,
  parseDaemonMessage,
  serializeJsonlRecord,
  splitJsonlBuffer,
  type PiRpcEvent,
  type RpcCommand,
  type RpcExtensionUIRequest,
  type RpcResponse,
} from "../index.js";

describe("Pi 1.7.0 strict LF JSONL framing", () => {
  it("serializes commands with trailing LF only", () => {
    const cmd: RpcCommand = { id: "req-1", type: "get_state" };
    const serialized = serializeJsonlRecord(cmd);
    expect(serialized).toBe('{"id":"req-1","type":"get_state"}\n');
    expect(serialized.endsWith("\r\n")).toBe(false);
  });

  it("splits strictly on LF, strips optional CR, and preserves U+2028/U+2029", () => {
    const lineWithUnicodeSeps = JSON.stringify({
      type: "message_update",
      usage: {
        input: 10,
        output: 5,
        cacheRead: 0,
        cacheWrite: 0,
        totalTokens: 15,
        cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
      },
      assistantMessageEvent: {
        type: "text_delta",
        contentIndex: 0,
        delta: "before\u2028middle\u2029after",
      },
    });

    const chunk = `${lineWithUnicodeSeps}\r\n{"type":"agent_settled","aborted":false}\n{"type":"partial`;
    const result = splitJsonlBuffer(chunk);

    expect(result.lines).toHaveLength(2);
    expect(result.remainder).toBe('{"type":"partial');

    const parsedFirst = JSON.parse(result.lines[0]!) as PiRpcEvent;
    expect(isPiRpcEvent(parsedFirst)).toBe(true);
    if (parsedFirst.type === "message_update" && parsedFirst.assistantMessageEvent.type === "text_delta") {
      expect(parsedFirst.assistantMessageEvent.delta).toBe("before\u2028middle\u2029after");
    } else {
      throw new Error("Expected message_update text_delta");
    }

    const parsedSecond = JSON.parse(result.lines[1]!) as PiRpcEvent;
    expect(parsedSecond).toEqual({ type: "agent_settled", aborted: false });
  });
});

describe("Pi 1.7.0 RPC runtime type guards", () => {
  it("recognizes valid RpcResponse success and error records", () => {
    const okResp: RpcResponse = {
      id: "req-2",
      type: "response",
      command: "prompt",
      success: true,
      data: { disposition: "started" },
    };
    const errResp: RpcResponse = {
      id: "req-3",
      type: "response",
      command: "set_model",
      success: false,
      error: "Model not found",
    };

    expect(isRpcResponse(okResp)).toBe(true);
    expect(isRpcResponse(errResp)).toBe(true);
    expect(isPiRpcStdoutRecord(okResp)).toBe(true);
    expect(isRpcResponse({ type: "response", command: "x", success: false })).toBe(false);
  });

  it("distinguishes Pi 1.7.0 events including compaction_start, agent_settled, and extension_error", () => {
    const events: PiRpcEvent[] = [
      { type: "agent_start" },
      { type: "agent_end", messages: [], willRetry: false },
      { type: "agent_settled", aborted: false },
      { type: "compaction_start", reason: "threshold" },
      {
        type: "tool_execution_end",
        toolCallId: "call_1",
        toolName: "edit",
        result: { content: [] },
        isError: false,
        durationMs: 42,
        parentToolCallId: "call_0",
      },
      { type: "bash_execution_update", id: "req-9", delta: "ok\n" },
      {
        type: "extension_error",
        extensionPath: "/ext/demo.ts",
        event: "tool_call",
        error: "boom",
      },
    ];

    for (const ev of events) {
      expect(isPiRpcEvent(ev)).toBe(true);
      expect(isPiRpcStdoutRecord(ev)).toBe(true);
    }

    expect(isPiRpcEvent({ type: "auto_compaction_start" })).toBe(false);
    expect(isPiRpcEvent({ type: "unknown_event" })).toBe(false);
  });

  it("distinguishes blocking dialog vs fire-and-forget Extension UI requests", () => {
    const confirmReq: RpcExtensionUIRequest = {
      type: "extension_ui_request",
      id: "ui-1",
      method: "confirm",
      title: "Proceed?",
      message: "Run destructive action",
      timeout: 5000,
    };
    const notifyReq: RpcExtensionUIRequest = {
      type: "extension_ui_request",
      id: "ui-2",
      method: "notify",
      message: "Saved",
      notifyType: "info",
    };

    expect(isRpcExtensionUIRequest(confirmReq)).toBe(true);
    expect(isRpcExtensionUIDialogRequest(confirmReq)).toBe(true);

    expect(isRpcExtensionUIRequest(notifyReq)).toBe(true);
    expect(isRpcExtensionUIDialogRequest(notifyReq)).toBe(false);

    expect(
      isRpcExtensionUIResponse({ type: "extension_ui_response", id: "ui-1", confirmed: true }),
    ).toBe(true);
    expect(
      isRpcExtensionUIResponse({ type: "extension_ui_response", id: "ui-1", cancelled: true }),
    ).toBe(true);
    expect(isRpcExtensionUIResponse({ type: "extension_ui_response", id: "ui-1" })).toBe(false);
  });
});

describe("Pi 1.7.0 session tree guards and path encoding", () => {
  it("encodes cwd identically to Pi SessionManager", () => {
    expect(encodePiSessionDirName("/Users/alice/projects/pi-desktop")).toBe(
      "--Users-alice-projects-pi-desktop--",
    );
    expect(encodePiSessionDirName("/Users/alice/projects/pi-desktop/")).toBe(
      "--Users-alice-projects-pi-desktop--",
    );
    expect(encodePiSessionDirName("C:\\Users\\alice\\repo")).toBe("--C--Users-alice-repo--");
  });

  it("validates session headers and entries", () => {
    const header = {
      type: "session",
      version: 3,
      id: "sess-1",
      timestamp: "2026-01-01T00:00:00.000Z",
      cwd: "/tmp/repo",
    };
    const entry = {
      type: "context_edit",
      id: "a1b2c3d4",
      parentId: null,
      timestamp: "2026-01-01T00:00:01.000Z",
      targetId: "00001111",
      replacement: null,
    };

    expect(isSessionHeader(header)).toBe(true);
    expect(isFileEntry(header)).toBe(true);
    expect(isSessionEntry(entry)).toBe(true);
    expect(isFileEntry(entry)).toBe(true);
    expect(isSessionEntry({ type: "bogus", id: "1", parentId: null, timestamp: "now" })).toBe(
      false,
    );
  });
});

describe("Daemon protocol envelopes", () => {
  it("round-trips requests, responses, and events cleanly", () => {
    const req = createDaemonRequest("r-1", "pi.command", {
      sessionId: "s-1",
      command: { type: "get_available_thinking_levels" },
    });
    expect(isDaemonRequest(req)).toBe(true);

    const parsedReq = parseClientMessage(JSON.stringify(req));
    expect(parsedReq.ok).toBe(true);
    if (parsedReq.ok) {
      expect(parsedReq.value).toEqual(req);
    }

    const res = createDaemonSuccessResponse("r-1", "sessions.detach", { detached: true });
    expect(isDaemonResponse(res)).toBe(true);
    const parsedRes = parseDaemonMessage(JSON.stringify(res));
    expect(parsedRes.ok).toBe(true);

    const errRes = createDaemonErrorResponse(
      "r-2",
      "sessions.close",
      "SESSION_NOT_FOUND",
      "No session",
    );
    expect(isDaemonResponse(errRes)).toBe(true);

    const ev = createDaemonEvent("pi.event", {
      sessionId: "s-1",
      event: { type: "agent_settled", aborted: false },
    });
    expect(isDaemonEvent(ev)).toBe(true);
    const parsedEv = parseDaemonMessage(JSON.stringify(ev));
    expect(parsedEv.ok).toBe(true);
  });

  it("rejects malformed or unsupported protocol messages with structured codes", () => {
    const badJson = parseClientMessage("{not-json");
    expect(badJson.ok).toBe(false);
    if (!badJson.ok) expect(badJson.code).toBe("INVALID_MESSAGE");

    const wrongVersion = parseClientMessage(
      JSON.stringify({
        kind: "request",
        version: "99.0.0",
        requestId: "r-1",
        method: "daemon.info",
        params: {},
      }),
    );
    expect(wrongVersion.ok).toBe(false);
    if (!wrongVersion.ok) expect(wrongVersion.code).toBe("UNSUPPORTED_PROTOCOL");

    const unknownMethod = parseClientMessage(
      JSON.stringify({
        kind: "request",
        version: DAEMON_PROTOCOL_VERSION,
        requestId: "r-2",
        method: "does.not.exist",
        params: {},
      }),
    );
    expect(unknownMethod.ok).toBe(false);
    if (!unknownMethod.ok) {
      expect(unknownMethod.code).toBe("UNKNOWN_METHOD");
      expect(unknownMethod.requestId).toBe("r-2");
    }
  });

  it("validates all Phase 2 daemon methods and settings.updated event", () => {
    const phase2Methods: DaemonMethod[] = [
      "sessions.rename",
      "sessions.delete",
      "sessions.restore",
      "sessions.update_meta",
      "sessions.export_markdown",
      "projects.add",
      "projects.remove",
      "projects.update_meta",
      "workspace.list_files",
      "workspace.read_file",
      "workspace.git_branches",
      "settings.get",
      "settings.update",
      "pi.resources",
      "daemon.logs",
    ];

    for (const method of phase2Methods) {
      expect(isDaemonMethod(method)).toBe(true);
      const parsed = parseClientMessage(
        JSON.stringify({
          kind: "request",
          version: DAEMON_PROTOCOL_VERSION,
          requestId: `req-${method}`,
          method,
          params: {},
        }),
      );
      expect(parsed.ok).toBe(true);
    }

    expect(isDaemonEventName("settings.updated")).toBe(true);
    const settingsEv = createDaemonEvent("settings.updated", {
      settings: {
        theme: "light",
        fontSize: 13,
        codeFontSize: 12,
        density: "comfortable",
        reduceMotion: false,
        defaultEditor: "cursor",
        sidebarWidth: 264,
        inspectorWidth: 340,
        showArchivedSessions: false,
      },
    });
    expect(isDaemonEvent(settingsEv)).toBe(true);
    const parsedEv = parseDaemonMessage(JSON.stringify(settingsEv));
    expect(parsedEv.ok).toBe(true);
  });
});
