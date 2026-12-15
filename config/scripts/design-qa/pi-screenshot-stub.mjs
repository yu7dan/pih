#!/usr/bin/env node
// Minimal Pi RPC stub for design-QA screenshots: deterministic model, thinking levels,
// session tree and a short assistant turn. No network, no real Pi binary.
import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'

const [logFile, sessionDir] = process.argv.slice(2)
const args = process.argv.slice(4)
const append = (event) => {
  if (logFile && logFile !== '-') {
    fs.appendFileSync(logFile, `${JSON.stringify({ pid: process.pid, ...event })}\n`)
  }
}
if (args.includes('--version') || args.includes('-v')) {
  process.stdout.write('1.8.0\n')
  process.exit(0)
}
const sessionFlag = args.indexOf('--session')
const sessionFile =
  sessionFlag !== -1 && args[sessionFlag + 1]
    ? args[sessionFlag + 1]
    : path.join(sessionDir || process.cwd(), `pi-design-qa-${process.pid}.jsonl`)
fs.mkdirSync(path.dirname(sessionFile), { recursive: true })
if (!fs.existsSync(sessionFile)) {
  fs.writeFileSync(
    sessionFile,
    `${JSON.stringify({ type: 'session', version: 3, id: `pi-${process.pid}`, cwd: process.cwd() })}\n`
  )
}
append({ event: 'start', sessionFile })

const write = (frame) => process.stdout.write(`${JSON.stringify(frame)}\n`)
const model = {
  provider: 'openai',
  id: 'gpt-6',
  name: 'GPT-6',
  reasoning: true,
  contextWindow: 200000,
  input: ['text', 'image'],
  thinkingLevelMap: {
    off: null,
    minimal: 'low',
    low: 'low',
    medium: 'medium',
    high: 'high',
    xhigh: 'xhigh',
    max: 'max'
  }
}
let isStreaming = false
let messageTimestamp = 0
const reply = (req, data) => {
  write({
    ...(req.id ? { id: req.id } : {}),
    type: 'response',
    command: req.type,
    success: true,
    data
  })
}
const assistantMessage = (text, thinking) => ({
  role: 'assistant',
  content: [
    ...(thinking ? [{ type: 'thinking', thinking }] : []),
    ...(text ? [{ type: 'text', text }] : [])
  ],
  model: 'gpt-6',
  provider: 'openai',
  timestamp: messageTimestamp
})

const tree = [
  {
    entry: {
      id: 'entry-1',
      parentId: null,
      type: 'message',
      timestamp: '2026-01-01T10:00:00.000Z',
      message: {
        role: 'user',
        content: [{ type: 'text', text: 'Polish the Pih shell surfaces for Wave 4.' }]
      }
    },
    children: [
      {
        entry: {
          id: 'entry-2',
          parentId: 'entry-1',
          type: 'message',
          timestamp: '2026-01-01T10:00:08.000Z',
          message: {
            role: 'assistant',
            model: 'gpt-6',
            content: [
              {
                type: 'text',
                text: 'Updated the sidebar status tokens and added the motion primitives.'
              }
            ],
            usage: { totalTokens: 418, cost: { total: 0.004 } }
          }
        },
        children: [
          {
            entry: {
              id: 'entry-3',
              parentId: 'entry-2',
              type: 'message',
              timestamp: '2026-01-01T10:01:00.000Z',
              message: {
                role: 'user',
                content: [{ type: 'text', text: 'Try a softer spring on the sliding indicators.' }]
              }
            },
            label: 'Softer spring',
            children: []
          },
          {
            entry: {
              id: 'entry-4',
              parentId: 'entry-2',
              type: 'message',
              timestamp: '2026-01-01T10:02:00.000Z',
              message: {
                role: 'assistant',
                model: 'gpt-6',
                content: [
                  {
                    type: 'text',
                    text: 'Tuned the sliding indicator easing to the soft spring token.'
                  }
                ],
                usage: { totalTokens: 512, cost: { total: 0.006 } }
              }
            },
            children: []
          }
        ]
      }
    ]
  }
]

const promptTurn = () => {
  isStreaming = true
  messageTimestamp = Date.now()
  write({ type: 'agent_start' })
  write({ type: 'message_start', message: assistantMessage('', '') })
  const thinking = 'Checking the composer, thinking control, and session tree layout.'
  write({
    type: 'message_update',
    assistantMessageEvent: {
      type: 'thinking_delta',
      contentIndex: 0,
      delta: thinking
    },
    message: assistantMessage('', thinking)
  })
  const toolArgs = { path: 'src/renderer/src/App.tsx', offset: 1, limit: 80 }
  write({
    type: 'tool_execution_start',
    toolCallId: 'tool-design-qa-1',
    toolName: 'read',
    args: toolArgs
  })
  write({
    type: 'tool_execution_end',
    toolCallId: 'tool-design-qa-1',
    toolName: 'read',
    result: {
      content: [{ type: 'text', text: 'export function App() { return <main /> }' }]
    },
    isError: false
  })
  write({
    type: 'tool_execution_start',
    toolCallId: 'tool-design-qa-shell-1',
    toolName: 'bash',
    args: { command: "printf 'Pih shell card\\n'" }
  })
  write({
    type: 'tool_execution_end',
    toolCallId: 'tool-design-qa-shell-1',
    toolName: 'bash',
    result: {
      content: [{ type: 'text', text: 'Pih shell card\n' }],
      exitCode: 0
    },
    isError: false
  })
  const text = [
    'Pih shell surfaces look good in this pass.',
    '',
    '```ts',
    'const easing = "var(--motion-ease-spring-soft)"',
    '```',
    '',
    'The composer keeps its model and thinking controls visible.'
  ].join('\n')
  write({
    type: 'message_update',
    assistantMessageEvent: { type: 'text_delta', contentIndex: 1, delta: text },
    message: assistantMessage(text, thinking)
  })
  write({
    type: 'message_end',
    message: assistantMessage(text, thinking)
  })
  write({ type: 'turn_end', message: assistantMessage(text, thinking) })
  write({ type: 'agent_end' })
  write({ type: 'agent_settled' })
  isStreaming = false
}

// Streaming probe reply: realistic token-sized deltas over a few seconds, with the markdown
// constructs that change structure while streaming (bold, lists, a code fence, a table).
const STREAM_PROBE_TEXT = [
  '## Streaming probe',
  '',
  'Pih should draw this reply **smoothly**, word by word, without re-fading text that is already on screen. It mixes the constructs that reshape markdown while it streams: `inline code`, **bold runs**, _emphasis_, and [a link](https://example.com).',
  '',
  'Here is what the probe checks:',
  '',
  "1. Words appear at the model's pace with a short, even smoothing buffer.",
  '2. A paragraph that becomes a list does not flash the earlier words.',
  '3. The view follows the bottom without jumping a whole line at a time.',
  '',
  '```ts',
  'export function reveal(text: string, shown: number): string {',
  '  // Only the growing tail should change between frames.',
  '  return text.slice(0, shown)',
  '}',
  '```',
  '',
  '| Signal | Before | Target |',
  '| --- | --- | --- |',
  '| Re-faded words | many | none |',
  '| Step render | grows with length | constant |',
  '| Scroll | jumps | glides |',
  '',
  'A longer closing paragraph keeps streaming after the table so the probe can watch the cost of each step as the reply grows and the view follows it down. '
    .repeat(18)
    .trim(),
  '',
  'That is the end of the streaming probe.'
].join('\n')

function streamTokens(text) {
  const tokens = []
  let index = 0
  let seed = 7
  while (index < text.length) {
    seed = (seed * 9301 + 49297) % 233280
    const size = 2 + Math.floor((seed / 233280) * 6)
    tokens.push(text.slice(index, index + size))
    index += size
  }
  return tokens
}

const streamProbeTurn = () => {
  isStreaming = true
  messageTimestamp = Date.now()
  write({ type: 'agent_start' })
  write({ type: 'message_start', message: assistantMessage('', '') })
  const tokens = streamTokens(STREAM_PROBE_TEXT)
  // Think first, as reasoning models do, then read a file, then answer.
  const thinkingTokens = streamTokens(
    'Planning the reply: a heading, two rich paragraphs, a numbered list, a code block, a table, and a long closing paragraph that keeps the view following the bottom. '.repeat(
      3
    )
  )
  let thinking = ''
  let text = ''
  let index = 0
  let thinkingIndex = 0
  const think = () => {
    if (!isStreaming) {
      return
    }
    const delta = thinkingTokens[thinkingIndex]
    thinkingIndex += 1
    thinking += delta
    write({
      type: 'message_update',
      assistantMessageEvent: { type: 'thinking_delta', contentIndex: 0, delta },
      message: assistantMessage('', thinking)
    })
    if (thinkingIndex < thinkingTokens.length) {
      setTimeout(think, 18)
      return
    }
    write({
      type: 'tool_execution_start',
      toolCallId: 'tool-stream-probe-read',
      toolName: 'read',
      args: { path: 'README.md', offset: 1, limit: 40 }
    })
    setTimeout(() => {
      write({
        type: 'tool_execution_end',
        toolCallId: 'tool-stream-probe-read',
        toolName: 'read',
        result: { content: [{ type: 'text', text: '# fixture-repo\n\nA small fixture.' }] },
        isError: false
      })
      setTimeout(step, 200)
    }, 400)
  }
  const step = () => {
    if (!isStreaming) {
      return
    }
    // About 60 tokens/s with jitter, like a fast hosted model.
    const burst = 1 + (index % 3 === 0 ? 1 : 0)
    for (let n = 0; n < burst && index < tokens.length; n += 1) {
      const delta = tokens[index]
      index += 1
      text += delta
      write({
        type: 'message_update',
        assistantMessageEvent: { type: 'text_delta', contentIndex: 1, delta },
        message: assistantMessage(text, thinking)
      })
    }
    if (index < tokens.length) {
      setTimeout(step, 14 + (index % 5) * 6)
      return
    }
    write({ type: 'message_end', message: assistantMessage(text, thinking) })
    write({ type: 'turn_end', message: assistantMessage(text, thinking) })
    write({ type: 'agent_end' })
    write({ type: 'agent_settled' })
    isStreaming = false
  }
  setTimeout(think, 120)
}

readline.createInterface({ input: process.stdin, crlfDelay: Infinity }).on('line', (line) => {
  let request
  try {
    request = JSON.parse(line)
  } catch {
    return
  }
  const state = {
    sessionFile,
    sessionId: `pi-design-qa-${process.pid}`,
    sessionName: 'Pih shell polish',
    model,
    thinkingLevel: 'medium',
    isStreaming,
    isCompacting: false,
    autoCompactionEnabled: true,
    messageCount: 2,
    pendingMessageCount: 0
  }
  if (request.type === 'get_state') {
    reply(request, state)
  } else if (request.type === 'get_available_models') {
    reply(request, { models: [model] })
  } else if (request.type === 'get_available_thinking_levels') {
    reply(request, { levels: ['off', 'minimal', 'low', 'medium', 'high'] })
  } else if (request.type === 'get_commands') {
    reply(request, {
      commands: [
        { name: 'review', description: 'Review the current diff', source: 'prompt' },
        { name: 'tree', description: 'Navigate the session tree', source: 'prompt' }
      ]
    })
  } else if (request.type === 'get_session_stats') {
    reply(request, {
      tokens: { input: 1200, output: 480, cacheRead: 0, cacheWrite: 0, total: 1680 },
      cost: 0.012,
      contextUsage: { tokens: 68000, contextWindow: 200000, percent: 34 }
    })
  } else if (request.type === 'get_tree') {
    reply(request, { tree, leafId: 'entry-4' })
  } else if (request.type === 'prompt') {
    append({ event: 'prompt', message: request.message ?? '' })
    reply(request, {})
    if (String(request.message ?? '').includes('STREAM_PROBE')) {
      streamProbeTurn()
    } else {
      promptTurn()
    }
  } else if (request.type === 'bash') {
    const command = typeof request.command === 'string' ? request.command : ''
    append({ event: 'bash', command })
    reply(request, {
      output: 'Pih shell card\n',
      exitCode: 0,
      cancelled: false,
      truncated: false
    })
  } else if (request.type === 'abort_bash') {
    reply(request, {})
  } else {
    reply(request, {})
    if (request.type === 'abort' && isStreaming) {
      isStreaming = false
      write({ type: 'agent_end' })
      write({ type: 'agent_settled' })
    }
  }
})
