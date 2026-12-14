// The newest release of each agent CLI users install themselves, looked up at most hourly.

import { z } from 'zod'
import { lazyZodSchema } from '../../shared/schema/lazy-zod-schema'
import { getMainHttpClient } from '../network/http-client'
import { fetchGitHubPublicApiJson } from '../github/api/github-release-fetch'

/** Where an agent publishes the release its own update command installs. */
export type AgentCliReleaseSource =
  | { kind: 'npm'; package: string }
  | { kind: 'github'; repo: string; tagPrefix: string }

const REFRESH_MS = 60 * 60_000
/** No single release lookup waits longer than this, so a version check always settles. */
export const RELEASE_LOOKUP_TIMEOUT_MS = 10_000
const VERSION = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/

const npmDistTagSchema = lazyZodSchema(() => z.object({ version: z.string().regex(VERSION) }))
const githubReleaseSchema = lazyZodSchema(() => z.object({ tag_name: z.string() }))

function hourly<T>(name: string, fetchValue: () => Promise<T>): () => Promise<T | null> {
  let last: { value: T | null; at: number } | null = null
  let lookup: Promise<void> | null = null
  return async () => {
    if (!last || Date.now() - last.at >= REFRESH_MS) {
      lookup ??= fetchValue()
        .then((value) => {
          last = { value, at: Date.now() }
        })
        .catch((error: unknown) => {
          last = { value: last?.value ?? null, at: Date.now() }
          console.warn(`[agent-cli-update] ${name} release lookup failed:`, error)
        })
        .finally(() => {
          lookup = null
        })
      await lookup
    }
    return last?.value ?? null
  }
}

const versionLookups = new Map<string, () => Promise<string | null>>()

function lookUpVersion(key: string, fetchVersion: () => Promise<string>): Promise<string | null> {
  let lookup = versionLookups.get(key)
  if (!lookup) {
    lookup = hourly(key, fetchVersion)
    versionLookups.set(key, lookup)
  }
  return lookup()
}

async function fetchJson(url: string, accept?: string): Promise<unknown> {
  const response = await getMainHttpClient().fetch(url, {
    ...(accept ? { headers: { Accept: accept } } : {}),
    signal: AbortSignal.timeout(RELEASE_LOOKUP_TIMEOUT_MS)
  })
  if (!response.ok) {
    await response.body?.cancel().catch(() => undefined)
    throw new Error(`${url} answered ${response.status}`)
  }
  return response.json()
}

async function npmDistTagVersion(pkg: string, tag = 'latest'): Promise<string> {
  const url = `https://registry.npmjs.org/${pkg.replace('/', '%2f')}/${tag}`
  return npmDistTagSchema.parse(await fetchJson(url)).version
}

async function githubLatest(repo: string, tagPrefix: string): Promise<string> {
  const url = `https://api.github.com/repos/${repo}/releases/latest`
  const tag = githubReleaseSchema.parse(
    await fetchGitHubPublicApiJson(url, { signal: AbortSignal.timeout(RELEASE_LOOKUP_TIMEOUT_MS) })
  ).tag_name
  const version = tag.startsWith(tagPrefix) ? tag.slice(tagPrefix.length) : ''
  if (!/^\d+\.\d+\.\d+$/.test(version)) {
    throw new Error(`${repo} latest release has an unexpected tag ${tag}`)
  }
  return version
}

export async function latestAgentCliRelease(source: AgentCliReleaseSource): Promise<string | null> {
  switch (source.kind) {
    case 'npm':
      return lookUpVersion(`npm ${source.package}`, () => npmDistTagVersion(source.package))
    case 'github':
      return lookUpVersion(`GitHub ${source.repo}`, () =>
        githubLatest(source.repo, source.tagPrefix)
      )
  }
}
