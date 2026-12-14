import { describe, expect, it } from 'vitest'
import { collapseWhitespace, entryPreview, normalizeTreeLabel } from './session-tree-entry'
import { buildSessionTreeGraph } from './session-tree-graph'
import { treeFromEntries } from './session-tree-tree-from-entries'
import type { PiRpcTreeAnswer, PiRpcTreeEntry, PiRpcTreeNode } from './session-tree-types'

function node(
  entry: PiRpcTreeEntry,
  children: PiRpcTreeNode[] = [],
  label?: string,
  labelTimestamp?: string
): PiRpcTreeNode {
  return {
    entry,
    children,
    ...(label === undefined ? {} : { label }),
    ...(labelTimestamp === undefined ? {} : { labelTimestamp })
  }
}

function message(
  id: string,
  parentId: string | null,
  role: 'user' | 'assistant' | 'toolResult' | 'system',
  content: unknown
): PiRpcTreeEntry {
  return {
    id,
    parentId,
    type: 'message',
    timestamp: '2026-01-01T00:00:00.000Z',
    message: { role, content }
  }
}

describe('session tree graph', () => {
  it('flattens pre-order with the active leaf path and branch counts', () => {
    const answer: PiRpcTreeAnswer = {
      tree: [
        node(message('a', null, 'user', 'Hello'), [
          node(
            message('b', 'a', 'assistant', 'Hi there'),
            [],
            ' checkpoint ',
            '2026-01-01T00:00:02.000Z'
          ),
          node(message('c', 'a', 'assistant', 'Other branch'), [
            node(message('d', 'c', 'user', 'Again'))
          ])
        ])
      ],
      leafId: 'b'
    }
    const graph = buildSessionTreeGraph(answer)
    expect(graph.rows.map((row) => [row.id, row.depth, row.parentId])).toEqual([
      ['a', 0, null],
      ['b', 1, 'a'],
      ['c', 1, 'a'],
      ['d', 2, 'c']
    ])
    expect(graph.activePath).toEqual(['a', 'b'])
    expect(graph.rows.filter((row) => row.isActive).map((row) => row.id)).toEqual(['a', 'b'])
    expect(graph.rows.find((row) => row.isLeaf)?.id).toBe('b')
    expect(graph.rows.map((row) => row.branchRootId)).toEqual(['a', 'b', 'c', 'c'])
    expect(graph.rows.map((row) => [row.id, row.childCount, row.isBranchPoint])).toEqual([
      ['a', 2, true],
      ['b', 0, false],
      ['c', 1, false],
      ['d', 0, false]
    ])
    expect(graph.labelIds).toEqual(['b'])
    expect(graph.byId.get('b')).toMatchObject({
      label: 'checkpoint',
      labelTimestamp: '2026-01-01T00:00:02.000Z'
    })
    expect(graph.stats).toEqual({
      entryCount: 4,
      activeEntryCount: 2,
      rootCount: 1,
      branchCount: 2,
      branchingNodeCount: 1
    })
  })

  it('classifies entry kinds and extracts concise previews', () => {
    const entries: PiRpcTreeEntry[] = [
      message('u', null, 'user', [{ type: 'text', text: '  choose  a  file ' }, { type: 'image' }]),
      message('assistant', 'u', 'assistant', [{ type: 'toolCall', name: 'read_file' }]),
      {
        id: 'tool',
        parentId: 'assistant',
        type: 'message',
        message: {
          role: 'toolResult',
          content: [{ type: 'text', text: 'ok' }],
          toolName: 'read_file'
        }
      },
      { id: 'm', parentId: 'tool', type: 'model_change', provider: 'anthropic', modelId: 'claude' },
      { id: 't', parentId: 'm', type: 'thinking_level_change', thinkingLevel: 'high' },
      {
        id: 'c',
        parentId: 't',
        type: 'compaction',
        summary: 'Shortened   history'
      },
      { id: 'bs', parentId: 'c', type: 'branch_summary', summary: 'Abandoned path' },
      {
        id: 'cm',
        parentId: 'bs',
        type: 'custom_message',
        customType: 'note',
        content: [{ type: 'text', text: 'custom text' }]
      },
      { id: 'info', parentId: 'cm', type: 'session_info', name: 'Renamed chat' }
    ]
    let tree: PiRpcTreeNode[] = []
    for (let index = entries.length - 1; index >= 0; index -= 1) {
      const entry = entries[index]
      tree = [node(entry, tree)]
    }
    const graph = buildSessionTreeGraph({ tree, leafId: 'info' })
    expect(graph.rows.map((row) => [row.id, row.kind, row.preview])).toEqual([
      ['u', 'user', 'choose a file [image]'],
      ['assistant', 'assistant', 'read_file()'],
      ['tool', 'tool', 'ok'],
      ['m', 'model', 'anthropic / claude'],
      ['t', 'thinking', 'high'],
      ['c', 'compaction', 'Shortened history'],
      ['bs', 'branch-summary', 'Abandoned path'],
      ['cm', 'custom', 'custom text'],
      ['info', 'info', 'Renamed chat']
    ])
    expect(graph.rows.map((row) => row.depth)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8])
  })

  it('reads summary fields when the host supplies them and keeps raw entries usable', () => {
    const answer: PiRpcTreeAnswer = {
      tree: [
        node(
          {
            id: 'a',
            parentId: null,
            type: 'message',
            summary: {
              preview: { role: 'assistant', text: 'From summary', timestamp: null },
              model: 'pi-1',
              thinkingLevel: 'medium',
              tokens: 120,
              costUsd: 0.5
            },
            message: { role: 'assistant', content: 'raw text' }
          },
          [],
          'bookmark'
        )
      ],
      leafId: 'a'
    }
    const row = buildSessionTreeGraph(answer).rows[0]
    expect(row).toMatchObject({
      kind: 'assistant',
      preview: 'From summary',
      model: 'pi-1',
      thinkingLevel: 'medium',
      tokens: 120,
      costUsd: 0.5,
      label: 'bookmark'
    })
  })

  it('treats blank labels as absent', () => {
    expect(normalizeTreeLabel('   ')).toBeNull()
    expect(normalizeTreeLabel(null)).toBeNull()
    expect(normalizeTreeLabel('  keep me ')).toBe('keep me')
    const graph = buildSessionTreeGraph({
      tree: [node(message('a', null, 'user', 'hi'), [], '   ')],
      leafId: 'a'
    })
    expect(graph.labelIds).toEqual([])
    expect(graph.rows[0].label).toBeNull()
  })

  it('compares two entries through their common ancestor', () => {
    const graph = buildSessionTreeGraph({
      tree: [
        node(message('a', null, 'user', 'root'), [
          node(message('b', 'a', 'assistant', 'main')),
          node(message('c', 'a', 'assistant', 'side'), [
            node(message('d', 'c', 'user', 'side two'))
          ])
        ])
      ],
      leafId: 'b'
    })
    expect(graph.compare('d', 'b')).toEqual({
      commonAncestorId: 'a',
      distanceFromA: 2,
      distanceFromB: 1,
      samePath: false
    })
    expect(graph.compare('a', 'b')).toEqual({
      commonAncestorId: 'a',
      distanceFromA: 0,
      distanceFromB: 1,
      samePath: true
    })
    expect(graph.compare('b', 'b')).toEqual({
      commonAncestorId: 'b',
      distanceFromA: 0,
      distanceFromB: 0,
      samePath: true
    })
  })

  it('stays safe for missing leaves, duplicate ids, orphan parents, cycles, and deep trees', () => {
    const missingLeaf = buildSessionTreeGraph({
      tree: [node(message('a', null, 'user', 'hi'))],
      leafId: 'nope'
    })
    expect(missingLeaf.activePath).toEqual([])
    expect(missingLeaf.leafId).toBeNull()

    const duplicate = buildSessionTreeGraph({
      tree: [
        node(message('a', null, 'user', 'one'), [node(message('b', 'a', 'assistant', 'two'))]),
        node(message('a', null, 'user', 'again'))
      ],
      leafId: 'b'
    })
    expect(duplicate.rows.map((row) => row.id)).toEqual(['a', 'b'])

    const flat = treeFromEntries(
      [
        message('root', null, 'user', 'root'),
        { id: 'orphan', parentId: 'gone', type: 'custom' },
        message('child', 'root', 'assistant', 'child'),
        message('loopA', 'loopB', 'user', 'a'),
        message('loopB', 'loopA', 'user', 'b')
      ],
      'child'
    )
    // A parent cycle breaks both edges safely instead of looping or dropping entries.
    expect(flat.tree.map((root) => root.entry.id).sort()).toEqual([
      'loopA',
      'loopB',
      'orphan',
      'root'
    ])
    expect(flat.tree[0].children.map((child) => child.entry.id)).toEqual(['child'])
    const flatGraph = buildSessionTreeGraph(flat)
    expect(flatGraph.activePath).toEqual(['root', 'child'])
    expect(flatGraph.rows).toHaveLength(5)

    let deep: PiRpcTreeNode = node(message('leaf-2999', 'leaf-2998', 'user', 'deep leaf'))
    for (let depth = 2998; depth >= 0; depth -= 1) {
      deep = node(
        message(
          `leaf-${depth}`,
          depth === 0 ? null : `leaf-${depth - 1}`,
          'user',
          `level ${depth}`
        ),
        [deep]
      )
    }
    const deepGraph = buildSessionTreeGraph({ tree: [deep], leafId: 'leaf-2999' })
    expect(deepGraph.rows).toHaveLength(3000)
    expect(deepGraph.activePath).toHaveLength(3000)
    expect(deepGraph.activePath[0]).toBe('leaf-0')
    expect(deepGraph.activePath[2999]).toBe('leaf-2999')
    expect(deepGraph.rows[2999].depth).toBe(2999)
  })

  it('collapses whitespace and previews empty content without crashing', () => {
    expect(collapseWhitespace(' a \n  b ')).toBe('a b')
    expect(
      entryPreview({ id: 'x', parentId: null, type: 'message', message: { role: 'user' } })
    ).toBe('user')
    expect(entryPreview({ id: 'x', parentId: null, type: 'mystery' })).toBe('')
  })
})
