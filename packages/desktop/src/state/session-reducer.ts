import {
  THINKING_LEVELS,
  isRpcExtensionUIDialogRequest,
  type AgentMessage,
  type AssistantMessage,
  type BashExecutionMessage,
  type ImageContent,
  type JsonAssistantMessageEvent,
  type JsonObject,
  type LiveSessionDescriptor,
  type PiRpcEvent,
  type SessionEntry,
  type TextContent,
  type ThinkingContent,
  type ToolCall,
  type ToolResultMessage,
  type UserContentBlock,
  type UserMessage,
} from "@pi-desktop/shared";
import type {
  ActiveSessionViewState,
  AssistantContentSegment,
  AssistantTurnItem,
  BashTurnItem,
  SessionReducerAction,
  SessionRuntimePhase,
  StreamTurnItem,
  ThinkingSegment,
  ToolCallItem,
} from "./types.js";

let fallbackSeq = 1;

function nextId(prefix: string): string {
  fallbackSeq += 1;
  return `${prefix}-${fallbackSeq}`;
}

function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function extractUserContent(content: string | UserContentBlock[]): {
  text: string;
  images: ImageContent[];
} {
  if (typeof content === "string") {
    return { text: content, images: [] };
  }
  const textParts: string[] = [];
  const images: ImageContent[] = [];
  for (const block of content) {
    if (block.type === "text") {
      textParts.push(block.text);
    } else if (block.type === "image") {
      images.push(block);
    }
  }
  return { text: textParts.join("\n"), images };
}

function extractResultContent(result: unknown): UserContentBlock[] | undefined {
  if (!isJsonObject(result)) return undefined;
  const content = result.content;
  if (!Array.isArray(content)) return undefined;
  return content as unknown as UserContentBlock[];
}

function syncDerivedAssistantFields(turn: AssistantTurnItem): AssistantTurnItem {
  const sortedBlocks = [...turn.blocks].sort((a, b) => a.contentIndex - b.contentIndex);
  const thinkingSegments: ThinkingSegment[] = [];
  const textParts: string[] = [];

  for (const block of sortedBlocks) {
    if (block.kind === "thinking") {
      thinkingSegments.push(block.segment);
    } else if (block.kind === "text") {
      textParts.push(block.segment.text);
    }
  }

  return {
    ...turn,
    blocks: sortedBlocks,
    thinkingSegments,
    text: textParts.join(""),
  };
}

function buildAssistantTurnFromMessage(
  message: AssistantMessage,
  existing?: AssistantTurnItem,
): AssistantTurnItem {
  const existingById = new Map<string, ToolCallItem>();
  if (existing) {
    for (const tc of existing.toolCalls) {
      existingById.set(tc.id, tc);
    }
  }

  const blocks: AssistantContentSegment[] = [];
  const toolCalls: ToolCallItem[] = [];
  const seenToolIds = new Set<string>();

  message.content.forEach((block, contentIndex) => {
    if (block.type === "thinking") {
      const prevBlock = existing?.blocks.find(
        (b) => b.kind === "thinking" && b.contentIndex === contentIndex,
      );
      const prevSeg = prevBlock && prevBlock.kind === "thinking" ? prevBlock.segment : undefined;
      blocks.push({
        kind: "thinking",
        contentIndex,
        segment: {
          contentIndex,
          text: (block as ThinkingContent).thinking,
          isStreaming: false,
          redacted: (block as ThinkingContent).redacted,
          startedAt: prevSeg?.startedAt,
          endedAt: prevSeg?.endedAt,
          durationMs: prevSeg?.durationMs,
        },
      });
    } else if (block.type === "text") {
      blocks.push({
        kind: "text",
        contentIndex,
        segment: {
          contentIndex,
          text: (block as TextContent).text,
          isStreaming: false,
        },
      });
    } else if (block.type === "toolCall") {
      const tc = block as ToolCall;
      const prev = existingById.get(tc.id);
      const merged: ToolCallItem = prev
        ? {
            ...prev,
            contentIndex,
            name: tc.name,
            arguments: tc.arguments,
            argumentsError: tc.argumentsError,
            status: prev.status === "streaming_args" ? "pending" : prev.status,
          }
        : {
            id: tc.id,
            contentIndex,
            name: tc.name,
            arguments: tc.arguments,
            rawArgumentsJson: JSON.stringify(tc.arguments),
            argumentsError: tc.argumentsError,
            status: "pending",
            children: [],
            isError: false,
          };
      seenToolIds.add(tc.id);
      toolCalls.push(merged);
      blocks.push({ kind: "toolCall", contentIndex, toolCallId: tc.id });
    }
  });

  // Keep any extra tool calls that may have arrived via tool_execution_start
  if (existing) {
    for (const prev of existing.toolCalls) {
      if (!seenToolIds.has(prev.id)) {
        toolCalls.push(prev);
      }
    }
  }

  return syncDerivedAssistantFields({
    kind: "assistant",
    id: existing?.id ?? nextId("asst"),
    blocks,
    thinkingSegments: [],
    text: "",
    toolCalls,
    isStreaming: false,
    model: message.responseModel ?? message.model ?? existing?.model,
    provider: message.provider ?? existing?.provider,
    thinkingLevel: message.thinkingLevel ?? existing?.thinkingLevel,
    usage: message.usage ?? existing?.usage,
    stopReason: message.stopReason,
    errorMessage: message.errorMessage,
    timestamp: message.timestamp || existing?.timestamp || Date.now(),
    durationMs: message.durationMs ?? existing?.durationMs,
  });
}

function updateToolCallRecursive(
  toolCalls: ToolCallItem[],
  targetId: string,
  updater: (tc: ToolCallItem) => ToolCallItem,
): { updated: ToolCallItem[]; found: boolean } {
  let found = false;
  const updated = toolCalls.map((tc) => {
    if (tc.id === targetId) {
      found = true;
      return updater(tc);
    }
    if (tc.children.length > 0) {
      const childResult = updateToolCallRecursive(tc.children, targetId, updater);
      if (childResult.found) {
        found = true;
        return { ...tc, children: childResult.updated };
      }
    }
    return tc;
  });
  return { updated, found };
}

function attachNestedToolCall(
  toolCalls: ToolCallItem[],
  parentToolCallId: string,
  childItem: ToolCallItem,
): { updated: ToolCallItem[]; found: boolean } {
  return updateToolCallRecursive(toolCalls, parentToolCallId, (parent) => {
    const existingIdx = parent.children.findIndex((c) => c.id === childItem.id);
    if (existingIdx >= 0) {
      const nextChildren = [...parent.children];
      nextChildren[existingIdx] = {
        ...nextChildren[existingIdx]!,
        ...childItem,
        children: nextChildren[existingIdx]!.children,
      };
      return { ...parent, children: nextChildren };
    }
    return { ...parent, children: [...parent.children, childItem] };
  });
}

function attachToolResultToItems(
  items: StreamTurnItem[],
  resultMsg: ToolResultMessage,
): StreamTurnItem[] {
  const next = [...items];
  for (let i = next.length - 1; i >= 0; i -= 1) {
    const item = next[i];
    if (!item || item.kind !== "assistant") continue;
    const res = updateToolCallRecursive(item.toolCalls, resultMsg.toolCallId, (tc) => ({
      ...tc,
      status: resultMsg.isError ? "error" : "done",
      isError: resultMsg.isError,
      resultContent: resultMsg.content,
      result: {
        content: resultMsg.content,
        details: resultMsg.details,
        usage: resultMsg.usage,
        isError: resultMsg.isError,
      },
      nestedCalls: resultMsg.nestedCalls ?? tc.nestedCalls,
      durationMs: resultMsg.durationMs ?? tc.durationMs,
      endedAt: resultMsg.timestamp ?? tc.endedAt,
    }));
    if (res.found) {
      next[i] = { ...item, toolCalls: res.updated };
      return next;
    }
  }
  return next;
}

export function hydrateAgentMessages(messages: AgentMessage[]): StreamTurnItem[] {
  let items: StreamTurnItem[] = [];

  for (const msg of messages) {
    switch (msg.role) {
      case "system":
        // System prompts are internal context, not shown in conversation stream
        break;
      case "user": {
        const { text, images } = extractUserContent((msg as UserMessage).content);
        items.push({
          kind: "user",
          id: nextId("user"),
          text,
          images,
          timestamp: msg.timestamp,
        });
        break;
      }
      case "assistant": {
        items.push(buildAssistantTurnFromMessage(msg as AssistantMessage));
        break;
      }
      case "toolResult": {
        items = attachToolResultToItems(items, msg as ToolResultMessage);
        break;
      }
      case "bashExecution": {
        const b = msg as BashExecutionMessage;
        items.push({
          kind: "bash",
          id: nextId("bash"),
          bash: {
            id: nextId("bash-exec"),
            command: b.command,
            output: b.output,
            exitCode: b.exitCode,
            cancelled: b.cancelled,
            truncated: b.truncated,
            fullOutputPath: b.fullOutputPath,
            excludeFromContext: b.excludeFromContext,
            status: b.cancelled
              ? "cancelled"
              : b.exitCode !== undefined && b.exitCode !== 0
                ? "error"
                : "done",
            timestamp: b.timestamp,
          },
        });
        break;
      }
      case "compactionSummary": {
        items.push({
          kind: "compaction",
          id: nextId("compact"),
          summary: msg.summary,
          tokensBefore: msg.tokensBefore,
          timestamp: msg.timestamp,
        });
        break;
      }
      case "branchSummary": {
        items.push({
          kind: "branch_summary",
          id: nextId("branch"),
          summary: msg.summary,
          fromId: msg.fromId,
          timestamp: msg.timestamp,
        });
        break;
      }
      case "custom": {
        if (msg.display !== false) {
          const extracted = extractUserContent(msg.content);
          items.push({
            kind: "custom",
            id: nextId("custom"),
            customType: msg.customType,
            content: extracted.text,
            display: msg.display,
            timestamp: msg.timestamp,
          });
        }
        break;
      }
    }
  }

  return items;
}

export function deriveSessionPhase(state: ActiveSessionViewState): SessionRuntimePhase {
  if (state.pendingDialogs.length > 0) return "awaiting_ui";
  if (state.compaction.active) return "compacting";
  if (state.retry !== null) return "retrying";
  if (state.activeToolCallIds.length > 0) return "tool_running";
  if (state.isAgentRunning || state.isStreaming) {
    if (state.activeAssistantId) {
      const active = state.items.find(
        (item): item is AssistantTurnItem =>
          item.kind === "assistant" && item.id === state.activeAssistantId,
      );
      if (active) {
        const lastBlock = active.blocks[active.blocks.length - 1];
        if (lastBlock?.kind === "thinking" && lastBlock.segment.isStreaming) {
          return "thinking";
        }
      }
    }
    return "streaming";
  }
  if (state.lastError) return "error";
  return "idle";
}

function finalizeState(state: ActiveSessionViewState, now: number): ActiveSessionViewState {
  const phase = deriveSessionPhase(state);
  if (phase === state.phase && state.lastUpdatedAt === now) {
    return state;
  }
  return {
    ...state,
    phase,
    lastUpdatedAt: now,
  };
}

export function createInitialSessionViewState(
  sessionId: string,
  cwd: string,
  descriptor: LiveSessionDescriptor | null = null,
  now = Date.now(),
): ActiveSessionViewState {
  const initial: ActiveSessionViewState = {
    sessionId,
    piSessionId: descriptor?.piSessionId,
    sessionPath: descriptor?.sessionPath,
    sessionName: descriptor?.sessionName,
    cwd,
    descriptor,
    hydrated: false,
    hydrating: false,
    model: descriptor?.model ?? null,
    thinkingLevel: descriptor?.thinkingLevel ?? "medium",
    availableModels: [],
    availableThinkingLevels: [...THINKING_LEVELS],
    commands: [],
    stats: null,
    steeringMode: "one-at-a-time",
    followUpMode: "one-at-a-time",
    autoCompactionEnabled: true,
    isAgentRunning: descriptor?.isStreaming ?? false,
    isStreaming: descriptor?.isStreaming ?? false,
    willRetry: false,
    aborted: false,
    phase: "idle",
    runStartedAt: descriptor?.isStreaming ? now : null,
    turnCount: 0,
    items: [],
    activeAssistantId: null,
    activeToolCallIds: [],
    queued: { steering: [], followUp: [] },
    compaction: { active: descriptor?.isCompacting ?? false },
    retry: null,
    pendingDialogs: [],
    statusPills: {},
    widgets: {},
    notifications: [],
    windowTitle: null,
    editorTextOverride: null,
    lastError: descriptor?.lastError ?? null,
    lastUpdatedAt: now,
  };

  return finalizeState(initial, now);
}

function ensureActiveAssistant(
  state: ActiveSessionViewState,
  now: number,
): { state: ActiveSessionViewState; index: number; turn: AssistantTurnItem } {
  if (state.activeAssistantId) {
    const idx = state.items.findIndex(
      (item) => item.kind === "assistant" && item.id === state.activeAssistantId,
    );
    if (idx >= 0) {
      return { state, index: idx, turn: state.items[idx] as AssistantTurnItem };
    }
  }

  const newTurn: AssistantTurnItem = {
    kind: "assistant",
    id: nextId("asst"),
    blocks: [],
    thinkingSegments: [],
    text: "",
    toolCalls: [],
    isStreaming: true,
    model: state.model?.id,
    provider: state.model?.provider,
    thinkingLevel: state.thinkingLevel,
    timestamp: now,
  };

  const nextItems = [...state.items, newTurn];
  return {
    state: {
      ...state,
      items: nextItems,
      activeAssistantId: newTurn.id,
      isStreaming: true,
      isAgentRunning: true,
    },
    index: nextItems.length - 1,
    turn: newTurn,
  };
}

function applyAssistantMessageEvent(
  turn: AssistantTurnItem,
  event: JsonAssistantMessageEvent,
  now: number,
): AssistantTurnItem {
  switch (event.type) {
    case "start":
      return { ...turn, isStreaming: true };

    case "thinking_start": {
      const blocks = turn.blocks.filter(
        (b) => !(b.kind === "thinking" && b.contentIndex === event.contentIndex),
      );
      blocks.push({
        kind: "thinking",
        contentIndex: event.contentIndex,
        segment: {
          contentIndex: event.contentIndex,
          text: "",
          isStreaming: true,
          startedAt: now,
        },
      });
      return syncDerivedAssistantFields({ ...turn, blocks });
    }

    case "thinking_delta": {
      const existingIdx = turn.blocks.findIndex(
        (b) => b.kind === "thinking" && b.contentIndex === event.contentIndex,
      );
      const blocks = [...turn.blocks];
      if (existingIdx >= 0) {
        const existing = blocks[existingIdx]!;
        if (existing.kind === "thinking") {
          blocks[existingIdx] = {
            ...existing,
            segment: {
              ...existing.segment,
              text: existing.segment.text + event.delta,
              isStreaming: true,
            },
          };
        }
      } else {
        blocks.push({
          kind: "thinking",
          contentIndex: event.contentIndex,
          segment: {
            contentIndex: event.contentIndex,
            text: event.delta,
            isStreaming: true,
            startedAt: now,
          },
        });
      }
      return syncDerivedAssistantFields({ ...turn, blocks });
    }

    case "thinking_end": {
      const existingIdx = turn.blocks.findIndex(
        (b) => b.kind === "thinking" && b.contentIndex === event.contentIndex,
      );
      const blocks = [...turn.blocks];
      if (existingIdx >= 0) {
        const existing = blocks[existingIdx]!;
        if (existing.kind === "thinking") {
          const durationMs =
            existing.segment.startedAt !== undefined
              ? Math.max(0, now - existing.segment.startedAt)
              : undefined;
          blocks[existingIdx] = {
            ...existing,
            segment: {
              ...existing.segment,
              text: event.content,
              isStreaming: false,
              endedAt: now,
              durationMs,
            },
          };
        }
      } else {
        blocks.push({
          kind: "thinking",
          contentIndex: event.contentIndex,
          segment: {
            contentIndex: event.contentIndex,
            text: event.content,
            isStreaming: false,
            endedAt: now,
          },
        });
      }
      return syncDerivedAssistantFields({ ...turn, blocks });
    }

    case "text_start": {
      const blocks = turn.blocks.filter(
        (b) => !(b.kind === "text" && b.contentIndex === event.contentIndex),
      );
      blocks.push({
        kind: "text",
        contentIndex: event.contentIndex,
        segment: {
          contentIndex: event.contentIndex,
          text: "",
          isStreaming: true,
        },
      });
      return syncDerivedAssistantFields({ ...turn, blocks });
    }

    case "text_delta": {
      const existingIdx = turn.blocks.findIndex(
        (b) => b.kind === "text" && b.contentIndex === event.contentIndex,
      );
      const blocks = [...turn.blocks];
      if (existingIdx >= 0) {
        const existing = blocks[existingIdx]!;
        if (existing.kind === "text") {
          blocks[existingIdx] = {
            ...existing,
            segment: {
              ...existing.segment,
              text: existing.segment.text + event.delta,
              isStreaming: true,
            },
          };
        }
      } else {
        blocks.push({
          kind: "text",
          contentIndex: event.contentIndex,
          segment: {
            contentIndex: event.contentIndex,
            text: event.delta,
            isStreaming: true,
          },
        });
      }
      return syncDerivedAssistantFields({ ...turn, blocks });
    }

    case "text_end": {
      const existingIdx = turn.blocks.findIndex(
        (b) => b.kind === "text" && b.contentIndex === event.contentIndex,
      );
      const blocks = [...turn.blocks];
      if (existingIdx >= 0) {
        const existing = blocks[existingIdx]!;
        if (existing.kind === "text") {
          blocks[existingIdx] = {
            ...existing,
            segment: {
              ...existing.segment,
              text: event.content,
              isStreaming: false,
            },
          };
        }
      } else {
        blocks.push({
          kind: "text",
          contentIndex: event.contentIndex,
          segment: {
            contentIndex: event.contentIndex,
            text: event.content,
            isStreaming: false,
          },
        });
      }
      return syncDerivedAssistantFields({ ...turn, blocks });
    }

    case "toolcall_start": {
      const existingIdx = turn.toolCalls.findIndex(
        (tc) => tc.id === event.id || tc.contentIndex === event.contentIndex,
      );
      const toolCalls = [...turn.toolCalls];
      if (existingIdx >= 0) {
        const prev = toolCalls[existingIdx]!;
        toolCalls[existingIdx] = {
          ...prev,
          id: event.id,
          contentIndex: event.contentIndex,
          name: event.toolName,
        };
      } else {
        toolCalls.push({
          id: event.id,
          contentIndex: event.contentIndex,
          name: event.toolName,
          arguments: {},
          rawArgumentsJson: "",
          status: "streaming_args",
          children: [],
          isError: false,
        });
      }
      const blocks = turn.blocks.filter(
        (b) => !(b.kind === "toolCall" && b.contentIndex === event.contentIndex),
      );
      blocks.push({
        kind: "toolCall",
        contentIndex: event.contentIndex,
        toolCallId: event.id,
      });
      return syncDerivedAssistantFields({ ...turn, blocks, toolCalls });
    }

    case "toolcall_delta": {
      const toolCalls = turn.toolCalls.map((tc) =>
        tc.contentIndex === event.contentIndex
          ? { ...tc, rawArgumentsJson: tc.rawArgumentsJson + event.delta }
          : tc,
      );
      return { ...turn, toolCalls };
    }

    case "toolcall_end": {
      const finalized = event.toolCall;
      let matched = false;
      const toolCalls = turn.toolCalls.map((tc) => {
        if (tc.contentIndex === event.contentIndex || tc.id === finalized.id) {
          matched = true;
          return {
            ...tc,
            id: finalized.id,
            contentIndex: event.contentIndex,
            name: finalized.name,
            arguments: finalized.arguments,
            argumentsError: finalized.argumentsError,
            rawArgumentsJson:
              tc.rawArgumentsJson || JSON.stringify(finalized.arguments),
            status: tc.status === "streaming_args" ? "pending" : tc.status,
          };
        }
        return tc;
      });

      const blocks = [...turn.blocks];
      if (!matched) {
        toolCalls.push({
          id: finalized.id,
          contentIndex: event.contentIndex,
          name: finalized.name,
          arguments: finalized.arguments,
          rawArgumentsJson: JSON.stringify(finalized.arguments),
          argumentsError: finalized.argumentsError,
          status: "pending",
          children: [],
          isError: false,
        });
      }
      const blockIdx = blocks.findIndex(
        (b) => b.kind === "toolCall" && b.contentIndex === event.contentIndex,
      );
      if (blockIdx >= 0) {
        blocks[blockIdx] = {
          kind: "toolCall",
          contentIndex: event.contentIndex,
          toolCallId: finalized.id,
        };
      } else {
        blocks.push({
          kind: "toolCall",
          contentIndex: event.contentIndex,
          toolCallId: finalized.id,
        });
      }

      return syncDerivedAssistantFields({ ...turn, blocks, toolCalls });
    }

    case "done":
      return buildAssistantTurnFromMessage(event.message, turn);

    case "error":
      return buildAssistantTurnFromMessage(event.error, turn);
  }
}

function reducePiEvent(
  state: ActiveSessionViewState,
  event: PiRpcEvent,
  now: number,
): ActiveSessionViewState {
  switch (event.type) {
    case "agent_start":
      return {
        ...state,
        isAgentRunning: true,
        isStreaming: true,
        aborted: false,
        willRetry: false,
        lastError: null,
        runStartedAt: state.runStartedAt ?? now,
      };

    case "turn_start":
      return {
        ...state,
        isAgentRunning: true,
        turnCount: state.turnCount + 1,
        runStartedAt: state.runStartedAt ?? now,
      };

    case "turn_end": {
      let items = state.items;
      for (const toolResult of event.toolResults) {
        items = attachToolResultToItems(items, toolResult);
      }
      return {
        ...state,
        items,
      };
    }

    case "agent_end":
      // Pi 1.7.0 contract: `agent_end` closes one inner agent loop iteration.
      // `agent_settled` is the authoritative end-of-run signal; when `willRetry` is true
      // (or queued steering/follow-ups remain), the session MUST remain active.
      return {
        ...state,
        willRetry: event.willRetry,
        isAgentRunning: true,
        isStreaming: event.willRetry ? true : state.isStreaming,
      };

    case "agent_settled":
      return {
        ...state,
        isAgentRunning: false,
        isStreaming: false,
        willRetry: false,
        aborted: event.aborted,
        runStartedAt: null,
        retry: null,
        activeAssistantId: null,
        activeToolCallIds: [],
      };

    case "message_start": {
      const msg = event.message;
      if (msg.role === "assistant") {
        const newTurn: AssistantTurnItem = {
          kind: "assistant",
          id: nextId("asst"),
          blocks: [],
          thinkingSegments: [],
          text: "",
          toolCalls: [],
          isStreaming: true,
          model: msg.responseModel ?? msg.model ?? state.model?.id,
          provider: msg.provider ?? state.model?.provider,
          thinkingLevel: msg.thinkingLevel ?? state.thinkingLevel,
          usage: msg.usage,
          timestamp: msg.timestamp || now,
        };
        return {
          ...state,
          isStreaming: true,
          isAgentRunning: true,
          items: [...state.items, newTurn],
          activeAssistantId: newTurn.id,
        };
      }

      if (msg.role === "user") {
        const { text, images } = extractUserContent(msg.content);
        return {
          ...state,
          items: [
            ...state.items,
            {
              kind: "user",
              id: nextId("user"),
              text,
              images,
              timestamp: msg.timestamp || now,
            },
          ],
        };
      }

      if (msg.role === "toolResult") {
        return {
          ...state,
          items: attachToolResultToItems(state.items, msg),
        };
      }

      if (msg.role === "bashExecution") {
        // Deduplicate against optimistic BASH_STARTED / BASH_FINISHED items
        const nextItems = [...state.items];
        for (let i = nextItems.length - 1; i >= 0; i -= 1) {
          const existing = nextItems[i];
          if (
            existing?.kind === "bash" &&
            existing.bash.command === msg.command &&
            (existing.bash.status === "running" ||
              Math.abs((msg.timestamp || now) - existing.bash.timestamp) < 5000)
          ) {
            nextItems[i] = {
              ...existing,
              bash: {
                ...existing.bash,
                output: msg.output,
                exitCode: msg.exitCode,
                cancelled: msg.cancelled,
                truncated: msg.truncated,
                fullOutputPath: msg.fullOutputPath,
                excludeFromContext: msg.excludeFromContext,
                status: msg.cancelled
                  ? "cancelled"
                  : msg.exitCode !== undefined && msg.exitCode !== 0
                    ? "error"
                    : "done",
              },
            };
            return { ...state, items: nextItems };
          }
        }

        const bashItem: BashTurnItem = {
          kind: "bash",
          id: nextId("bash"),
          bash: {
            id: nextId("bash-exec"),
            command: msg.command,
            output: msg.output,
            exitCode: msg.exitCode,
            cancelled: msg.cancelled,
            truncated: msg.truncated,
            fullOutputPath: msg.fullOutputPath,
            excludeFromContext: msg.excludeFromContext,
            status: msg.cancelled
              ? "cancelled"
              : msg.exitCode !== undefined && msg.exitCode !== 0
                ? "error"
                : "done",
            timestamp: msg.timestamp || now,
          },
        };
        return { ...state, items: [...state.items, bashItem] };
      }

      if (msg.role === "compactionSummary") {
        return {
          ...state,
          items: [
            ...state.items,
            {
              kind: "compaction",
              id: nextId("compact"),
              summary: msg.summary,
              tokensBefore: msg.tokensBefore,
              timestamp: msg.timestamp || now,
            },
          ],
        };
      }

      if (msg.role === "branchSummary") {
        return {
          ...state,
          items: [
            ...state.items,
            {
              kind: "branch_summary",
              id: nextId("branch"),
              summary: msg.summary,
              fromId: msg.fromId,
              timestamp: msg.timestamp || now,
            },
          ],
        };
      }

      if (msg.role === "custom" && msg.display !== false) {
        const extracted = extractUserContent(msg.content);
        return {
          ...state,
          items: [
            ...state.items,
            {
              kind: "custom",
              id: nextId("custom"),
              customType: msg.customType,
              content: extracted.text,
              display: msg.display,
              timestamp: msg.timestamp || now,
            },
          ],
        };
      }

      return state;
    }

    case "message_update": {
      const ensured = ensureActiveAssistant(state, now);
      let updatedTurn = applyAssistantMessageEvent(
        ensured.turn,
        event.assistantMessageEvent,
        now,
      );
      if (event.usage) {
        updatedTurn = { ...updatedTurn, usage: event.usage };
      }
      const nextItems = [...ensured.state.items];
      nextItems[ensured.index] = updatedTurn;
      return {
        ...ensured.state,
        items: nextItems,
      };
    }

    case "message_end": {
      const msg = event.message;
      if (msg.role === "assistant") {
        const nextItems = [...state.items];
        const targetIdx = state.activeAssistantId
          ? nextItems.findIndex(
              (item) => item.kind === "assistant" && item.id === state.activeAssistantId,
            )
          : -1;

        if (targetIdx >= 0) {
          const existing = nextItems[targetIdx] as AssistantTurnItem;
          nextItems[targetIdx] = buildAssistantTurnFromMessage(msg, existing);
        } else {
          nextItems.push(buildAssistantTurnFromMessage(msg));
        }

        return {
          ...state,
          items: nextItems,
          activeAssistantId: null,
          lastError:
            msg.stopReason === "error" && msg.errorMessage ? msg.errorMessage : state.lastError,
        };
      }

      if (msg.role === "toolResult") {
        return {
          ...state,
          items: attachToolResultToItems(state.items, msg),
        };
      }

      if (msg.role === "bashExecution") {
        // Update last running bash item matching command, or append
        const nextItems = [...state.items];
        for (let i = nextItems.length - 1; i >= 0; i -= 1) {
          const item = nextItems[i];
          if (item?.kind === "bash" && item.bash.status === "running" && item.bash.command === msg.command) {
            nextItems[i] = {
              ...item,
              bash: {
                ...item.bash,
                output: msg.output,
                exitCode: msg.exitCode,
                cancelled: msg.cancelled,
                truncated: msg.truncated,
                fullOutputPath: msg.fullOutputPath,
                excludeFromContext: msg.excludeFromContext,
                status: msg.cancelled
                  ? "cancelled"
                  : msg.exitCode !== undefined && msg.exitCode !== 0
                    ? "error"
                    : "done",
              },
            };
            return { ...state, items: nextItems };
          }
        }
        return state;
      }

      return state;
    }

    case "tool_execution_start": {
      const argsObj = isJsonObject(event.args) ? event.args : {};
      const nextActiveToolIds = state.activeToolCallIds.includes(event.toolCallId)
        ? state.activeToolCallIds
        : [...state.activeToolCallIds, event.toolCallId];

      // Case 1: Nested sub-tool call via parentToolCallId
      if (event.parentToolCallId) {
        const childItem: ToolCallItem = {
          id: event.toolCallId,
          name: event.toolName,
          arguments: argsObj,
          rawArgumentsJson: JSON.stringify(argsObj),
          status: "running",
          parentToolCallId: event.parentToolCallId,
          children: [],
          isError: false,
          startedAt: now,
        };

        const nextItems = [...state.items];
        for (let i = nextItems.length - 1; i >= 0; i -= 1) {
          const item = nextItems[i];
          if (!item || item.kind !== "assistant") continue;
          const attached = attachNestedToolCall(
            item.toolCalls,
            event.parentToolCallId,
            childItem,
          );
          if (attached.found) {
            nextItems[i] = { ...item, toolCalls: attached.updated };
            return {
              ...state,
              items: nextItems,
              activeToolCallIds: nextActiveToolIds,
            };
          }
        }
      }

      // Case 2: Top-level tool call (find existing from toolcall_start/end, or create)
      const nextItems = [...state.items];
      for (let i = nextItems.length - 1; i >= 0; i -= 1) {
        const item = nextItems[i];
        if (!item || item.kind !== "assistant") continue;
        const res = updateToolCallRecursive(item.toolCalls, event.toolCallId, (tc) => ({
          ...tc,
          name: event.toolName || tc.name,
          arguments: Object.keys(argsObj).length > 0 ? argsObj : tc.arguments,
          status: "running",
          startedAt: tc.startedAt ?? now,
        }));
        if (res.found) {
          nextItems[i] = { ...item, toolCalls: res.updated };
          return {
            ...state,
            items: nextItems,
            activeToolCallIds: nextActiveToolIds,
          };
        }
      }

      // Fallback: attach to latest assistant turn (or create one)
      const ensured = ensureActiveAssistant(state, now);
      const fallbackTool: ToolCallItem = {
        id: event.toolCallId,
        name: event.toolName,
        arguments: argsObj,
        rawArgumentsJson: JSON.stringify(argsObj),
        status: "running",
        parentToolCallId: event.parentToolCallId,
        children: [],
        isError: false,
        startedAt: now,
      };
      const updatedItems = [...ensured.state.items];
      const targetTurn = updatedItems[ensured.index] as AssistantTurnItem;
      const nextContentIndex =
        targetTurn.blocks.reduce((max, b) => Math.max(max, b.contentIndex), -1) + 1;
      updatedItems[ensured.index] = syncDerivedAssistantFields({
        ...targetTurn,
        toolCalls: [...targetTurn.toolCalls, fallbackTool],
        blocks: [
          ...targetTurn.blocks,
          { kind: "toolCall", contentIndex: nextContentIndex, toolCallId: fallbackTool.id },
        ],
      });

      return {
        ...ensured.state,
        items: updatedItems,
        activeToolCallIds: nextActiveToolIds,
      };
    }

    case "tool_execution_update": {
      const nextItems = [...state.items];
      for (let i = nextItems.length - 1; i >= 0; i -= 1) {
        const item = nextItems[i];
        if (!item || item.kind !== "assistant") continue;
        const res = updateToolCallRecursive(item.toolCalls, event.toolCallId, (tc) => ({
          ...tc,
          status: "running",
          partialResult: event.partialResult,
        }));
        if (res.found) {
          nextItems[i] = { ...item, toolCalls: res.updated };
          return { ...state, items: nextItems };
        }
      }
      return state;
    }

    case "tool_execution_end": {
      const nextActiveToolIds = state.activeToolCallIds.filter((id) => id !== event.toolCallId);
      const nextItems = [...state.items];
      for (let i = nextItems.length - 1; i >= 0; i -= 1) {
        const item = nextItems[i];
        if (!item || item.kind !== "assistant") continue;
        const res = updateToolCallRecursive(item.toolCalls, event.toolCallId, (tc) => {
          const durationMs =
            event.durationMs ??
            (tc.startedAt !== undefined ? Math.max(0, now - tc.startedAt) : tc.durationMs);
          return {
            ...tc,
            status: event.isError ? "error" : "done",
            result: event.result,
            resultContent: extractResultContent(event.result) ?? tc.resultContent,
            isError: event.isError,
            endedAt: now,
            durationMs,
          };
        });
        if (res.found) {
          nextItems[i] = { ...item, toolCalls: res.updated };
          return {
            ...state,
            items: nextItems,
            activeToolCallIds: nextActiveToolIds,
          };
        }
      }

      return {
        ...state,
        activeToolCallIds: nextActiveToolIds,
      };
    }

    case "queue_update":
      return {
        ...state,
        queued: {
          steering: [...event.steering],
          followUp: [...event.followUp],
        },
      };

    case "session_info_changed":
      return {
        ...state,
        sessionName: event.name,
      };

    case "thinking_level_changed":
      return {
        ...state,
        thinkingLevel: event.level,
      };

    case "compaction_start":
      return {
        ...state,
        compaction: {
          active: true,
          reason: event.reason,
          startedAt: now,
        },
      };

    case "compaction_end":
      return {
        ...state,
        compaction: {
          active: false,
          reason: event.reason,
          lastResult: event.result,
          lastError: event.errorMessage,
        },
        lastError: event.errorMessage ?? state.lastError,
      };

    case "auto_retry_start":
      return {
        ...state,
        willRetry: true,
        isAgentRunning: true,
        retry: {
          kind: "assistant",
          attempt: event.attempt,
          maxAttempts: event.maxAttempts,
          delayMs: event.delayMs,
          errorMessage: event.errorMessage,
          startedAt: now,
        },
      };

    case "auto_retry_end":
      return {
        ...state,
        retry: null,
        lastError: !event.success && event.finalError ? event.finalError : state.lastError,
      };

    case "summarization_retry_scheduled":
      return {
        ...state,
        retry: {
          kind: "summarization",
          attempt: event.attempt,
          maxAttempts: event.maxAttempts,
          delayMs: event.delayMs,
          errorMessage: event.errorMessage,
          startedAt: now,
        },
      };

    case "summarization_retry_attempt_start":
      return {
        ...state,
        retry: {
          kind: "summarization",
          attempt: state.retry?.attempt ?? 1,
          maxAttempts: state.retry?.maxAttempts,
          delayMs: state.retry?.delayMs,
          errorMessage: state.retry?.errorMessage,
          source: event.source,
          reason: event.source === "compaction" ? event.reason : undefined,
          startedAt: state.retry?.startedAt ?? now,
        },
      };

    case "summarization_retry_finished":
      return {
        ...state,
        retry: state.retry?.kind === "summarization" ? null : state.retry,
      };

    case "bash_execution_update": {
      const nextItems = [...state.items];
      // Prefer exact id match, otherwise attach streaming delta to the active running bash turn
      // (the daemon assigns its own RPC correlation id that differs from the optimistic local id).
      let matchIdx = -1;
      for (let i = nextItems.length - 1; i >= 0; i -= 1) {
        const item = nextItems[i];
        if (item?.kind === "bash" && item.bash.status === "running") {
          if (event.id && item.bash.id === event.id) {
            matchIdx = i;
            break;
          }
          if (matchIdx === -1) {
            matchIdx = i;
          }
        }
      }

      if (matchIdx !== -1) {
        const item = nextItems[matchIdx] as BashTurnItem;
        nextItems[matchIdx] = {
          ...item,
          bash: {
            ...item.bash,
            output: item.bash.output + event.delta,
          },
        };
        return { ...state, items: nextItems };
      }

      // If no running bash turn exists yet, create one defensively
      const created: BashTurnItem = {
        kind: "bash",
        id: nextId("bash"),
        bash: {
          id: event.id ?? nextId("bash-exec"),
          command: "",
          output: event.delta,
          cancelled: false,
          truncated: false,
          status: "running",
          timestamp: now,
        },
      };
      return { ...state, items: [...nextItems, created] };
    }

    case "extension_error":
      return {
        ...state,
        notifications: [
          ...state.notifications,
          {
            id: nextId("toast"),
            message: `Extension error (${event.event}): ${event.error}`,
            notifyType: "error",
            timestamp: now,
          },
        ],
      };

    case "entry_appended": {
      const targetKind = resolveStreamKindForEntry(event.entry);
      if (!targetKind) return state;
      const nextItems = attachSingleEntryId(state.items, targetKind, event.entry.id);
      if (nextItems === state.items) return state;
      return { ...state, items: nextItems };
    }
  }
}

function resolveStreamKindForEntry(
  entry: SessionEntry,
): Exclude<StreamTurnItem["kind"], "system_notice"> | null {
  switch (entry.type) {
    case "message":
      switch (entry.message.role) {
        case "user":
          return "user";
        case "assistant":
          return "assistant";
        case "bashExecution":
          return "bash";
        case "compactionSummary":
          return "compaction";
        case "branchSummary":
          return "branch_summary";
        case "custom":
          return entry.message.display === false ? null : "custom";
        default:
          return null;
      }
    case "compaction":
      return "compaction";
    case "branch_summary":
      return "branch_summary";
    case "custom_message":
      return entry.display ? "custom" : null;
    default:
      return null;
  }
}

function attachSingleEntryId(
  items: StreamTurnItem[],
  kind: Exclude<StreamTurnItem["kind"], "system_notice">,
  entryId: string,
): StreamTurnItem[] {
  for (let i = items.length - 1; i >= 0; i -= 1) {
    const item = items[i];
    if (!item || item.kind !== kind) continue;
    if (item.entryId) {
      // Most recent matching item already carries an entryId; avoid overwriting earlier items
      return items;
    }
    const next = [...items];
    next[i] = { ...item, entryId };
    return next;
  }
  return items;
}

function attachHydratedEntryIds(
  items: StreamTurnItem[],
  entries: readonly SessionEntry[],
): StreamTurnItem[] {
  if (items.length === 0 || entries.length === 0) return items;

  const queues: Record<Exclude<StreamTurnItem["kind"], "system_notice">, string[]> = {
    user: [],
    assistant: [],
    bash: [],
    compaction: [],
    branch_summary: [],
    custom: [],
  };

  for (const entry of entries) {
    const kind = resolveStreamKindForEntry(entry);
    if (kind) {
      queues[kind].push(entry.id);
    }
  }

  let changed = false;
  const cursors: Record<Exclude<StreamTurnItem["kind"], "system_notice">, number> = {
    user: 0,
    assistant: 0,
    bash: 0,
    compaction: 0,
    branch_summary: 0,
    custom: 0,
  };

  const next = items.map((item) => {
    if (item.kind === "system_notice") return item;
    const queue = queues[item.kind];
    const idx = cursors[item.kind];
    if (idx < queue.length) {
      cursors[item.kind] = idx + 1;
      const entryId = queue[idx]!;
      if (item.entryId !== entryId) {
        changed = true;
        return { ...item, entryId };
      }
    }
    return item;
  });

  return changed ? next : items;
}

export function sessionReducer(
  state: ActiveSessionViewState,
  action: SessionReducerAction,
): ActiveSessionViewState {
  const now = "now" in action && action.now !== undefined ? action.now : Date.now();

  switch (action.type) {
    case "SET_HYDRATING":
      return { ...state, hydrating: action.hydrating };

    case "UPDATE_DESCRIPTOR": {
      const d = action.descriptor;
      return finalizeState(
        {
          ...state,
          descriptor: d,
          piSessionId: d.piSessionId ?? state.piSessionId,
          sessionPath: d.sessionPath ?? state.sessionPath,
          sessionName: d.sessionName ?? state.sessionName,
          model: d.model ?? state.model,
          thinkingLevel: d.thinkingLevel ?? state.thinkingLevel,
          lastError: d.lastError ?? state.lastError,
        },
        now,
      );
    }

    case "HYDRATE_STATE": {
      const s = action.state;
      return finalizeState(
        {
          ...state,
          piSessionId: s.sessionId || state.piSessionId,
          sessionPath: s.sessionFile ?? state.sessionPath,
          sessionName: s.sessionName ?? state.sessionName,
          model: s.model ?? state.model,
          thinkingLevel: s.thinkingLevel ?? state.thinkingLevel,
          steeringMode: s.steeringMode,
          followUpMode: s.followUpMode,
          autoCompactionEnabled: s.autoCompactionEnabled,
          isStreaming: s.isStreaming,
          isAgentRunning: s.isStreaming || state.isAgentRunning,
          compaction: {
            ...state.compaction,
            active: s.isCompacting,
          },
          hydrated: true,
          hydrating: false,
        },
        now,
      );
    }

    case "HYDRATE_MESSAGES": {
      const hydratedItems = hydrateAgentMessages(action.messages);
      return finalizeState(
        {
          ...state,
          items: hydratedItems,
          hydrated: true,
          hydrating: false,
        },
        now,
      );
    }

    case "HYDRATE_ENTRIES": {
      const enrichedItems = attachHydratedEntryIds(state.items, action.entries);
      if (enrichedItems === state.items) return state;
      return finalizeState(
        {
          ...state,
          items: enrichedItems,
        },
        now,
      );
    }

    case "HYDRATE_MODELS":
      return { ...state, availableModels: action.models, lastUpdatedAt: now };

    case "HYDRATE_THINKING_LEVELS":
      return {
        ...state,
        availableThinkingLevels:
          action.levels.length > 0 ? action.levels : [...THINKING_LEVELS],
        lastUpdatedAt: now,
      };

    case "HYDRATE_COMMANDS":
      return { ...state, commands: action.commands, lastUpdatedAt: now };

    case "HYDRATE_STATS":
      return { ...state, stats: action.stats, lastUpdatedAt: now };

    case "PI_EVENT":
      return finalizeState(reducePiEvent(state, action.event, now), now);

    case "PROMPT_RESULT": {
      if (action.disposition === "handled") {
        // Extension command or input handler consumed prompt — NO agent run starts!
        return finalizeState(state, now);
      }
      if (action.disposition === "started") {
        return finalizeState(
          {
            ...state,
            isAgentRunning: true,
            isStreaming: true,
            aborted: false,
            lastError: null,
            runStartedAt: state.runStartedAt ?? now,
          },
          now,
        );
      }
      // disposition === "queued"
      if (action.streamingBehavior === "steer") {
        const alreadyTail =
          state.queued.steering[state.queued.steering.length - 1] === action.message;
        return finalizeState(
          {
            ...state,
            queued: {
              ...state.queued,
              steering: alreadyTail
                ? state.queued.steering
                : [...state.queued.steering, action.message],
            },
          },
          now,
        );
      }
      const alreadyTail =
        state.queued.followUp[state.queued.followUp.length - 1] === action.message;
      return finalizeState(
        {
          ...state,
          queued: {
            ...state.queued,
            followUp: alreadyTail
              ? state.queued.followUp
              : [...state.queued.followUp, action.message],
          },
        },
        now,
      );
    }

    case "STEER_RESULT": {
      if (action.disposition !== "queued") {
        return finalizeState(state, now);
      }
      const alreadyTail =
        state.queued.steering[state.queued.steering.length - 1] === action.message;
      return finalizeState(
        {
          ...state,
          queued: {
            ...state.queued,
            steering: alreadyTail
              ? state.queued.steering
              : [...state.queued.steering, action.message],
          },
        },
        now,
      );
    }

    case "FOLLOW_UP_RESULT": {
      if (action.disposition !== "queued") {
        return finalizeState(state, now);
      }
      const alreadyTail =
        state.queued.followUp[state.queued.followUp.length - 1] === action.message;
      return finalizeState(
        {
          ...state,
          queued: {
            ...state.queued,
            followUp: alreadyTail
              ? state.queued.followUp
              : [...state.queued.followUp, action.message],
          },
        },
        now,
      );
    }

    case "CLEAR_QUEUE_RESULT":
      return finalizeState(
        {
          ...state,
          queued: { steering: [], followUp: [] },
        },
        now,
      );

    case "BASH_STARTED": {
      const bashItem: BashTurnItem = {
        kind: "bash",
        id: nextId("bash"),
        bash: {
          id: action.id,
          command: action.command,
          output: "",
          cancelled: false,
          truncated: false,
          excludeFromContext: action.excludeFromContext,
          status: "running",
          timestamp: now,
        },
      };
      return finalizeState(
        {
          ...state,
          items: [...state.items, bashItem],
        },
        now,
      );
    }

    case "BASH_FINISHED": {
      const nextItems = [...state.items];
      let matched = false;
      for (let i = nextItems.length - 1; i >= 0; i -= 1) {
        const item = nextItems[i];
        if (item?.kind === "bash" && item.bash.id === action.id) {
          matched = true;
          nextItems[i] = {
            ...item,
            bash: {
              ...item.bash,
              command: action.command || item.bash.command,
              output: action.output,
              exitCode: action.exitCode,
              cancelled: action.cancelled,
              truncated: action.truncated,
              fullOutputPath: action.fullOutputPath,
              status: action.cancelled
                ? "cancelled"
                : action.exitCode !== undefined && action.exitCode !== 0
                  ? "error"
                  : "done",
            },
          };
          break;
        }
      }
      if (!matched) {
        nextItems.push({
          kind: "bash",
          id: nextId("bash"),
          bash: {
            id: action.id,
            command: action.command,
            output: action.output,
            exitCode: action.exitCode,
            cancelled: action.cancelled,
            truncated: action.truncated,
            fullOutputPath: action.fullOutputPath,
            status: action.cancelled
              ? "cancelled"
              : action.exitCode !== undefined && action.exitCode !== 0
                ? "error"
                : "done",
            timestamp: now,
          },
        });
      }
      return finalizeState({ ...state, items: nextItems }, now);
    }

    case "EXTENSION_UI_REQUEST": {
      const req = action.request;
      if (isRpcExtensionUIDialogRequest(req)) {
        if (state.pendingDialogs.some((d) => d.request.id === req.id)) {
          return state;
        }
        const timeoutMs = "timeout" in req && typeof req.timeout === "number" ? req.timeout : undefined;
        return finalizeState(
          {
            ...state,
            pendingDialogs: [
              ...state.pendingDialogs,
              {
                request: req,
                receivedAt: now,
                expiresAt: timeoutMs ? now + timeoutMs : undefined,
              },
            ],
          },
          now,
        );
      }

      // Fire-and-forget Extension UI notifications
      switch (req.method) {
        case "notify":
          return finalizeState(
            {
              ...state,
              notifications: [
                ...state.notifications,
                {
                  id: req.id || nextId("toast"),
                  message: req.message,
                  notifyType: req.notifyType ?? "info",
                  timestamp: now,
                },
              ],
            },
            now,
          );

        case "setStatus": {
          const nextPills = { ...state.statusPills };
          if (!req.statusText) {
            delete nextPills[req.statusKey];
          } else {
            nextPills[req.statusKey] = { key: req.statusKey, text: req.statusText };
          }
          return finalizeState({ ...state, statusPills: nextPills }, now);
        }

        case "setWidget": {
          const nextWidgets = { ...state.widgets };
          if (!req.widgetLines || req.widgetLines.length === 0) {
            delete nextWidgets[req.widgetKey];
          } else {
            nextWidgets[req.widgetKey] = {
              key: req.widgetKey,
              lines: [...req.widgetLines],
              placement: req.widgetPlacement ?? "aboveEditor",
            };
          }
          return finalizeState({ ...state, widgets: nextWidgets }, now);
        }

        case "setTitle":
          return finalizeState({ ...state, windowTitle: req.title }, now);

        case "set_editor_text":
          return finalizeState(
            {
              ...state,
              editorTextOverride: {
                text: req.text,
                seq: (state.editorTextOverride?.seq ?? 0) + 1,
              },
            },
            now,
          );
      }
    }

    case "EXTENSION_UI_RESPONDED":
      return finalizeState(
        {
          ...state,
          pendingDialogs: state.pendingDialogs.filter((d) => d.request.id !== action.id),
        },
        now,
      );

    case "DISMISS_NOTIFICATION":
      return {
        ...state,
        notifications: state.notifications.filter((n) => n.id !== action.id),
      };

    case "SET_MODEL_OPTIMISTIC":
      return { ...state, model: action.model, lastUpdatedAt: now };

    case "SET_THINKING_LEVEL_OPTIMISTIC":
      return { ...state, thinkingLevel: action.level, lastUpdatedAt: now };

    case "SET_ERROR":
      return finalizeState({ ...state, lastError: action.message }, now);

    case "PROCESS_EXIT": {
      const notice = action.unexpected
        ? {
            kind: "system_notice" as const,
            id: nextId("notice"),
            level: "error" as const,
            title: `Pi process exited unexpectedly (code=${String(action.exitCode)}, signal=${String(action.signal)})`,
            detail: action.stderrTail,
            timestamp: now,
          }
        : null;
      return finalizeState(
        {
          ...state,
          isAgentRunning: false,
          isStreaming: false,
          willRetry: false,
          activeAssistantId: null,
          activeToolCallIds: [],
          retry: null,
          compaction: { ...state.compaction, active: false },
          pendingDialogs: [],
          lastError: action.unexpected
            ? `Pi process exited (code ${String(action.exitCode)})`
            : state.lastError,
          items: notice ? [...state.items, notice] : state.items,
        },
        now,
      );
    }
  }
}
