import { describe, expect, it } from "vitest";
import {
  didTurnTouchFiles,
  groupAssistantBlocks,
  shouldCollapseAsActivityGroup,
  summarizeToolActivity,
} from "../activity-trace.js";
import type { StageAssistantBlock, StageToolCall } from "../types.js";

function makeTool(
  overrides: Partial<StageToolCall> & { id: string; name: string },
): StageToolCall {
  return {
    arguments: {},
    status: "done",
    startedAt: 1000,
    endedAt: 1200,
    ...overrides,
  };
}

describe("ActivityTraceGroup grouping and summarization", () => {
  it("collapses consecutive tool calls while preserving interleaved thinking and prose order", () => {
    const blocks: StageAssistantBlock[] = [
      { type: "thinking", id: "th-1", thinking: "Inspecting codebase" },
      {
        type: "toolCall",
        toolCall: makeTool({ id: "t1", name: "read", arguments: { path: "src/App.tsx" } }),
      },
      {
        type: "toolCall",
        toolCall: makeTool({ id: "t2", name: "grep", arguments: { pattern: "TurnStatusBar" } }),
      },
      {
        type: "toolCall",
        toolCall: makeTool({ id: "t3", name: "read", arguments: { path: "src/main.tsx" } }),
      },
      { type: "text", id: "txt-1", text: "Found the files, applying edits next." },
      {
        type: "toolCall",
        toolCall: makeTool({ id: "t4", name: "edit", arguments: { path: "src/App.tsx" } }),
      },
      {
        type: "toolCall",
        toolCall: makeTool({ id: "t5", name: "bash", arguments: { command: "npm test" } }),
      },
      { type: "text", id: "txt-2", text: "All tests pass." },
    ];

    const segments = groupAssistantBlocks(blocks);
    expect(segments.map((s) => s.kind)).toEqual([
      "thinking",
      "tools",
      "text",
      "tools",
      "text",
    ]);

    const firstTools = segments[1];
    const secondTools = segments[3];
    expect(firstTools?.kind === "tools" ? firstTools.tools.map((t) => t.id) : []).toEqual([
      "t1",
      "t2",
      "t3",
    ]);
    expect(secondTools?.kind === "tools" ? secondTools.tools.map((t) => t.id) : []).toEqual([
      "t4",
      "t5",
    ]);
  });

  it("keeps single standalone bash/edit/write ungrouped while collapsing multi-tool and read/search calls", () => {
    const singleEdit = [makeTool({ id: "e1", name: "edit", arguments: { path: "a.ts" } })];
    const singleWrite = [makeTool({ id: "w1", name: "pi_write", arguments: { path: "b.ts" } })];
    const singleBash = [makeTool({ id: "b1", name: "bash", arguments: { command: "ls" } })];
    const singleRead = [makeTool({ id: "r1", name: "read", arguments: { path: "a.ts" } })];
    const twoTools = [singleRead[0]!, singleEdit[0]!];

    expect(shouldCollapseAsActivityGroup([])).toBe(false);
    expect(shouldCollapseAsActivityGroup(singleEdit)).toBe(false);
    expect(shouldCollapseAsActivityGroup(singleWrite)).toBe(false);
    expect(shouldCollapseAsActivityGroup(singleBash)).toBe(false);
    expect(shouldCollapseAsActivityGroup(singleRead)).toBe(true);
    expect(shouldCollapseAsActivityGroup(twoTools)).toBe(true);
  });

  it("formats active shimmer summary labels and completedRatio while running", () => {
    const tools: StageToolCall[] = [
      makeTool({ id: "t1", name: "read", status: "done", arguments: { path: "src/a.ts" } }),
      makeTool({ id: "t2", name: "read", status: "running", arguments: { path: "src/b.ts" } }),
      makeTool({ id: "t3", name: "read", status: "running", arguments: { path: "src/c.ts" } }),
      makeTool({
        id: "t4",
        name: "edit",
        status: "running",
        arguments: { path: "packages/desktop/src/App.tsx" },
      }),
    ];

    const summary = summarizeToolActivity(tools);
    expect(summary.hasRunning).toBe(true);
    expect(summary.hasError).toBe(false);
    expect(summary.completedCount).toBe(1);
    expect(summary.totalCount).toBe(4);
    expect(summary.completedRatio).toBe(0.25);
    expect(summary.label).toBe("Reading 2 files · Editing App.tsx");
    expect(summary.settledDurationMs).toBeUndefined();
  });

  it("formats settled summary labels, total wall duration, and error state accurately", () => {
    const tools: StageToolCall[] = [
      makeTool({
        id: "t1",
        name: "read",
        startedAt: 1000,
        endedAt: 1150,
        arguments: { path: "src/a.ts" },
      }),
      makeTool({
        id: "t2",
        name: "read",
        startedAt: 1100,
        endedAt: 1300,
        arguments: { path: "src/b.ts" },
      }),
      makeTool({
        id: "t3",
        name: "read",
        startedAt: 1200,
        endedAt: 1400,
        arguments: { path: "src/c.ts" },
      }),
      makeTool({
        id: "t4",
        name: "edit",
        startedAt: 1400,
        endedAt: 1900,
        arguments: { path: "src/a.ts" },
      }),
      makeTool({
        id: "t5",
        name: "write",
        startedAt: 1900,
        endedAt: 2100,
        arguments: { path: "src/new.ts" },
      }),
      makeTool({
        id: "t6",
        name: "bash",
        status: "error",
        isError: true,
        startedAt: 2100,
        endedAt: 2400,
        arguments: { command: "npm test" },
      }),
    ];

    const summary = summarizeToolActivity(tools);
    expect(summary.hasRunning).toBe(false);
    expect(summary.hasError).toBe(true);
    expect(summary.completedRatio).toBe(1);
    expect(summary.settledDurationMs).toBe(1400);
    expect(summary.label).toBe("Read 3 files · Edited 2 files · Ran 1 command");
  });

  it("detects whether an assistant turn touched files including nested tool calls", () => {
    const readOnlyBlocks: StageAssistantBlock[] = [
      { type: "toolCall", toolCall: makeTool({ id: "r1", name: "read" }) },
      { type: "toolCall", toolCall: makeTool({ id: "b1", name: "bash" }) },
    ];
    expect(didTurnTouchFiles(readOnlyBlocks)).toBe(false);

    const editedBlocks: StageAssistantBlock[] = [
      { type: "toolCall", toolCall: makeTool({ id: "e1", name: "edit" }) },
    ];
    expect(didTurnTouchFiles(editedBlocks)).toBe(true);

    const nestedEditBlocks: StageAssistantBlock[] = [
      {
        type: "toolCall",
        toolCall: makeTool({
          id: "p1",
          name: "custom_agent",
          nestedCalls: [makeTool({ id: "c1", name: "pi_write" })],
        }),
      },
    ];
    expect(didTurnTouchFiles(nestedEditBlocks)).toBe(true);
  });
});
