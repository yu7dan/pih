import { useCallback } from 'react'
import type {
  SessionOptionDescriptor,
  SessionOptionsSurface
} from '../../../../../../../shared/native-chat/input/native-chat-session-options'
import { effortSliderLevels, nextEffortSliderLevel } from './native-chat-effort-levels'

/** Calls back with the next supported thinking level; the host persists it per session. */
export function cycleNativeChatThinkingLevel(
  surface: SessionOptionsSurface | null,
  snapshot: readonly SessionOptionDescriptor[]
): boolean {
  const effort = snapshot.find((entry) => entry.id === 'effort')
  if (!surface || !effort || !effort.settable || effort.kind.type !== 'select') {
    return false
  }
  const { stops } = effortSliderLevels(effort.kind.choices)
  const next = nextEffortSliderLevel(stops, effort.kind.currentValue)
  if (next === undefined) {
    return false
  }
  void surface.setOption('effort', next)
  return true
}

/** Alt+Shift+T cycles the session's live thinking level; the host persists it per session. */
export function useNativeChatThinkingCycle(
  surface: SessionOptionsSurface | null,
  snapshot: readonly SessionOptionDescriptor[]
): (() => void) | undefined {
  const cycle = useCallback(() => {
    cycleNativeChatThinkingLevel(surface, snapshot)
  }, [snapshot, surface])
  return surface ? cycle : undefined
}
