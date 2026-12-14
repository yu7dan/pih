import { CURSOR_SHOW_SEQUENCE as DECTCEM_SHOW_CURSOR } from '../../../terminal/protocol/escape/terminal-cursor-restore'
import type { DraftPasteReadySignal, TuiAgentConfig } from '../../catalog/tui-agent-config-types'
import {
  advanceAnchorStreamTail,
  DEC_PRIVATE_CSI_PREFIX,
  hasPrivateCsiInChunkOrSeam,
  scanAnchorVariant,
  trailingPrivateCsiPrefix,
  type AnchorScanState,
  type MarkerAnchorVariant
} from './draft-paste-anchor-prefilter'

// Paste mode precedes composer readiness; per-agent markers avoid guessing from output silence.
const DECSET_BRACKETED_PASTE = '\x1b[?2004h'
const DECRST_BRACKETED_PASTE = '\x1b[?2004l'

type DraftPasteReadySignalSpec = {
  /** Takeovers that each arm `marker` independently; null when there is no marker. */
  markerAnchors: readonly MarkerAnchorVariant[] | null
  /** Composer-ready marker, or null for signals that only use the quiet window. */
  marker: string | RegExp | null
  /** Bytes that arm the quiet-window fallback, or null when the signal has none. */
  quietAnchor: string | null
}

const DRAFT_PASTE_READY_SIGNALS: Record<DraftPasteReadySignal, DraftPasteReadySignalSpec> = {
  'render-cursor-after-bracketed-paste': {
    markerAnchors: [{ enter: DECSET_BRACKETED_PASTE, exit: DECRST_BRACKETED_PASTE }],
    marker: DECTCEM_SHOW_CURSOR,
    quietAnchor: null
  },
  'render-quiet-after-bracketed-paste': {
    markerAnchors: null,
    marker: null,
    quietAnchor: DECSET_BRACKETED_PASTE
  }
}

/** Whether the signal has a composer marker, rather than only a quiet window after its anchor. */
export function draftPasteReadySignalHasMarker(readySignal: DraftPasteReadySignal): boolean {
  return DRAFT_PASTE_READY_SIGNALS[readySignal].marker !== null
}

export type DraftPasteReadyScanResult = {
  /** The agent-specific ready signal fired — caller should deliver the paste now. */
  ready: boolean
  /** Caller should (re)arm the quiet-window fallback timer for this chunk. */
  armQuietTimer: boolean
  /** Ready after this many ms unless the signal fires first; null withdraws an armed one. */
  readyAfterMs?: number | null
}

export type DraftPasteReadyScanner = { observe: (data: string) => DraftPasteReadyScanResult }

/** The signal to wait for before a paste; one that Enter follows waits for the submit signal. */
export function resolvePasteReadySignal(
  agentConfig: Pick<TuiAgentConfig, 'draftPasteReadySignal' | 'submitPasteReadySignal'> | null,
  submit: boolean
): DraftPasteReadySignal {
  return (
    (submit ? agentConfig?.submitPasteReadySignal : undefined) ??
    agentConfig?.draftPasteReadySignal ??
    'render-quiet-after-bracketed-paste'
  )
}

/** Share bounded incremental PTY parsing across local/SSH/runtime waiters; callers own transport and timers. Marker ownership and quiet fallback remain independent so inline builds retain delivery without allowing shell prompts to claim agent input. */
export function createDraftPasteReadyScanner(
  readySignal: DraftPasteReadySignal
): DraftPasteReadyScanner {
  let sawQuietAnchor = false
  let streamTail = ''
  let tailHasPrivateCsi = false
  let armedAnchorCount = 0

  const {
    markerAnchors,
    marker: signalMarker,
    quietAnchor
  } = DRAFT_PASTE_READY_SIGNALS[readySignal]

  const anchorStates: AnchorScanState[] =
    signalMarker === null
      ? []
      : (markerAnchors ?? []).map((variant) => ({
          ...variant,
          marker: signalMarker,
          carryChars: Math.max(variant.enter.length, variant.exit.length) - 1,
          sawMarkerAnchor: false,
          postAnchorRecent: ''
        }))

  let maxCarryChars = quietAnchor !== null ? quietAnchor.length - 1 : 0
  for (const state of anchorStates) {
    if (state.carryChars > maxCarryChars) {
      maxCarryChars = state.carryChars
    }
  }
  const canPrefilterPrivateCsi =
    (quietAnchor === null || quietAnchor.startsWith(DEC_PRIVATE_CSI_PREFIX)) &&
    anchorStates.every((state) => state.enter.startsWith(DEC_PRIVATE_CSI_PREFIX))

  return {
    observe(data: string): DraftPasteReadyScanResult {
      if (
        canPrefilterPrivateCsi &&
        armedAnchorCount === 0 &&
        !hasPrivateCsiInChunkOrSeam(streamTail, tailHasPrivateCsi, data)
      ) {
        streamTail = trailingPrivateCsiPrefix(streamTail, data)
        tailHasPrivateCsi = false
        return { ready: false, armQuietTimer: sawQuietAnchor }
      }
      if (!sawQuietAnchor && quietAnchor !== null) {
        const quietCarryChars = quietAnchor.length - 1
        const quietCarry =
          streamTail.length <= quietCarryChars ? streamTail : streamTail.slice(-quietCarryChars)
        const window = quietCarry.length === 0 ? data : `${quietCarry}${data}`
        sawQuietAnchor = window.includes(quietAnchor)
      }
      // Every variant sees every chunk, so one firing cannot leave another's exit unread.
      let ready = false
      for (const state of anchorStates) {
        const wasArmed = state.sawMarkerAnchor
        if (scanAnchorVariant(state, streamTail, data)) {
          ready = true
        }
        if (state.sawMarkerAnchor !== wasArmed) {
          armedAnchorCount += state.sawMarkerAnchor ? 1 : -1
        }
      }
      streamTail = advanceAnchorStreamTail(streamTail, data, maxCarryChars)
      tailHasPrivateCsi = canPrefilterPrivateCsi && streamTail.includes(DEC_PRIVATE_CSI_PREFIX)
      if (ready) {
        return { ready: true, armQuietTimer: false }
      }
      return { ready: false, armQuietTimer: sawQuietAnchor }
    }
  }
}

/** Create per-variant anchor states for a single-signal spec. */
export function createSingleSignalMarkerAnchors(signal: DraftPasteReadySignal): AnchorScanState[] {
  const { markerAnchors, marker: signalMarker } = DRAFT_PASTE_READY_SIGNALS[signal]
  return signalMarker === null
    ? []
    : (markerAnchors ?? []).map((variant) => ({
        ...variant,
        marker: signalMarker,
        carryChars: Math.max(variant.enter.length, variant.exit.length) - 1,
        sawMarkerAnchor: false,
        postAnchorRecent: ''
      }))
}
