import {
  classifyEntryKind,
  entryModel,
  entryPreview,
  entryThinkingLevel,
  entryTotals,
  normalizeTreeLabel
} from './session-tree-entry'
import type {
  PiRpcTreeAnswer,
  PiRpcTreeEntry,
  PiRpcTreeNode,
  PiRpcTreeStats,
  SessionTreeComparison,
  SessionTreeGraph,
  SessionTreeRow
} from './session-tree-types'

type TraversalFrame = {
  node: PiRpcTreeNode
  parentId: string | null
  depth: number
  siblingIndex: number
  branchRootId: string
}

export function buildSessionTreeGraph(answer: PiRpcTreeAnswer): SessionTreeGraph {
  const rows: SessionTreeRow[] = []
  const byId = new Map<string, SessionTreeRow>()
  const childrenById = new Map<string, string[]>()
  const rootIds: string[] = []
  const stack: TraversalFrame[] = []
  for (let index = answer.tree.length - 1; index >= 0; index -= 1) {
    const node = answer.tree[index]
    stack.push({
      node,
      parentId: null,
      depth: 0,
      siblingIndex: index,
      branchRootId: node.entry.id
    })
  }
  while (stack.length > 0) {
    const frame = stack.pop()!
    const id = frame.node.entry.id
    if (typeof id !== 'string' || id.length === 0 || byId.has(id)) {
      continue
    }
    const entry: PiRpcTreeEntry = { ...frame.node.entry, parentId: frame.parentId }
    const childCount = frame.node.children.length
    const label = normalizeTreeLabel(frame.node.label)
    const totals = entryTotals(entry)
    const row: SessionTreeRow = {
      id,
      parentId: frame.parentId,
      depth: frame.depth,
      kind: classifyEntryKind(entry),
      entry,
      label,
      labelTimestamp:
        typeof frame.node.labelTimestamp === 'string' ? frame.node.labelTimestamp : null,
      preview: entryPreview(entry),
      timestamp: typeof entry.timestamp === 'string' ? entry.timestamp : null,
      model: entryModel(entry),
      thinkingLevel: entryThinkingLevel(entry),
      tokens: totals.tokens,
      costUsd: totals.costUsd,
      isActive: false,
      isLeaf: false,
      isBranchPoint: childCount > 1,
      childCount,
      hasChildren: childCount > 0,
      siblingIndex: frame.siblingIndex,
      branchRootId: frame.parentId === null ? id : frame.branchRootId
    }
    rows.push(row)
    byId.set(id, row)
    if (frame.parentId === null) {
      rootIds.push(id)
    } else {
      const siblings = childrenById.get(frame.parentId)
      if (siblings) {
        siblings.push(id)
      } else {
        childrenById.set(frame.parentId, [id])
      }
    }
    if (childCount > 0) {
      const branchRootId = row.isBranchPoint ? id : row.branchRootId
      for (let index = childCount - 1; index >= 0; index -= 1) {
        const child = frame.node.children[index]
        stack.push({
          node: child,
          parentId: id,
          depth: frame.depth + 1,
          siblingIndex: index,
          branchRootId: childCount > 1 ? child.entry.id : branchRootId
        })
      }
    }
  }

  let activePath: string[] = []
  const activePathIds = new Set<string>()
  let currentId = answer.leafId
  while (currentId !== null && !activePathIds.has(currentId)) {
    const row = byId.get(currentId)
    if (!row) {
      break
    }
    activePathIds.add(row.id)
    activePath.push(row.id)
    currentId = row.parentId
  }
  activePath = activePath.toReversed()
  for (const id of activePathIds) {
    const row = byId.get(id)
    if (row) {
      row.isActive = true
    }
  }
  if (answer.leafId !== null && byId.has(answer.leafId)) {
    byId.get(answer.leafId)!.isLeaf = true
  }

  const stats: PiRpcTreeStats = {
    entryCount: rows.length,
    activeEntryCount: activePath.length,
    rootCount: rootIds.length,
    branchCount: rows.filter((row) => row.childCount === 0).length,
    branchingNodeCount: rows.filter((row) => row.isBranchPoint).length
  }
  const labelIds = rows.filter((row) => row.label !== null).map((row) => row.id)

  return {
    rows,
    byId,
    childrenById,
    rootIds,
    activePathIds,
    activePath,
    leafId: answer.leafId !== null && byId.has(answer.leafId) ? answer.leafId : null,
    labelIds,
    stats,
    compare: (aId, bId) => compareTreeRows(byId, aId, bId)
  }
}

function ancestorPath(byId: ReadonlyMap<string, SessionTreeRow>, id: string): string[] {
  const path: string[] = []
  const seen = new Set<string>()
  let current: string | null = id
  while (current !== null && !seen.has(current)) {
    const row = byId.get(current)
    if (!row) {
      break
    }
    seen.add(row.id)
    path.push(row.id)
    current = row.parentId
  }
  return path.toReversed()
}

function compareTreeRows(
  byId: ReadonlyMap<string, SessionTreeRow>,
  aId: string,
  bId: string
): SessionTreeComparison {
  const pathA = ancestorPath(byId, aId)
  const pathB = ancestorPath(byId, bId)
  let common = 0
  while (common < pathA.length && common < pathB.length && pathA[common] === pathB[common]) {
    common += 1
  }
  const distanceFromA = pathA.length - common
  const distanceFromB = pathB.length - common
  return {
    commonAncestorId: common > 0 ? pathA[common - 1] : null,
    distanceFromA,
    distanceFromB,
    samePath: distanceFromA === 0 || distanceFromB === 0
  }
}

export const EMPTY_TREE_GRAPH: SessionTreeGraph = buildSessionTreeGraph({ tree: [], leafId: null })
