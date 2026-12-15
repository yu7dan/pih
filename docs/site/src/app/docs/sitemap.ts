import type { MetadataRoute } from 'next'
import { source } from '@/lib/source'
import { getDocLastModified } from '@/lib/docs-metadata'
import { SITE_URL } from '@/lib/site'

const HIGH_PRIORITY_URLS = new Set([
  '/docs/install',
  '/docs/first-session',
  '/docs/pi/conversation',
  '/docs/pi/shell',
  '/docs/pi/session-tree',
  '/docs/workspaces',
  '/docs/workspaces/worktrees',
  '/docs/assistants',
  '/docs/ecosystem/pi-ecosystem',
  '/docs/ecosystem/cli',
  '/docs/troubleshooting',
  '/docs/attribution'
])

export default function sitemap(): MetadataRoute.Sitemap {
  return source.getPages().map((page) => ({
    url: `${SITE_URL}${page.url}`,
    lastModified: getDocLastModified(page.path),
    changeFrequency: 'weekly',
    priority: page.url === '/docs' ? 0.9 : HIGH_PRIORITY_URLS.has(page.url) ? 0.8 : 0.7
  }))
}
