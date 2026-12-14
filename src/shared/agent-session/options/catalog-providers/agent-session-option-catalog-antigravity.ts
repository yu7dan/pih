/** agy lists each level of a model family as "<family>-<level>" or "<family>:<level>". */
const ANTIGRAVITY_EFFORT_LEVELS = [
  'none',
  'minimal',
  'low',
  'medium',
  'high',
  'xhigh',
  'max'
] as const

export const ANTIGRAVITY_LEVEL_SUFFIX = new RegExp(
  `^(.+)[-:](${ANTIGRAVITY_EFFORT_LEVELS.join('|')})$`
)

export const ANTIGRAVITY_MODEL_FLAGS = ['--model', '-model'] as const
export const ANTIGRAVITY_EFFORT_FLAGS = ['--effort', '-effort'] as const
