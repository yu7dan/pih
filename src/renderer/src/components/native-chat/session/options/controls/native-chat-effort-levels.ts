import type { SessionOptionSelectChoice } from '../../../../../../../shared/native-chat/input/native-chat-session-options'
import { TEXT_ACTION_DEFAULT_MODEL } from '../../../../../../../shared/agent-launch/picker/agent-launch-picker-text-action'
import { orderEffortLevels } from '../../../../../../../shared/agent-session/options/view/effort-level-order'

/** Legacy workflow-mode value kept out of Pi's stops; exported for older pickers. */
export const ULTRACODE_EFFORT = 'ultracode'

/** Thinking set by a recipe's own Arguments: a state to show, never a level to pick. */
export const ARGUMENTS_EFFORT = 'arguments'

/** The agent's own default level: no effort chosen means this stop. */
export const isDefaultEffortLevel = (choice: SessionOptionSelectChoice): boolean =>
  choice.value === TEXT_ACTION_DEFAULT_MODEL || choice.value.toLowerCase() === 'default'

/** Pi's thinking stops weakest first (off → max), with an explicit default sentinel first when present. */
export function effortSliderLevels(choices: readonly SessionOptionSelectChoice[]): {
  stops: SessionOptionSelectChoice[]
  ultracode?: SessionOptionSelectChoice
} {
  const ordered = orderEffortLevels(
    choices.filter(
      (choice) => choice.value !== ARGUMENTS_EFFORT && choice.value !== ULTRACODE_EFFORT
    )
  )
  return {
    stops: [
      ...ordered.filter(isDefaultEffortLevel),
      ...ordered.filter((choice) => !isDefaultEffortLevel(choice))
    ],
    ultracode: undefined
  }
}

/** Legacy helper for non-Pi pickers: the last thinking level before Ultracode. */
export function effortLevelUnderUltracode(
  stops: readonly SessionOptionSelectChoice[],
  remembered: string | undefined
): string | undefined {
  const has = (value: string | undefined): value is string =>
    value !== undefined && stops.some((stop) => stop.value === value)
  return has(remembered) ? remembered : (stops[0]?.value ?? undefined)
}

/** The next thinking level, wrapping; the default sentinel is not a selected level. */
export function nextEffortSliderLevel(
  stops: readonly SessionOptionSelectChoice[],
  current: string | undefined
): string | undefined {
  const levels = stops.filter((stop) => !isDefaultEffortLevel(stop))
  if (levels.length === 0) {
    return undefined
  }
  const index = levels.findIndex((stop) => stop.value === current)
  return levels[(index + 1) % levels.length]!.value
}
