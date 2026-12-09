import type {
  ProjectSummary,
  SessionSummary,
  ThinkingLevel,
  Usage,
  UserContentBlock,
} from "@pi-desktop/shared";
import type {
  CommandPaletteItem,
  ExtensionToastItem,
} from "../components/overlays/index.js";
import type {
  StageAssistantBlock,
  StageImageAttachment,
  StageLiveStatus,
  StageMessageItem,
  StagePhase,
  StageToolCall,
  StageToolCallStatus,
} from "../components/stage/index.js";
import { formatRelativeTime, getPathBasename } from "../lib/format.js";
import type {
  ActiveSessionViewState,
  DesktopToast,
  PiDesktopContextValue,
  SessionRuntimePhase,
  ToolCallItem,
} from "./types.js";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUserContentBlock(value: unknown): value is UserContentBlock {
  if (!isRecord(value) || typeof value.type !== "string") return false;
  if (value.type === "text") return typeof value.text === "string";
  if (value.type === "image") {
    return typeof value.data === "string" && typeof value.mimeType === "string";
  }
  return false;
}

function extractBlocksPayload(blocks: readonly UserContentBlock[]): {
  text?: string;
  images?: StageImageAttachment[];
} {
  const textParts: string[] = [];
  const images: StageImageAttachment[] = [];

  for (const block of blocks) {
    if (block.type === "text") {
      if (block.text.length > 0) textParts.push(block.text);
    } else if (block.type === "image") {
      images.push({
        type: "image",
        data: block.data,
        mimeType: block.mimeType,
      });
    }
  }

  return {
    text: textParts.length > 0 ? textParts.join("\n") : undefined,
    images: images.length > 0 ? images : undefined,
  };
}

function extractRawOutput(raw: unknown): {
  text?: string;
  images?: StageImageAttachment[];
  details?: unknown;
} {
  if (raw === undefined || raw === null) {
    return {};
  }

  if (typeof raw === "string") {
    return raw.length > 0 ? { text: raw } : {};
  }

  if (Array.isArray(raw)) {
    const validBlocks = raw.filter(isUserContentBlock);
    if (validBlocks.length > 0) {
      return extractBlocksPayload(validBlocks);
    }
    try {
      return { text: JSON.stringify(raw, null, 2) };
    } catch {
      return { text: String(raw) };
    }
  }

  if (isRecord(raw)) {
    const details = "details" in raw ? raw.details : undefined;
    if (Array.isArray(raw.content)) {
      const validBlocks = raw.content.filter(isUserContentBlock);
      if (validBlocks.length > 0) {
        const extracted = extractBlocksPayload(validBlocks);
        return { ...extracted, details };
      }
    }
    if (typeof raw.output === "string") {
      return { text: raw.output, details };
    }
    if (typeof raw.text === "string") {
      return { text: raw.text, details };
    }
    try {
      return { text: JSON.stringify(raw, null, 2), details };
    } catch {
      return { text: String(raw), details };
    }
  }

  return { text: String(raw) };
}

function mapToolStatus(status: ToolCallItem["status"], isError: boolean): StageToolCallStatus {
  if (status === "error" || (status === "done" && isError)) {
    return "error";
  }
  if (status === "done") {
    return "done";
  }
  return "running";
}

/**
 * Recursively maps a Pi Desktop reducer `ToolCallItem` (including Pi 1.7.0 nested
 * `children` invoked via `ctx.executeTool()`) to `StageToolCall`.
 */
export function mapToolCallToStage(
  tool: ToolCallItem,
  fallbackTimestamp: number,
): StageToolCall {
  const partialExtracted = extractRawOutput(tool.partialResult);
  const resultExtracted = extractRawOutput(tool.result);

  let resultText = resultExtracted.text;
  let resultImages = resultExtracted.images;

  if (tool.resultContent && tool.resultContent.length > 0) {
    const fromContent = extractBlocksPayload(tool.resultContent);
    if (fromContent.text !== undefined) {
      resultText = fromContent.text;
    }
    if (fromContent.images && fromContent.images.length > 0) {
      resultImages = fromContent.images;
    }
  }

  const nestedCalls =
    tool.children.length > 0
      ? tool.children.map((child) =>
          mapToolCallToStage(child, tool.startedAt ?? fallbackTimestamp),
        )
      : undefined;

  return {
    id: tool.id,
    name: tool.name,
    arguments: tool.arguments,
    status: mapToolStatus(tool.status, tool.isError),
    startedAt: tool.startedAt ?? fallbackTimestamp,
    endedAt: tool.endedAt,
    durationMs: tool.durationMs,
    partialText: partialExtracted.text,
    resultText,
    resultImages,
    isError: tool.isError || tool.status === "error",
    details: resultExtracted.details ?? partialExtracted.details,
    argumentsError: tool.argumentsError,
    parentToolCallId: tool.parentToolCallId,
    nestedCalls,
  };
}

/**
 * Maps hydrated & streaming `ActiveSessionViewState.items` into ordered
 * `StageMessageItem[]` for `ConversationStage`.
 */
export function mapSessionToStageMessages(
  session: ActiveSessionViewState,
): StageMessageItem[] {
  const result: StageMessageItem[] = [];
  let turnNumber = 0;

  for (const item of session.items) {
    switch (item.kind) {
      case "user": {
        turnNumber += 1;
        result.push({
          kind: "user",
          id: item.id,
          timestamp: item.timestamp,
          text: item.text,
          images:
            item.images.length > 0
              ? item.images.map((img) => ({
                  type: "image",
                  data: img.data,
                  mimeType: img.mimeType,
                }))
              : undefined,
          deliveryMode: item.source,
          turnNumber,
          ...(item.entryId ? { entryId: item.entryId } : {}),
        });
        break;
      }

      case "assistant": {
        const toolMap = new Map<string, ToolCallItem>();
        for (const tc of item.toolCalls) {
          toolMap.set(tc.id, tc);
        }

        const blocks: StageAssistantBlock[] = [];
        const emittedToolIds = new Set<string>();

        for (const block of item.blocks) {
          if (block.kind === "thinking") {
            const seg = block.segment;
            blocks.push({
              type: "thinking",
              id: `${item.id}-think-${block.contentIndex}`,
              thinking: seg.text,
              redacted: seg.redacted,
              isStreaming: seg.isStreaming,
              startedAt: seg.startedAt,
              endedAt: seg.endedAt,
              durationMs: seg.durationMs,
            });
          } else if (block.kind === "text") {
            const seg = block.segment;
            if (seg.text.length > 0 || seg.isStreaming) {
              blocks.push({
                type: "text",
                id: `${item.id}-text-${block.contentIndex}`,
                text: seg.text,
                isStreaming: seg.isStreaming,
              });
            }
          } else if (block.kind === "toolCall") {
            const tc = toolMap.get(block.toolCallId);
            if (tc && !emittedToolIds.has(tc.id)) {
              emittedToolIds.add(tc.id);
              blocks.push({
                type: "toolCall",
                toolCall: mapToolCallToStage(tc, item.timestamp),
              });
            }
          }
        }

        // Defensively emit any top-level toolCalls not referenced in `blocks`
        for (const tc of item.toolCalls) {
          if (!emittedToolIds.has(tc.id)) {
            emittedToolIds.add(tc.id);
            blocks.push({
              type: "toolCall",
              toolCall: mapToolCallToStage(tc, item.timestamp),
            });
          }
        }

        result.push({
          kind: "assistant",
          id: item.id,
          timestamp: item.timestamp,
          blocks,
          model: item.model,
          provider: item.provider,
          thinkingLevel: item.thinkingLevel,
          isStreaming: item.isStreaming,
          startedAt: item.timestamp,
          elapsedMs: item.durationMs,
          stopReason: item.stopReason,
          errorMessage: item.errorMessage,
          usage: item.usage,
          turnNumber: turnNumber > 0 ? turnNumber : undefined,
          ...(item.entryId ? { entryId: item.entryId } : {}),
        });
        break;
      }

      case "bash": {
        turnNumber += 1;
        const b = item.bash;
        result.push({
          kind: "bash",
          id: item.id,
          timestamp: b.timestamp,
          command: b.command,
          output: b.output,
          exitCode: b.exitCode,
          cancelled: b.cancelled,
          truncated: b.truncated,
          isRunning: b.status === "running",
          startedAt: b.timestamp,
          fullOutputPath: b.fullOutputPath,
          excludeFromContext: b.excludeFromContext,
          turnNumber,
          ...(item.entryId ? { entryId: item.entryId } : {}),
        });
        break;
      }

      case "compaction": {
        result.push({
          kind: "compaction",
          id: item.id,
          timestamp: item.timestamp,
          summary: item.summary,
          tokensBefore: item.tokensBefore,
          ...(item.entryId ? { entryId: item.entryId } : {}),
        });
        break;
      }

      case "branch_summary": {
        result.push({
          kind: "branchSummary",
          id: item.id,
          timestamp: item.timestamp,
          summary: item.summary,
          fromId: item.fromId,
          ...(item.entryId ? { entryId: item.entryId } : {}),
        });
        break;
      }

      case "custom": {
        result.push({
          kind: "custom",
          id: item.id,
          timestamp: item.timestamp,
          customType: item.customType,
          text: item.content,
          display: item.display,
          ...(item.entryId ? { entryId: item.entryId } : {}),
        });
        break;
      }

      case "system_notice": {
        const text = item.detail
          ? `**${item.title}**\n\n${item.detail}`
          : `**${item.title}**`;
        result.push({
          kind: "custom",
          id: item.id,
          timestamp: item.timestamp,
          customType: `system:${item.level}`,
          text,
          display: true,
        });
        break;
      }
    }
  }

  return result;
}

function mapPhase(phase: SessionRuntimePhase): StagePhase {
  if (phase === "tool_running") return "tool";
  return phase;
}

function findToolCallRecursive(
  tools: readonly ToolCallItem[],
  targetId: string,
): ToolCallItem | null {
  for (const tc of tools) {
    if (tc.id === targetId) return tc;
    if (tc.children.length > 0) {
      const nested = findToolCallRecursive(tc.children, targetId);
      if (nested) return nested;
    }
  }
  return null;
}

function extractToolTargetSummary(tool: ToolCallItem): string | undefined {
  const args = tool.arguments;
  const candidateKeys = [
    "path",
    "file_path",
    "filePath",
    "command",
    "pattern",
    "query",
    "url",
  ];
  for (const key of candidateKeys) {
    const val = args[key];
    if (typeof val === "string" && val.trim().length > 0) {
      const compact = val.trim().replace(/\s+/g, " ");
      return compact.length > 48 ? `${compact.slice(0, 45)}…` : compact;
    }
  }
  return undefined;
}

function resolveSessionUsage(session: ActiveSessionViewState): Usage | undefined {
  if (session.stats && session.stats.tokens.total > 0) {
    return {
      input: session.stats.tokens.input,
      output: session.stats.tokens.output,
      cacheRead: session.stats.tokens.cacheRead,
      cacheWrite: session.stats.tokens.cacheWrite,
      totalTokens: session.stats.tokens.total,
      cost: {
        input: 0,
        output: 0,
        cacheRead: 0,
        cacheWrite: 0,
        total: session.stats.cost,
      },
    };
  }

  for (let i = session.items.length - 1; i >= 0; i--) {
    const item = session.items[i];
    if (item && item.kind === "assistant" && item.usage) {
      return item.usage;
    }
  }

  return undefined;
}

/**
 * Maps active session runtime telemetry, active tool call, retry status,
 * queued steers/follow-ups, extension status pills, and above-editor widgets
 * to `StageLiveStatus` for `ConversationStage` / `TurnStatusBar`.
 */
export function mapSessionToLiveStatus(
  session: ActiveSessionViewState,
): StageLiveStatus {
  let activeToolName: string | undefined;
  let activeToolTarget: string | undefined;

  if (session.activeToolCallIds.length > 0) {
    const latestToolId = session.activeToolCallIds[session.activeToolCallIds.length - 1]!;
    for (let i = session.items.length - 1; i >= 0; i--) {
      const item = session.items[i];
      if (item && item.kind === "assistant") {
        const found = findToolCallRecursive(item.toolCalls, latestToolId);
        if (found) {
          activeToolName = found.name;
          activeToolTarget = extractToolTargetSummary(found);
          break;
        }
      }
    }
  }

  const widgets = Object.values(session.widgets)
    .filter((w) => w.placement !== "belowEditor")
    .map((w) => ({
      key: w.key,
      lines: w.lines,
      placement: w.placement,
    }));

  const statusPills = Object.values(session.statusPills).map((p) => ({
    key: p.key,
    text: p.text,
  }));

  return {
    phase: mapPhase(session.phase),
    activeToolName,
    activeToolTarget,
    startedAt: session.runStartedAt ?? undefined,
    retryAttempt: session.retry?.attempt,
    retryMax: session.retry?.maxAttempts,
    retryDelayMs: session.retry?.delayMs,
    retryReason: session.retry?.errorMessage,
    queuedSteers: session.queued.steering,
    queuedFollowUps: session.queued.followUp,
    statusPills,
    widgets,
    usage: resolveSessionUsage(session),
    contextPercent: session.stats?.contextUsage?.percent ?? null,
    errorMessage: session.lastError ?? undefined,
  };
}

/**
 * Maps active session / global desktop toasts to `ExtensionToastItem[]`.
 */
export function mapNotificationsToToasts(
  notifications: readonly DesktopToast[],
): ExtensionToastItem[] {
  return notifications.map((n) => ({
    id: n.id,
    message: n.message,
    notifyType: n.notifyType,
    createdAt: n.timestamp,
    ...(n.durationMs !== undefined ? { durationMs: n.durationMs } : {}),
    ...(n.action ? { action: n.action } : {}),
  }));
}

/**
 * Resolves workspace display name, git branch, and active model label
 * for `ConversationStage` empty drafting desk and palette context.
 */
export function getStageWorkspaceMeta(
  session: ActiveSessionViewState,
  projects: readonly ProjectSummary[],
): {
  workspaceName: string;
  gitBranch?: string;
  activeModelName?: string;
} {
  const project = projects.find((p) => p.cwd === session.cwd) ?? null;
  const workspaceName = project?.name || getPathBasename(session.cwd);
  const gitBranch = project?.gitBranch;
  const activeModelName = session.model
    ? session.model.name || session.model.id
    : undefined;

  return {
    workspaceName,
    gitBranch,
    activeModelName,
  };
}

const DEFAULT_THINKING_LEVELS: readonly ThinkingLevel[] = [
  "off",
  "minimal",
  "low",
  "medium",
  "high",
  "xhigh",
  "max",
];

const THINKING_DESCRIPTIONS: Record<ThinkingLevel, string> = {
  off: "Direct response with no reasoning tokens",
  minimal: "Brief reasoning budget for fast edits",
  low: "Light reasoning for routine engineering tasks",
  medium: "Balanced reasoning depth and responsiveness",
  high: "Deep reasoning for complex debugging and design",
  xhigh: "Extended reasoning budget for hard architecture work",
  max: "Maximum reasoning budget available for the model",
};

function getSessionDisplayTitle(session: SessionSummary): string {
  if (session.name && session.name.trim()) return session.name.trim();
  if (session.firstUserMessage && session.firstUserMessage.trim()) {
    const compact = session.firstUserMessage.trim().replace(/\s+/g, " ");
    return compact.length > 72 ? `${compact.slice(0, 69)}…` : compact;
  }
  return `Session ${session.sessionId.slice(0, 8)}`;
}

/**
 * Builds the full `⌘K` Command Palette item catalog from live `usePiDesktop()` state:
 * live & indexed sessions, models, thinking levels, Pi slash commands, and desktop actions.
 */
export function buildCommandPaletteItems(
  ctx: PiDesktopContextValue,
): CommandPaletteItem[] {
  const items: CommandPaletteItem[] = [];
  const {
    activeSession,
    activeSessionId,
    liveSessions,
    sessions,
    projects,
    theme,
    sidebarOpen,
    selectLiveSession,
    resumeSession,
    startNewSession,
    openFolderAndStartSession,
    setModel,
    setThinkingLevel,
    sendPrompt,
    compactSession,
    abortRun,
    toggleTheme,
    toggleSidebar,
    deselectSession,
  } = ctx;

  // 1. Sessions (live sessions first, then recent indexed sessions deduplicated by path)
  const livePaths = new Set<string>();
  for (const live of liveSessions) {
    if (live.sessionPath) livePaths.add(live.sessionPath);
    const projectName = getPathBasename(live.cwd);
    const title = live.sessionName?.trim() || `${projectName} · ${live.sessionId.slice(0, 8)}`;
    const isActive = live.sessionId === activeSessionId;

    items.push({
      id: `session-live-${live.sessionId}`,
      group: "sessions",
      title,
      subtitle: `${projectName} · ${live.cwd}`,
      keywords: [live.cwd, projectName, live.sessionId, "live", "active"],
      badge: live.status === "streaming" ? "RUNNING" : "LIVE",
      badgeTone: live.status === "streaming" ? "accent" : "live",
      active: isActive,
      icon: "session",
      onSelect: () => {
        void selectLiveSession(live.sessionId);
      },
    });
  }

  const recentIndexed = [...sessions]
    .filter((s) => !livePaths.has(s.sessionPath))
    .sort((a, b) => Date.parse(b.modifiedAt) - Date.parse(a.modifiedAt))
    .slice(0, 20);

  for (const s of recentIndexed) {
    const projectName = getPathBasename(s.cwd);
    items.push({
      id: `session-disk-${s.sessionPath}`,
      group: "sessions",
      title: getSessionDisplayTitle(s),
      subtitle: `${projectName} · ${formatRelativeTime(s.modifiedAt)} · ${s.messageCount} msgs`,
      keywords: [s.cwd, projectName, s.sessionId, s.name ?? "", s.firstUserMessage ?? ""],
      icon: "session",
      onSelect: () => {
        void resumeSession(s.cwd, s.sessionPath);
      },
    });
  }

  // 2. Models (for active session)
  if (activeSession && activeSession.availableModels.length > 0) {
    for (const model of activeSession.availableModels) {
      const isCurrent =
        activeSession.model?.provider === model.provider &&
        activeSession.model?.id === model.id;
      items.push({
        id: `model-${model.provider}-${model.id}`,
        group: "model",
        title: model.name || model.id,
        subtitle: `${model.provider} · ${model.id}`,
        keywords: [model.provider, model.id, model.name, "model", "switch"],
        badge: model.reasoning ? "reasoning" : undefined,
        badgeTone: model.reasoning ? "thinking" : "neutral",
        active: isCurrent,
        icon: "model",
        onSelect: () => {
          void setModel(model.provider, model.id);
        },
      });
    }
  }

  // 3. Thinking Levels (for active session)
  if (activeSession) {
    const levels =
      activeSession.availableThinkingLevels.length > 0
        ? activeSession.availableThinkingLevels
        : DEFAULT_THINKING_LEVELS;

    for (const level of levels) {
      items.push({
        id: `thinking-${level}`,
        group: "thinking",
        title: `Thinking: ${level}`,
        subtitle: THINKING_DESCRIPTIONS[level],
        keywords: ["thinking", "reasoning", "effort", level],
        active: activeSession.thinkingLevel === level,
        badge: level === activeSession.thinkingLevel ? "ACTIVE" : undefined,
        badgeTone: "thinking",
        icon: "thinking",
        onSelect: () => {
          void setThinkingLevel(level);
        },
      });
    }
  }

  // 4. Pi Slash Commands (for active session)
  if (activeSession && activeSession.commands.length > 0) {
    for (const cmd of activeSession.commands) {
      items.push({
        id: `slash-${cmd.source}-${cmd.name}`,
        group: "commands",
        title: `/${cmd.name}`,
        subtitle: cmd.description || `${cmd.source} command`,
        keywords: [cmd.name, cmd.source, cmd.description ?? "", "slash", "command"],
        badge: cmd.source.toUpperCase(),
        badgeTone: cmd.source === "skill" ? "accent" : cmd.source === "extension" ? "thinking" : "neutral",
        icon: "command",
        onSelect: () => {
          void sendPrompt(`/${cmd.name}`);
        },
      });
    }
  }

  // 5. Desktop & Session Actions
  const defaultCwd = activeSession?.cwd ?? projects[0]?.cwd;
  items.push({
    id: "action-new-session",
    group: "actions",
    title: defaultCwd
      ? `New Session in ${getPathBasename(defaultCwd)}`
      : "New Session…",
    subtitle: defaultCwd ?? "Choose a folder to start a new Pi session",
    keywords: ["new", "session", "start", "create", defaultCwd ?? ""],
    shortcut: ["⌘", "N"],
    icon: "plus",
    onSelect: () => {
      if (defaultCwd) {
        void startNewSession(defaultCwd);
      } else {
        void openFolderAndStartSession();
      }
    },
  });

  items.push({
    id: "action-open-folder",
    group: "actions",
    title: "Open Folder & Start New Session…",
    subtitle: "Pick any directory on disk to spawn a Pi RPC session",
    keywords: ["open", "folder", "directory", "workspace", "project"],
    icon: "folder",
    onSelect: () => {
      void openFolderAndStartSession();
    },
  });

  if (activeSession) {
    if (activeSession.isAgentRunning || activeSession.isStreaming) {
      items.push({
        id: "action-abort",
        group: "actions",
        title: "Abort Active Run & Restore Queue",
        subtitle: "Stops streaming and restores any queued steers/follow-ups to composer",
        keywords: ["abort", "stop", "cancel", "interrupt"],
        shortcut: ["⌘", "."],
        badge: "ACTIVE",
        badgeTone: "steer",
        icon: "stop",
        onSelect: () => {
          void abortRun();
        },
      });
    }

    items.push({
      id: "action-compact",
      group: "actions",
      title: "Compact Active Session Context",
      subtitle: "Summarize earlier conversation turns to reclaim context window",
      keywords: ["compact", "summarize", "context", "tokens"],
      icon: "action",
      onSelect: () => {
        void compactSession();
      },
    });

    items.push({
      id: "action-welcome",
      group: "actions",
      title: "Return to Welcome Folio",
      subtitle: "View indexed projects, recent sessions, and daemon telemetry",
      keywords: ["welcome", "home", "folio", "overview"],
      icon: "action",
      onSelect: () => {
        deselectSession();
      },
    });
  }

  items.push({
    id: "action-toggle-theme",
    group: "actions",
    title: theme === "dark" ? "Switch to Atelier Paper (Light)" : "Switch to Obsidian Studio (Dark)",
    subtitle: `Current theme: ${theme === "dark" ? "Obsidian Studio Dark" : "Atelier Paper Light"}`,
    keywords: ["theme", "dark", "light", "appearance", "obsidian", "atelier"],
    shortcut: ["⌘", "⇧", "L"],
    icon: "theme",
    onSelect: toggleTheme,
  });

  items.push({
    id: "action-toggle-sidebar",
    group: "actions",
    title: sidebarOpen ? "Hide Folio Navigation Rail" : "Show Folio Navigation Rail",
    subtitle: "Toggle left workspace & session sidebar",
    keywords: ["sidebar", "rail", "folio", "toggle", "panel"],
    shortcut: ["⌘", "B"],
    icon: "sidebar",
    onSelect: toggleSidebar,
  });

  for (const project of projects.slice(0, 6)) {
    if (project.cwd === defaultCwd) continue;
    items.push({
      id: `action-new-project-${project.id}`,
      group: "actions",
      title: `New Session in ${project.name}`,
      subtitle: project.cwd,
      keywords: ["new", "session", project.name, project.cwd],
      icon: "plus",
      onSelect: () => {
        void startNewSession(project.cwd);
      },
    });
  }

  return items;
}
