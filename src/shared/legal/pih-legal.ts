export const PIH_TAGLINE_EN = "Pi's native desktop"
export const PIH_TAGLINE_ZH = 'Pi 的原生桌面端'
export const PIH_LICENSE_ID = 'GPL-3.0-only'
export const PIH_COPYRIGHT = 'Copyright (C) 2026 Pih Contributors'

export const PIH_SOURCE_URL = 'https://github.com/yu7dan/pih'
export const PIH_RELEASES_URL = `${PIH_SOURCE_URL}/releases`
export const PI_DOCS_URL = 'https://github.com/earendil-works/pi'
export const PI_UPSTREAM_URL = PI_DOCS_URL
export const ORCA_UPSTREAM_URL = 'https://github.com/stablyai/orca'
export const PRISM_UPSTREAM_URL = 'https://github.com/RMvdesi/obsidian-prism'
export const PRISM_VERSION = '1.1.0-beta.5'
export const PRISM_COMMIT = '41c40706f41fc8d17abb132ff6c3e167800d33c9'

export const PIH_LEGAL_DOCUMENT_URLS = {
  license: `${PIH_SOURCE_URL}/blob/main/LICENSE`,
  notice: `${PIH_SOURCE_URL}/blob/main/NOTICE`,
  thirdPartyNotices: `${PIH_SOURCE_URL}/blob/main/THIRD_PARTY_NOTICES.md`,
  prismOrigin: `${PIH_SOURCE_URL}/blob/main/docs/PRISM_ORIGIN.md`
} as const

export const PIH_ATTRIBUTION = {
  orca: 'Built on Orca (MIT) (https://github.com/stablyai/orca), Copyright (c) 2026 Lovecast Inc.',
  prism:
    'Optical UI, themes, motion, and companion components adapted from Obsidian Prism (GPL-3.0-only) by RMvdesi (https://github.com/RMvdesi/obsidian-prism).',
  prismNonEndorsement:
    'Pih is not an official Obsidian Prism release and is not endorsed by RMvdesi.',
  pi: 'Pi is a separate upstream project (https://github.com/earendil-works/pi). Pih hosts Pi and does not claim ownership of Pi.'
} as const

export const PIH_LEGAL_DOCUMENTS = [
  { id: 'license', label: 'LICENSE', url: PIH_LEGAL_DOCUMENT_URLS.license },
  { id: 'notice', label: 'NOTICE', url: PIH_LEGAL_DOCUMENT_URLS.notice },
  {
    id: 'thirdPartyNotices',
    label: 'THIRD_PARTY_NOTICES.md',
    url: PIH_LEGAL_DOCUMENT_URLS.thirdPartyNotices
  },
  { id: 'prismOrigin', label: 'PRISM_ORIGIN.md', url: PIH_LEGAL_DOCUMENT_URLS.prismOrigin }
] as const
