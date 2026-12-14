import { readFile, stat } from 'node:fs/promises'

export const MAX_CONFIG_BYTES = 2 * 1024 * 1024

export type JsonReadResult =
  | { exists: false }
  | { exists: true; valid: false; error: string }
  | { exists: true; valid: true; value: unknown }

export async function readJsonFile(path: string): Promise<JsonReadResult> {
  try {
    const info = await stat(path)
    if (!info.isFile()) {
      return { exists: false }
    }
    if (info.size > MAX_CONFIG_BYTES) {
      return { exists: true, valid: false, error: 'File is too large to inspect' }
    }
    const text = (await readFile(path, 'utf8')).replace(/^\uFEFF/, '')
    return { exists: true, valid: true, value: JSON.parse(text) }
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT') {
      return { exists: false }
    }
    return {
      exists: true,
      valid: false,
      error: error instanceof Error ? error.message : 'Could not read JSON file'
    }
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function safeString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

export function sanitizeProviderId(value: string): string {
  return value.trim().slice(0, 128)
}
