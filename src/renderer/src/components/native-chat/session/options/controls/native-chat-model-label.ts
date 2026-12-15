export type NativeChatModelLabelParts = {
  provider?: string
  model: string
}

/** Splits Pi's `Provider · Model` labels for two-level styling; unknown shapes stay one model label. */
export function splitNativeChatModelLabel(label: string): NativeChatModelLabelParts {
  const trimmed = label.trim()
  const separator = trimmed.indexOf(' · ')
  if (separator <= 0) {
    return { model: trimmed }
  }
  const provider = trimmed.slice(0, separator).trim()
  const model = trimmed.slice(separator + 3).trim()
  if (!provider || !model) {
    return { model: trimmed }
  }
  return { provider, model }
}
