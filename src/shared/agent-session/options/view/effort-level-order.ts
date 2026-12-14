// Pi exposes seven thinking levels weak-to-strong; legacy `none` folds into `off`.
const EFFORT_RANK: ReadonlyMap<string, number> = new Map([
  ['none', 0],
  ['off', 0],
  ['minimal', 1],
  ['low', 2],
  ['medium', 3],
  ['high', 4],
  ['xhigh', 5],
  ['max', 6]
])

/** Every thinking level Orca knows by name, weakest first. */
export const KNOWN_EFFORT_LEVELS: readonly string[] = [
  'off',
  'minimal',
  'low',
  'medium',
  'high',
  'xhigh',
  'max'
]

const effortRank = (value: string): number | undefined => EFFORT_RANK.get(value.toLowerCase())

const isDefaultEffort = (value: string): boolean => value.toLowerCase() === 'default'

/** Display order only: agents may report levels highest-first. Unranked entries other than
 *  `default` keep their slots; `default` is not a strength, so it is placed last. */
export function orderEffortLevels<T extends { value: string }>(choices: readonly T[]): T[] {
  const levels = choices.filter((choice) => !isDefaultEffort(choice.value))
  const ranked = levels
    .filter((choice) => effortRank(choice.value) !== undefined)
    .sort((a, b) => effortRank(a.value)! - effortRank(b.value)!)
  let next = 0
  return [
    ...levels.map((choice) => (effortRank(choice.value) === undefined ? choice : ranked[next++]!)),
    ...choices.filter((choice) => isDefaultEffort(choice.value))
  ]
}

/** Next thinking level after `current`, wrapping; undefined when there are no levels. */
export function nextEffortLevel(
  choices: readonly { value: string }[],
  current: string | undefined
): string | undefined {
  const levels = orderEffortLevels(choices)
  if (levels.length === 0) {
    return undefined
  }
  const index = levels.findIndex((choice) => choice.value === current)
  return levels[(index + 1) % levels.length]!.value
}
