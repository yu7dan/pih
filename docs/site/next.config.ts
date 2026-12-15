import { createMDX } from 'fumadocs-mdx/next'
import type { NextConfig } from 'next'

// Keep old Orca-era documentation URLs reachable by pointing them at the Pi-first Pih pages.
const LEGACY_DOC_REDIRECTS: ReadonlyArray<{ source: string; destination: string }> = [
  { source: '/docs/agents', destination: '/docs/pi' },
  { source: '/docs/agents/:path*', destination: '/docs/pi' },
  { source: '/docs/bots', destination: '/docs/assistants' },
  { source: '/docs/bots/:path*', destination: '/docs/assistants' },
  { source: '/docs/cli', destination: '/docs/ecosystem/cli' },
  { source: '/docs/cli/:path*', destination: '/docs/ecosystem/cli' },
  { source: '/docs/terminal', destination: '/docs/pi/shell' },
  { source: '/docs/model/worktrees', destination: '/docs/workspaces/worktrees' },
  { source: '/docs/model/tabs-panes-splits', destination: '/docs/workspaces/tabs' },
  { source: '/docs/model/agents-sessions', destination: '/docs/pi' },
  { source: '/docs/model/session-restore', destination: '/docs/pi/conversation' },
  { source: '/docs/model/multi-repo-projects', destination: '/docs/workspaces' },
  { source: '/docs/model/secrets-and-environment', destination: '/docs/ecosystem/settings' },
  { source: '/docs/model/quick-open', destination: '/docs/workspaces/tabs' },
  { source: '/docs/model/:path*', destination: '/docs/workspaces/worktrees' },
  { source: '/docs/review/diff-viewer', destination: '/docs/review/diff' },
  { source: '/docs/review/annotate-ai-diff', destination: '/docs/review/annotate' },
  { source: '/docs/review/attribution', destination: '/docs/attribution' },
  { source: '/docs/review/:path*', destination: '/docs/review' },
  { source: '/docs/editing', destination: '/docs/workspaces/files' },
  { source: '/docs/editing/:path*', destination: '/docs/workspaces/files' },
  { source: '/docs/browser', destination: '/docs/workspaces' },
  { source: '/docs/browser/:path*', destination: '/docs/workspaces' },
  { source: '/docs/recipes', destination: '/docs/first-session' },
  { source: '/docs/recipes/:path*', destination: '/docs/first-session' },
  { source: '/docs/ways-to-run', destination: '/docs/ecosystem/remote' },
  { source: '/docs/ssh', destination: '/docs/ecosystem/remote' },
  { source: '/docs/remote-servers', destination: '/docs/ecosystem/remote' },
  { source: '/docs/wsl-hosts', destination: '/docs/ecosystem/remote' },
  { source: '/docs/mobile', destination: '/docs/ecosystem/mobile' },
  { source: '/docs/android-apk', destination: '/docs/ecosystem/mobile' },
  { source: '/docs/settings', destination: '/docs/ecosystem/settings' },
  { source: '/docs/activity', destination: '/docs/assistants' },
  { source: '/docs/notifications', destination: '/docs/ecosystem/settings' },
  { source: '/docs/telemetry', destination: '/docs/attribution' },
  { source: '/docs/managed-configuration', destination: '/docs/ecosystem/settings' },
  { source: '/docs/github-errors', destination: '/docs/troubleshooting' },
  { source: '/docs/migrate-from-conductor', destination: '/docs/install' }
]

const nextConfig: NextConfig = {
  // Keep this zone's Next assets separate from the marketing zone.
  assetPrefix: '/docs-static',
  turbopack: {
    root: process.cwd()
  },
  async redirects() {
    return [
      {
        source: '/docs/index',
        destination: '/docs',
        permanent: true
      },
      ...LEGACY_DOC_REDIRECTS.map((redirect) => ({ ...redirect, permanent: true }))
    ]
  },
  async headers() {
    const media = 'public, max-age=2592000, stale-while-revalidate=86400'
    return [
      {
        source: '/docs/:path*(png|jpg|jpeg|webp|avif|svg|ico)',
        headers: [{ key: 'Cache-Control', value: media }]
      }
    ]
  }
}

const withMDX = createMDX()

export default withMDX(nextConfig)
