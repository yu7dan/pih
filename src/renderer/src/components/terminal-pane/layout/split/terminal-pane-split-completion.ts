import { useAppStore } from '@/store/index'
import type { TerminalPaneSplitSource } from '../../../../../../shared/feature-education/feature-education-telemetry'

export type TerminalPaneSplitCompletion = {
  source: TerminalPaneSplitSource
  direction: 'vertical' | 'horizontal'
  telemetrySuppressed?: boolean
}

export function recordCreatedTerminalPaneSplit(
  createdPane: unknown,
  completion: TerminalPaneSplitCompletion
): boolean {
  if (!createdPane) {
    return false
  }
  void completion
  useAppStore.getState().recordFeatureInteraction('terminal-pane-split')
  return true
}
