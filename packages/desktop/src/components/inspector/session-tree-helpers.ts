import type {
  AgentMessage,
  SessionEntry,
  SessionNode,
  SessionTree,
} from "@pi-desktop/shared";

export type TreeEntryBadgeKind =
  | "user"
  | "assistant"
  | "bash"
  | "model"
  | "thinking"
  | "compaction"
  | "branch_summary"
  | "label"
  | "system";

export interface FlatTreeRow {
  readonly id: string;
  readonly parentId: string | null;
  readonly depth: number;
  readonly lane: number;
  readonly parentLane: number | null;
  readonly maxLane: number;
  readonly isOnActiveBranch: boolean;
  readonly isActiveLeaf: boolean;
  readonly isForkPoint: boolean;
  readonly kind: TreeEntryBadgeKind;
  readonly roleLabel: string;
  readonly preview: string;
  readonly fullText: string;
  readonly label?: string;
  readonly timestamp: string;
  readonly turnIndex?: number;
  readonly canFork: boolean;
}

function extractMessageText(message: AgentMessage): string {
  switch (message.role) {
    case "user":
    case "custom":
      if (typeof message.content === "string") return message.content;
      return message.content
        .map((block) => (block.type === "text" ? block.text : "[image]"))
        .join(" ");
    case "assistant":
      return message.content
        .map((block) => {
          if (block.type === "text") return block.text;
          if (block.type === "toolCall") return `[tool: ${block.name}]`;
          return "";
        })
        .filter(Boolean)
        .join(" ");
    case "toolResult":
      return `${message.toolName}: ${message.isError ? "error" : "ok"}`;
    case "bashExecution":
      return `$ ${message.command}`;
    case "compactionSummary":
    case "branchSummary":
      return message.summary;
    case "system":
      return typeof message.content === "string"
        ? message.content
        : message.content.map((b) => b.text).join(" ");
  }
}

function describeSessionEntry(entry: SessionEntry): {
  kind: TreeEntryBadgeKind;
  roleLabel: string;
  fullText: string;
  canFork: boolean;
} {
  switch (entry.type) {
    case "message": {
      const msg = entry.message;
      const fullText = extractMessageText(msg).trim();
      if (msg.role === "user") {
        return { kind: "user", roleLabel: "User", fullText: fullText || "(empty prompt)", canFork: true };
      }
      if (msg.role === "assistant") {
        return {
          kind: "assistant",
          roleLabel: msg.model ? `Assistant · ${msg.model}` : "Assistant",
          fullText: fullText || "(assistant response)",
          canFork: true,
        };
      }
      if (msg.role === "bashExecution") {
        return { kind: "bash", roleLabel: "Bash", fullText: fullText || "$ (command)", canFork: true };
      }
      if (msg.role === "toolResult") {
        return { kind: "system", roleLabel: `Tool · ${msg.toolName}`, fullText, canFork: false };
      }
      return { kind: "system", roleLabel: msg.role, fullText: fullText || msg.role, canFork: false };
    }
    case "model_change":
      return {
        kind: "model",
        roleLabel: "Model",
        fullText: `${entry.provider} / ${entry.modelId}`,
        canFork: false,
      };
    case "thinking_level_change":
      return {
        kind: "thinking",
        roleLabel: "Thinking",
        fullText: `Thinking level -> ${entry.thinkingLevel}`,
        canFork: false,
      };
    case "compaction":
      return {
        kind: "compaction",
        roleLabel: "Compaction",
        fullText: entry.summary || `Compacted ${entry.tokensBefore.toLocaleString()} tokens`,
        canFork: true,
      };
    case "branch_summary":
      return {
        kind: "branch_summary",
        roleLabel: "Branch summary",
        fullText: entry.summary || "Branch summary checkpoint",
        canFork: true,
      };
    case "custom_message": {
      const text =
        typeof entry.content === "string"
          ? entry.content
          : entry.content.map((b) => (b.type === "text" ? b.text : "[image]")).join(" ");
      return {
        kind: "system",
        roleLabel: entry.customType,
        fullText: text.trim() || entry.customType,
        canFork: true,
      };
    }
    case "label":
      return {
        kind: "label",
        roleLabel: "Label",
        fullText: entry.label ?? "(label cleared)",
        canFork: false,
      };
    case "session_info":
      return {
        kind: "system",
        roleLabel: "Session info",
        fullText: entry.name ? `Renamed to "${entry.name}"` : "Session metadata updated",
        canFork: false,
      };
    case "usage":
      return {
        kind: "system",
        roleLabel: "Usage",
        fullText: `${entry.model} (${entry.usage.totalTokens.toLocaleString()} tok)`,
        canFork: false,
      };
    case "context_edit":
      return {
        kind: "system",
        roleLabel: "Context edit",
        fullText: entry.replacement ? `Edited entry ${entry.targetId}` : `Omitted entry ${entry.targetId}`,
        canFork: false,
      };
    case "custom":
      return {
        kind: "system",
        roleLabel: entry.customType,
        fullText: `Custom state (${entry.customType})`,
        canFork: false,
      };
  }
}

function truncatePreview(text: string, maxLen = 78): string {
  const collapsed = text.replace(/\s+/g, " ").trim();
  if (collapsed.length <= maxLen) return collapsed;
  return `${collapsed.slice(0, maxLen - 1)}…`;
}

/**
 * Flattens a Pi v3 `SessionTree` into ordered visual rows with deterministic
 * swimlane columns so active branches stay on lane 0 and forks branch cleanly
 * to the right for SVG rail rendering.
 */
export function flattenSessionTree(tree: SessionTree): FlatTreeRow[] {
  const rows: Omit<FlatTreeRow, "maxLane">[] = [];
  let nextBranchLane = 1;

  const visit = (node: SessionNode, lane: number, parentLane: number | null) => {
    const meta = describeSessionEntry(node.entry);
    rows.push({
      id: node.id,
      parentId: node.parentId,
      depth: node.depth,
      lane,
      parentLane,
      isOnActiveBranch: node.isOnActiveBranch,
      isActiveLeaf: tree.activeLeafId === node.id,
      isForkPoint: node.isForkPoint,
      kind: meta.kind,
      roleLabel: meta.roleLabel,
      preview: truncatePreview(meta.fullText),
      fullText: meta.fullText,
      ...(node.label !== undefined ? { label: node.label } : {}),
      timestamp: node.entry.timestamp,
      ...(node.turnIndex !== undefined ? { turnIndex: node.turnIndex } : {}),
      canFork: meta.canFork,
    });

    if (node.children.length === 0) return;

    const sortedChildren = [...node.children].sort((a, b) => {
      if (a.isOnActiveBranch !== b.isOnActiveBranch) {
        return a.isOnActiveBranch ? -1 : 1;
      }
      return a.entry.timestamp.localeCompare(b.entry.timestamp);
    });

    sortedChildren.forEach((child, idx) => {
      const childLane = idx === 0 ? lane : nextBranchLane++;
      visit(child, childLane, lane);
    });
  };

  tree.roots.forEach((root, idx) => {
    const rootLane = idx === 0 ? 0 : nextBranchLane++;
    visit(root, rootLane, null);
  });

  const maxLane = rows.reduce((max, row) => Math.max(max, row.lane), 0);
  return rows.map((row) => ({ ...row, maxLane }));
}
