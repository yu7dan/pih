import type { PiRpcTreeAnswer, PiRpcTreeEntry, PiRpcTreeNode } from './rpc-session-tree-schema'

export type PiRpcTreeStats = {
  entryCount: number
  activeEntryCount: number
  rootCount: number
  branchCount: number
  branchingNodeCount: number
}

export type PiRpcTreeSummary = {
  leafId: string | null
  activeBranch: PiRpcTreeEntry[]
  stats: PiRpcTreeStats
}

/** Project a get_tree answer onto its leaf path and branch/leaf counts. */
export function summarizePiRpcTreeAnswer(answer: PiRpcTreeAnswer): PiRpcTreeSummary {
  const byId = new Map<string, PiRpcTreeEntry>()
  let entryCount = 0
  let branchCount = 0
  let branchingNodeCount = 0
  const stack: PiRpcTreeNode[] = answer.tree.toReversed()
  while (stack.length > 0) {
    const node = stack.pop()!
    entryCount++
    byId.set(node.entry.id, node.entry)
    if (node.children.length === 0) {
      branchCount++
    } else if (node.children.length > 1) {
      branchingNodeCount++
    }
    for (let index = node.children.length - 1; index >= 0; index--) {
      stack.push(node.children[index]!)
    }
  }
  const activeBranch: PiRpcTreeEntry[] = []
  const seen = new Set<string>()
  let current = answer.leafId
  while (current !== null && !seen.has(current)) {
    const entry = byId.get(current)
    if (!entry) {
      break
    }
    seen.add(current)
    activeBranch.push(entry)
    current = entry.parentId
  }
  const path = activeBranch.toReversed()
  return {
    leafId: answer.leafId,
    activeBranch: path,
    stats: {
      entryCount,
      activeEntryCount: path.length,
      rootCount: answer.tree.length,
      branchCount,
      branchingNodeCount
    }
  }
}
