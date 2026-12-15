export const SOURCE_REPO = 'https://github.com/yu7dan/pih'
export const PI_REPO = 'https://github.com/earendil-works/pi'

/** Canonical origin for the deployed docs site; override per deployment with NEXT_PUBLIC_DOCS_SITE_URL. */
export const SITE_URL = (process.env.NEXT_PUBLIC_DOCS_SITE_URL?.trim() || SOURCE_REPO).replace(
  /\/+$/,
  ''
)

export const LICENSE_URL = `${SOURCE_REPO}/blob/main/LICENSE`
export const NOTICE_URL = `${SOURCE_REPO}/blob/main/NOTICE`
export const THIRD_PARTY_NOTICES_URL = `${SOURCE_REPO}/blob/main/THIRD_PARTY_NOTICES.md`
export const PRISM_ORIGIN_URL = `${SOURCE_REPO}/blob/main/docs/PRISM_ORIGIN.md`
export const RELEASES_URL = `${SOURCE_REPO}/releases`

export function sourceFileUrl(relativePath: string): string {
  return `${SOURCE_REPO}/blob/main/docs/site/content/docs/${relativePath}`
}
