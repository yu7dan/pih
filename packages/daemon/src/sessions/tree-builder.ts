import {
  isSessionEntry,
  isSessionHeader,
  splitJsonlBuffer,
  type SessionBranch,
  type SessionEntry,
  type SessionHeader,
  type SessionLabelMeta,
  type SessionNode,
  type SessionTree,
  type SessionTreeNode,
} from "@pi-desktop/shared";

export interface ParsedSessionJsonl {
  header: SessionHeader | null;
  entries: SessionEntry[];
  skippedLines: number;
}

/**
 * Parse a Pi v3 JSONL session file using strict LF-only splitting.
 * Tolerates truncated/corrupt trailing lines and malformed records safely without throwing.
 */
export function parseSessionJsonl(content: string): ParsedSessionJsonl {
  const { lines, remainder } = splitJsonlBuffer(content);
  const allCandidates = remainder.trim().length > 0 ? [...lines, remainder] : lines;

  let header: SessionHeader | null = null;
  const entries: SessionEntry[] = [];
  let skippedLines = 0;

  for (const line of allCandidates) {
    if (line.trim().length === 0) continue;

    let parsed: unknown;
    try {
      parsed = JSON.parse(line);
    } catch {
      skippedLines += 1;
      continue;
    }

    if (!header && isSessionHeader(parsed)) {
      header = parsed;
      continue;
    }

    if (isSessionEntry(parsed)) {
      entries.push(parsed);
      continue;
    }

    skippedLines += 1;
  }

  return { header, entries, skippedLines };
}

export interface BuildSessionTreeInput {
  sessionPath: string;
  header: SessionHeader;
  entries: SessionEntry[];
  activeLeafId?: string | null;
}

/**
 * Construct an enriched `SessionTree` (roots, rawRoots, branches, forkPoints, labels, activeBranchIds)
 * from parsed Pi v3 JSONL entries. Supports multiple roots, orphaned entries, and cycle protection.
 */
export function buildSessionTree(input: BuildSessionTreeInput): SessionTree {
  const { sessionPath, header, entries } = input;

  // 1. Resolve labels in append order (undefined/empty clears an earlier label).
  const labels: Record<string, SessionLabelMeta> = {};
  for (const entry of entries) {
    if (entry.type === "label") {
      if (entry.label !== undefined && entry.label.length > 0) {
        labels[entry.targetId] = {
          label: entry.label,
          timestamp: entry.timestamp,
        };
      } else {
        delete labels[entry.targetId];
      }
    }
  }

  // 2. Index entries by ID (preserving file order; later duplicate IDs overwrite safely).
  const entryMap = new Map<string, SessionEntry>();
  const orderedIds: string[] = [];
  for (const entry of entries) {
    if (!entryMap.has(entry.id)) {
      orderedIds.push(entry.id);
    }
    entryMap.set(entry.id, entry);
  }

  // 3. Link parents -> children, treating missing/self/cyclic parents as roots.
  const childrenMap = new Map<string, string[]>();
  const effectiveParent = new Map<string, string | null>();
  const rootIds: string[] = [];

  for (const id of orderedIds) {
    childrenMap.set(id, []);
  }

  const createsCycle = (childId: string, candidateParentId: string): boolean => {
    let cur: string | null | undefined = candidateParentId;
    const seen = new Set<string>([childId]);
    while (cur) {
      if (seen.has(cur)) return true;
      seen.add(cur);
      cur = effectiveParent.get(cur) ?? null;
    }
    return false;
  };

  for (const id of orderedIds) {
    const entry = entryMap.get(id)!;
    const parentId = entry.parentId;
    if (parentId !== null && entryMap.has(parentId) && !createsCycle(id, parentId)) {
      effectiveParent.set(id, parentId);
      childrenMap.get(parentId)!.push(id);
    } else {
      effectiveParent.set(id, null);
      rootIds.push(id);
    }
  }

  // 4. Determine activeLeafId and root-to-active-leaf path.
  let activeLeafId: string | null = null;
  if (input.activeLeafId && entryMap.has(input.activeLeafId)) {
    activeLeafId = input.activeLeafId;
  } else if (orderedIds.length > 0) {
    activeLeafId = orderedIds[orderedIds.length - 1] ?? null;
  }

  const activeBranchIds: string[] = [];
  if (activeLeafId) {
    const visited = new Set<string>();
    let cur: string | null = activeLeafId;
    while (cur && !visited.has(cur)) {
      visited.add(cur);
      activeBranchIds.push(cur);
      cur = effectiveParent.get(cur) ?? null;
    }
    activeBranchIds.reverse();
  }
  const activeSet = new Set(activeBranchIds);

  // 5. Build enriched `SessionNode` tree, raw `SessionTreeNode` tree, branches, and forkPoints.
  const branches: SessionBranch[] = [];
  const forkPoints: string[] = [];

  interface BranchAccumulator {
    id: string;
    rootEntryId: string;
    leafEntryId: string;
    parentBranchId: string | null;
    forkPointEntryId: string | null;
    entryCount: number;
    containsActiveLeaf: boolean;
    lastTimestamp: string;
  }

  const branchAccumulators = new Map<string, BranchAccumulator>();

  const buildNode = (
    id: string,
    depth: number,
    branchId: string,
    parentBranchId: string | null,
    forkPointEntryId: string | null,
    currentTurnIndex: number,
  ): { enriched: SessionNode; raw: SessionTreeNode } => {
    const entry = entryMap.get(id)!;
    const childIds = childrenMap.get(id) ?? [];
    const labelMeta = labels[id];
    const isForkPoint = childIds.length > 1;
    if (isForkPoint) {
      forkPoints.push(id);
    }

    let acc = branchAccumulators.get(branchId);
    if (!acc) {
      acc = {
        id: branchId,
        rootEntryId: id,
        leafEntryId: id,
        parentBranchId,
        forkPointEntryId,
        entryCount: 0,
        containsActiveLeaf: false,
        lastTimestamp: entry.timestamp,
      };
      branchAccumulators.set(branchId, acc);
    }
    acc.entryCount += 1;
    acc.leafEntryId = id;
    acc.lastTimestamp = entry.timestamp;
    if (id === activeLeafId) {
      acc.containsActiveLeaf = true;
    }

    // Track 0-based conversation turn index for message entries along this path.
    let nextTurnIndex = currentTurnIndex;
    let nodeTurnIndex: number | undefined;
    if (entry.type === "message") {
      if (entry.message.role === "user") {
        nextTurnIndex = currentTurnIndex + 1;
        nodeTurnIndex = nextTurnIndex;
      } else if (currentTurnIndex >= 0) {
        nodeTurnIndex = currentTurnIndex;
      }
    }

    const enrichedChildren: SessionNode[] = [];
    const rawChildren: SessionTreeNode[] = [];

    for (let i = 0; i < childIds.length; i++) {
      const childId = childIds[i]!;
      // First child continues the current trunk branch; subsequent children start forked branches.
      const childBranchId = i === 0 ? branchId : `branch-${childId}`;
      const childParentBranchId = i === 0 ? parentBranchId : branchId;
      const childForkPointId = i === 0 ? forkPointEntryId : id;

      const built = buildNode(
        childId,
        depth + 1,
        childBranchId,
        childParentBranchId,
        childForkPointId,
        nextTurnIndex,
      );
      enrichedChildren.push(built.enriched);
      rawChildren.push(built.raw);
    }

    const enriched: SessionNode = {
      id,
      parentId: effectiveParent.get(id) ?? null,
      entry,
      children: enrichedChildren,
      depth,
      branchId,
      isOnActiveBranch: activeSet.has(id),
      isForkPoint,
    };
    if (labelMeta) {
      enriched.label = labelMeta.label;
      enriched.labelTimestamp = labelMeta.timestamp;
    }
    if (nodeTurnIndex !== undefined) {
      enriched.turnIndex = nodeTurnIndex;
    }

    const raw: SessionTreeNode = {
      entry,
      children: rawChildren,
    };
    if (labelMeta) {
      raw.label = labelMeta.label;
      raw.labelTimestamp = labelMeta.timestamp;
    }

    return { enriched, raw };
  };

  const roots: SessionNode[] = [];
  const rawRoots: SessionTreeNode[] = [];

  for (const rootId of rootIds) {
    const branchId = `branch-${rootId}`;
    const built = buildNode(rootId, 0, branchId, null, null, -1);
    roots.push(built.enriched);
    rawRoots.push(built.raw);
  }

  for (const acc of branchAccumulators.values()) {
    const branchLabel = labels[acc.leafEntryId]?.label ?? labels[acc.rootEntryId]?.label;
    const branch: SessionBranch = {
      id: acc.id,
      rootEntryId: acc.rootEntryId,
      leafEntryId: acc.leafEntryId,
      parentBranchId: acc.parentBranchId,
      forkPointEntryId: acc.forkPointEntryId,
      entryCount: acc.entryCount,
      isActive: acc.containsActiveLeaf,
      lastTimestamp: acc.lastTimestamp,
    };
    if (branchLabel !== undefined) {
      branch.label = branchLabel;
    }
    branches.push(branch);
  }

  return {
    sessionId: header.id,
    sessionPath,
    header,
    roots,
    rawRoots,
    activeLeafId,
    activeBranchIds,
    branches,
    forkPoints,
    labels,
    entryCount: orderedIds.length,
  };
}
