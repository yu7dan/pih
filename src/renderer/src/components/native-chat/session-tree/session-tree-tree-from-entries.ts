import type { PiRpcTreeAnswer, PiRpcTreeEntry, PiRpcTreeNode } from './session-tree-types'

/** Build a Pi tree from a flat `get_entries` list (renderer fallback when only entries are returned). */
export function treeFromEntries(
  entries: readonly PiRpcTreeEntry[],
  leafId: string | null
): PiRpcTreeAnswer {
  const nodes = new Map<string, PiRpcTreeNode>()
  const roots: PiRpcTreeNode[] = []
  const ordered: PiRpcTreeNode[] = []
  for (const entry of entries) {
    if (nodes.has(entry.id)) {
      continue
    }
    const node: PiRpcTreeNode = {
      entry: { ...entry, parentId: entry.parentId ?? null },
      children: []
    }
    nodes.set(entry.id, node)
    ordered.push(node)
  }
  for (const node of ordered) {
    const parentId = node.entry.parentId
    const parent = parentId === null || parentId === undefined ? undefined : nodes.get(parentId)
    if (parent && parent !== node && !createsCycle(node, parent, nodes)) {
      parent.children.push(node)
    } else {
      roots.push(node)
    }
  }
  return { tree: roots, leafId }
}

function createsCycle(
  child: PiRpcTreeNode,
  parent: PiRpcTreeNode,
  nodes: ReadonlyMap<string, PiRpcTreeNode>
): boolean {
  const seen = new Set<string>()
  let current: PiRpcTreeNode | undefined = parent
  while (current) {
    if (current === child) {
      return true
    }
    if (seen.has(current.entry.id)) {
      return false
    }
    seen.add(current.entry.id)
    const nextId = current.entry.parentId
    current = nextId === null || nextId === undefined ? undefined : nodes.get(nextId)
  }
  return false
}
