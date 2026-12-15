// Streaming smoothness probe for the hidden CDP harness. Sends a STREAM_PROBE prompt to the Pi
// stub (which streams a long markdown reply in token-sized deltas), then measures what the reader
// sees while it streams: frame gaps, how much already-visible text gets re-created (and so
// re-faded), how the visible text grows per frame, and how the transcript scroll moves.
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const PROBE_TIMEOUT_MS = 30_000

/** Installed in the page before the prompt is sent. */
function installProbe() {
  const probe = {
    frames: [],
    textNodesRemoved: 0,
    textCharsRemoved: 0,
    textNodesAdded: 0,
    /** Removals of already-drawn text longer than a few words: whole blocks React re-created. */
    blockRebuilds: [],
    characterData: 0,
    longTasks: [],
    done: false,
    startedAt: performance.now()
  }
  const chat = [...document.querySelectorAll('[data-native-chat-root="true"]')].at(-1)
  // The transcript scroller: whichever scrollable element in the chat has the most to scroll.
  const findScroller = () => {
    let best = null
    for (const el of chat?.querySelectorAll('*') ?? []) {
      const room = el.scrollHeight - el.clientHeight
      if (room > 4 && (best === null || room > best.scrollHeight - best.clientHeight)) {
        const overflow = getComputedStyle(el).overflowY
        if (overflow === 'auto' || overflow === 'scroll') {
          best = el
        }
      }
    }
    return best
  }
  let scroller = null
  let scrollerCheckedAt = 0
  const isAgentText = (node) =>
    node.nodeType === 3 &&
    node.parentElement?.closest('[data-native-chat-message-author="agent"]') != null
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === 'characterData') {
        if (isAgentText(record.target)) {
          probe.characterData += 1
        }
        continue
      }
      // Removed nodes are detached, so judge them by the record's target.
      const inAgent = record.target.closest?.('[data-native-chat-message-author="agent"]') != null
      if (!inAgent) {
        continue
      }
      for (const node of record.removedNodes) {
        const text = node.textContent ?? ''
        if (text.trim().length > 0) {
          probe.textNodesRemoved += 1
          probe.textCharsRemoved += text.length
          if (text.length > 80) {
            probe.blockRebuilds.push({
              t: Math.round(performance.now() - probe.startedAt),
              chars: text.length,
              tag: node.nodeName
            })
          }
        }
      }
      for (const node of record.addedNodes) {
        if ((node.textContent ?? '').trim().length > 0) {
          probe.textNodesAdded += 1
        }
      }
    }
  })
  if (chat) {
    observer.observe(chat, { subtree: true, childList: true, characterData: true })
  }
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        probe.longTasks.push(Math.round(entry.duration))
      }
    }).observe({ type: 'longtask', buffered: false })
  } catch {}
  let last = performance.now()
  const tick = (now) => {
    if (now - scrollerCheckedAt > 500) {
      scroller = findScroller() ?? scroller
      scrollerCheckedAt = now
    }
    const reply = [
      ...(chat?.querySelectorAll('[data-native-chat-message-author="agent"]') ?? [])
    ].at(-1)
    probe.frames.push({
      t: Math.round(now - probe.startedAt),
      gap: Math.round((now - last) * 10) / 10,
      chars: reply?.textContent?.length ?? 0,
      // Where the reply is drawn: what the reader sees move, glide transforms included.
      visualTop: reply ? Math.round(reply.getBoundingClientRect().top * 10) / 10 : 0,
      scrollTop: scroller ? Math.round(scroller.scrollTop) : 0,
      scrollMax: scroller ? Math.round(scroller.scrollHeight - scroller.clientHeight) : 0,
      viewport: scroller ? scroller.clientHeight : 0,
      // The scroller's content tree two levels down (tag.class-hint:height), to find what resized.
      tree: scroller
        ? [...scroller.children]
            .map(
              (el) =>
                `${el.tagName}:${el.offsetHeight}[${[...el.children]
                  .map(
                    (c) =>
                      `${c.tagName}${c.getAttribute('data-native-chat-window') !== null ? '#win' : ''}:${c.offsetHeight}`
                  )
                  .join(',')}]`
            )
            .join(' ')
        : '',
      // Virtual window layout: spacer heights and mounted rows (index:height), to find size swings.
      rows: [...(chat?.querySelector('[data-native-chat-window]')?.children ?? [])]
        .map((el) =>
          el instanceof HTMLElement && el.dataset.index !== undefined
            ? `${el.dataset.index}:${el.offsetHeight}`
            : `_${el instanceof HTMLElement ? el.offsetHeight : 0}`
        )
        .join(' ')
    })
    last = now
    if (!probe.done) {
      requestAnimationFrame(tick)
    }
  }
  requestAnimationFrame(tick)
  window.__pihStreamProbe = probe
  window.__pihStreamProbeStop = () => {
    probe.done = true
    observer.disconnect()
  }
}

function summarize(raw) {
  const frames = raw.frames
  const gaps = frames.map((f) => f.gap).filter((g) => g > 0)
  const sorted = [...gaps].sort((a, b) => a - b)
  const pct = (p) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] ?? 0
  let growthFrames = 0
  let stalls = 0
  let lastChars = 0
  let lastGrowthAt = null
  let maxStallMs = 0
  let scrollJumps = 0
  let maxScrollStep = 0
  let lastScroll = frames[0]?.scrollTop ?? 0
  let lastVisual = frames[0]?.visualTop ?? 0
  let visualJumps = 0
  let maxVisualStep = 0
  // Shake: the drawn reply moving down after moving up (or back), beyond sub-pixel noise.
  let lastVisualDirection = 0
  let visualReversals = 0
  for (const frame of frames) {
    if (frame.chars > lastChars) {
      growthFrames += 1
      if (lastGrowthAt !== null) {
        const stall = frame.t - lastGrowthAt
        maxStallMs = Math.max(maxStallMs, stall)
        if (stall > 120) {
          stalls += 1
        }
      }
      lastGrowthAt = frame.t
      lastChars = frame.chars
    }
    const step = Math.abs(frame.scrollTop - lastScroll)
    maxScrollStep = Math.max(maxScrollStep, step)
    if (step > 12) {
      scrollJumps += 1
    }
    lastScroll = frame.scrollTop
    const visualDelta = frame.visualTop - lastVisual
    const direction = Math.abs(visualDelta) > 1 ? Math.sign(visualDelta) : 0
    if (direction !== 0) {
      if (lastVisualDirection !== 0 && direction !== lastVisualDirection) {
        visualReversals += 1
      }
      lastVisualDirection = direction
    }
    const visualStep = Math.abs(visualDelta)
    maxVisualStep = Math.max(maxVisualStep, visualStep)
    if (visualStep > 12) {
      visualJumps += 1
    }
    lastVisual = frame.visualTop
  }
  const growth = frames.filter((f, i) => i > 0 && f.chars > frames[i - 1].chars)
  const steps = growth.map((f, i) => f.chars - (i === 0 ? 0 : growth[i - 1].chars))
  const avgStepChars = steps.length ? steps.reduce((a, b) => a + b, 0) / steps.length : 0
  return {
    durationMs: frames.at(-1)?.t ?? 0,
    frames: frames.length,
    frameGapP50: pct(0.5),
    frameGapP95: pct(0.95),
    frameGapMax: sorted.at(-1) ?? 0,
    longTasks: raw.longTasks.length,
    longTaskMaxMs: Math.max(0, ...raw.longTasks),
    growthFrames,
    avgCharsPerGrowth: Math.round(avgStepChars * 10) / 10,
    stallsOver120ms: stalls,
    maxStallMs,
    textNodesRemoved: raw.textNodesRemoved,
    textCharsRemoved: raw.textCharsRemoved,
    textNodesAdded: raw.textNodesAdded,
    blockRebuilds: raw.blockRebuilds.length,
    blockRebuildChars: raw.blockRebuilds.reduce((sum, entry) => sum + entry.chars, 0),
    characterDataMutations: raw.characterData,
    scrollJumpsOver12px: scrollJumps,
    maxScrollStepPx: maxScrollStep,
    visualJumpsOver12px: visualJumps,
    visualReversals,
    maxVisualStepPx: Math.round(maxVisualStep * 10) / 10,
    finalChars: lastChars
  }
}

export async function captureStreamProbe({ page, outDir, theme, sendPrompt, log }) {
  const dir = path.join(outDir, `stream-probe.${theme}`)
  mkdirSync(path.join(dir, 'frames'), { recursive: true })
  const cdp = await page.context().newCDPSession(page)
  const frames = []
  cdp.on('Page.screencastFrame', async ({ data, sessionId, metadata }) => {
    frames.push({ data, at: metadata.timestamp })
    await cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {})
  })
  await page.evaluate(installProbe)
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 70, everyNthFrame: 1 })
  await sendPrompt('STREAM_PROBE: stream a long markdown reply')
  await page
    .waitForFunction(
      () =>
        [...document.querySelectorAll('[data-native-chat-message-author="agent"]')].some((row) =>
          (row.textContent ?? '').includes('That is the end of the streaming probe.')
        ),
      undefined,
      { timeout: PROBE_TIMEOUT_MS }
    )
    .catch(() => log('stream probe: end marker not seen before timeout'))
  await page.waitForTimeout(900)
  await cdp.send('Page.stopScreencast').catch(() => {})
  const raw = await page.evaluate(() => {
    window.__pihStreamProbeStop?.()
    return window.__pihStreamProbe
  })
  const summary = summarize(raw)
  writeFileSync(path.join(dir, 'probe.json'), JSON.stringify({ summary, raw }, null, 2))
  frames.forEach((frame, index) => {
    writeFileSync(
      path.join(dir, 'frames', `${String(index).padStart(4, '0')}.jpg`),
      Buffer.from(frame.data, 'base64')
    )
  })
  log(`stream probe (${theme}): ${JSON.stringify(summary)}`)
  return summary
}

/** The stream-probe ids of the matrix: a plain Pi chat and a bot Home chat, each per theme. */
export async function runStreamProbes({ page, surfaces, themes, onlyIds, manifest, outDir, log }) {
  // The plain chat first: opening the bot moves the active tab to the bot's Home chat.
  const runs = [
    { id: 'stream-probe', key: 'streamProbe', prefix: '', open: null },
    {
      id: 'stream-probe-bot',
      key: 'streamProbeBot',
      prefix: 'bot.',
      open: surfaces.openProbeBotChat
    }
  ]
  for (const run of runs) {
    if (!onlyIds?.has(run.id)) {
      continue
    }
    await run.open?.()
    manifest[run.key] = manifest[run.key] ?? {}
    for (const theme of themes) {
      await surfaces.setTheme(theme)
      manifest[run.key][theme] = await captureStreamProbe({
        page,
        outDir,
        theme: `${run.prefix}${theme}`,
        sendPrompt: surfaces.sendPromptText,
        log
      })
    }
  }
}
