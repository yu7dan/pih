import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { DAEMON_HEALTH_PATH, type DaemonHealthResponse } from "@pi-desktop/shared";
import { createDaemonServer, type DaemonServerHandle } from "../server.js";
import { TestDaemonClient } from "./helpers/ws-client.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const MOCK_PI_BIN = resolve(__dirname, "helpers/mock-pi-rpc.mjs");

describe("Pi RPC process bridge & session manager", () => {
  let daemon: DaemonServerHandle | undefined;
  let tempDir: string | undefined;
  const openClients: TestDaemonClient[] = [];

  afterEach(async () => {
    for (const c of openClients) {
      await c.close();
    }
    openClients.length = 0;

    if (daemon) {
      await daemon.stop();
      daemon = undefined;
    }
    if (tempDir) {
      await rm(tempDir, { recursive: true, force: true });
      tempDir = undefined;
    }
  });

  async function setupDaemon() {
    tempDir = await mkdtemp(join(tmpdir(), "pi-daemon-rpc-test-"));
    daemon = createDaemonServer({
      host: "127.0.0.1",
      port: 0,
      sessionsDir: join(tempDir, "sessions"),
      agentDir: tempDir,
      piBinPath: MOCK_PI_BIN,
      piVersion: "1.7.0-mock",
      watchSessions: false,
      shutdownGraceMs: 1000,
    });
    const addr = await daemon.start();
    const client = await TestDaemonClient.connect(addr.host, addr.port);
    openClients.push(client);
    return { addr, client, cwd: tempDir };
  }

  it("handles strict LF JSONL with U+2028/U+2029, command correlation, delta events, and parentToolCallId", async () => {
    const { addr, client, cwd } = await setupDaemon();

    const attached = await client.request("sessions.attach", {
      cwd,
      mode: "new",
      name: "Unicode Session",
    });

    expect(attached.reused).toBe(false);
    expect(attached.session.status).toBe("idle");
    expect(attached.session.piSessionId).toBe("mock-pi-session-001");
    expect(attached.session.sessionName).toBe("Unicode Session");
    expect(attached.session.model?.id).toBe("mock-model-1");

    // Verify /health reflects activeSessions = 1 and connectedClients = 1
    const healthRes = await fetch(`http://${addr.host}:${addr.port}${DAEMON_HEALTH_PATH}`);
    const health = (await healthRes.json()) as DaemonHealthResponse;
    expect(health.daemon.activeSessions).toBe(1);
    expect(health.daemon.connectedClients).toBe(1);

    // Send prompt containing U+2028 (Line Separator) and U+2029 (Paragraph Separator)
    const trickyPrompt = `before\u2028middle\u2029after`;
    const settledPromise = client.waitForEvent(
      "pi.event",
      (ev) => ev.payload.event.type === "agent_settled",
    );

    const promptRes = await client.request("pi.command", {
      sessionId: attached.session.sessionId,
      command: { type: "prompt", message: trickyPrompt },
    });

    expect(promptRes.response.success).toBe(true);
    if (promptRes.response.success && promptRes.response.command === "prompt") {
      expect(promptRes.response.data.disposition).toBe("started");
    }

    await settledPromise;

    const piEvents = client.events
      .filter((e) => e.event === "pi.event")
      .map((e) => e.payload.event);

    // Check delta message_update preserved U+2028 and U+2029 intact
    const textDelta = piEvents.find(
      (e) => e.type === "message_update" && e.assistantMessageEvent.type === "text_delta",
    );
    expect(textDelta).toBeDefined();
    if (textDelta?.type === "message_update" && textDelta.assistantMessageEvent.type === "text_delta") {
      expect(textDelta.assistantMessageEvent.delta).toBe(`echo:${trickyPrompt}`);
    }

    // Check nested tool execution preserved parentToolCallId
    const childToolStart = piEvents.find(
      (e) => e.type === "tool_execution_start" && e.toolCallId === "tc-child",
    );
    expect(childToolStart).toBeDefined();
    if (childToolStart?.type === "tool_execution_start") {
      expect(childToolStart.parentToolCallId).toBe("tc-parent");
    }

    // Concurrent commands + RpcErrorResponse pass-through
    const [modelsRes, thinkingRes, unknownRes] = await Promise.all([
      client.request("pi.command", {
        sessionId: attached.session.sessionId,
        command: { type: "get_available_models" },
      }),
      client.request("pi.command", {
        sessionId: attached.session.sessionId,
        command: { type: "set_thinking_level", level: "high" },
      }),
      client.request("pi.command", {
        sessionId: attached.session.sessionId,
        command: { type: "abort_bash" },
      }),
    ]);

    expect(modelsRes.response.success).toBe(true);
    expect(thinkingRes.response.success).toBe(true);
    expect(unknownRes.response.success).toBe(false);
    if (!unknownRes.response.success) {
      expect(unknownRes.response.error).toContain("Unsupported mock command");
    }

    // Check live descriptor reflects updated thinkingLevel
    const live = await client.request("sessions.list_live", {});
    expect(live.sessions).toHaveLength(1);
    expect(live.sessions[0]?.thinkingLevel).toBe("high");
    expect(live.sessions[0]?.status).toBe("idle");

    // Cleanly close session
    const exitPromise = client.waitForEvent("pi.process_exit");
    const closed = await client.request("sessions.close", {
      sessionId: attached.session.sessionId,
    });
    expect(closed.closed).toBe(true);

    const exitEvent = await exitPromise;
    expect(exitEvent.payload.unexpected).toBe(false);

    const liveAfter = await client.request("sessions.list_live", {});
    expect(liveAfter.sessions).toHaveLength(0);
  });

  it("handles Extension UI dialogs, pending dialog replay on reconnect, and session reuse without duplicates", async () => {
    const { addr, client, cwd } = await setupDaemon();
    const fakeSessionPath = join(cwd, "sessions", "fake.jsonl");

    const attached1 = await client.request("sessions.attach", {
      cwd,
      mode: "resume",
      sessionPath: fakeSessionPath,
    });
    expect(attached1.reused).toBe(false);

    // Trigger blocking confirm dialog + fire-and-forget notify
    const confirmDialogPromise = client.waitForEvent(
      "pi.extension_ui_request",
      (ev) => ev.payload.request.method === "confirm",
    );
    await client.request("pi.command", {
      sessionId: attached1.session.sessionId,
      command: { type: "prompt", message: "trigger-ui-dialog" },
    });

    const confirmEvent = await confirmDialogPromise;
    expect(confirmEvent.payload.request.id).toBe("ui-confirm-1");

    // Descriptor should be waiting_ui with pendingUiRequestCount = 1 (notify must NOT count)
    const liveMid = await client.request("sessions.list_live", {});
    expect(liveMid.sessions).toHaveLength(1);
    expect(liveMid.sessions[0]?.status).toBe("waiting_ui");
    expect(liveMid.sessions[0]?.pendingUiRequestCount).toBe(1);

    // Second client attaches to the same sessionPath -> must reuse existing process AND replay pending dialog!
    const client2 = await TestDaemonClient.connect(addr.host, addr.port);
    openClients.push(client2);

    const replayPromise = client2.waitForEvent(
      "pi.extension_ui_request",
      (ev) => ev.payload.request.id === "ui-confirm-1",
    );
    const attached2 = await client2.request("sessions.attach", {
      cwd,
      mode: "resume",
      sessionPath: fakeSessionPath,
    });
    expect(attached2.reused).toBe(true);
    expect(attached2.session.sessionId).toBe(attached1.session.sessionId);

    const replayed = await replayPromise;
    expect(replayed.payload.request.method).toBe("confirm");

    // Still only 1 live process
    const liveStillOne = await client2.request("sessions.list_live", {});
    expect(liveStillOne.sessions).toHaveLength(1);

    // Client2 responds to the blocking UI dialog
    const settledPromise = client2.waitForEvent(
      "pi.event",
      (ev) => ev.payload.event.type === "agent_settled",
    );
    const uiForward = await client2.request("pi.extension_ui_response", {
      sessionId: attached1.session.sessionId,
      response: {
        type: "extension_ui_response",
        id: "ui-confirm-1",
        confirmed: true,
      },
    });
    expect(uiForward.forwarded).toBe(true);

    await settledPromise;

    // Verify assistant echoed the confirmed UI response
    const msgEnd = client2.events.find(
      (e) => e.event === "pi.event" && e.payload.event.type === "message_end",
    );
    expect(msgEnd).toBeDefined();
    if (msgEnd?.event === "pi.event" && msgEnd.payload.event.type === "message_end") {
      const msg = msgEnd.payload.event.message;
      if (msg.role === "assistant" && msg.content[0]?.type === "text") {
        expect(msg.content[0].text).toContain('"confirmed":true');
      }
    }

    // Verify status returned to idle and pendingUiRequestCount = 0
    const liveDone = await client2.request("sessions.list_live", {});
    expect(liveDone.sessions[0]?.status).toBe("idle");
    expect(liveDone.sessions[0]?.pendingUiRequestCount).toBe(0);
  });

  it("supports sessions.detach without killing Pi, compaction/retry events, stderr, and unexpected crash handling", async () => {
    const { addr, client, cwd } = await setupDaemon();

    const attached = await client.request("sessions.attach", { cwd, mode: "ephemeral" });
    const sessionId = attached.session.sessionId;

    const client2 = await TestDaemonClient.connect(addr.host, addr.port);
    openClients.push(client2);
    const attached2 = await client2.request("sessions.attach", { cwd, sessionId });
    expect(attached2.reused).toBe(true);

    // Detach client1: client1 should NOT receive subsequent pi.event, while client2 still does
    const detachRes = await client.request("sessions.detach", { sessionId });
    expect(detachRes.detached).toBe(true);

    const client1EventCountBefore = client.events.filter((e) => e.event === "pi.event").length;

    const settledPromise = client2.waitForEvent(
      "pi.event",
      (ev) => ev.payload.event.type === "agent_settled",
    );
    await client2.request("pi.command", {
      sessionId,
      command: { type: "prompt", message: "trigger-compaction-retry" },
    });
    await settledPromise;

    const client1EventCountAfter = client.events.filter((e) => e.event === "pi.event").length;
    expect(client1EventCountAfter).toBe(client1EventCountBefore);

    const client2EventTypes = client2.events
      .filter((e) => e.event === "pi.event")
      .map((e) => e.payload.event.type);
    expect(client2EventTypes).toContain("compaction_start");
    expect(client2EventTypes).toContain("compaction_end");
    expect(client2EventTypes).toContain("auto_retry_start");
    expect(client2EventTypes).toContain("auto_retry_end");
    expect(client2EventTypes).toContain("summarization_retry_scheduled");
    expect(client2EventTypes).toContain("summarization_retry_attempt_start");
    expect(client2EventTypes).toContain("summarization_retry_finished");

    // Stderr forwarding
    const stderrPromise = client2.waitForEvent("pi.stderr");
    const settledStderr = client2.waitForEvent(
      "pi.event",
      (ev) => ev.payload.event.type === "agent_settled",
      5000,
      client2.events.length,
    );
    await client2.request("pi.command", {
      sessionId,
      command: { type: "prompt", message: "trigger-stderr" },
    });
    const stderrEv = await stderrPromise;
    expect(stderrEv.payload.chunk).toContain("mock diagnostic stderr line");
    await settledStderr;

    // Unexpected crash -> pi.process_exit with unexpected: true, exitCode: 42
    const crashExitPromise = client2.waitForEvent("pi.process_exit");
    await client2.request("pi.command", {
      sessionId,
      command: { type: "prompt", message: "trigger-crash" },
    });
    const crashEv = await crashExitPromise;
    expect(crashEv.payload.unexpected).toBe(true);
    expect(crashEv.payload.exitCode).toBe(42);
    expect(crashEv.payload.stderrTail).toContain("fatal mock crash");

    const liveAfterCrash = await client2.request("sessions.list_live", {});
    expect(liveAfterCrash.sessions).toHaveLength(0);
  });
});
