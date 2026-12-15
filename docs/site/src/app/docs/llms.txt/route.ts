import { source } from '@/lib/source'
import { getDocRawMarkdownPath } from '@/lib/docs-metadata'
import { SITE_URL, SOURCE_REPO } from '@/lib/site'

export const dynamic = 'force-static'

export function GET(): Response {
  const pages = source.getPages()
  const lines: string[] = [
    '# Pih Documentation',
    '',
    "> Pih is Pi's native desktop: a Pi-only native workbench built around one main Pi conversation and its artifacts. Built on Orca (MIT); themes and optics adapted from Obsidian Prism (GPL-3.0-only).",
    '',
    `Canonical site: ${SITE_URL}/docs`,
    `Source repository: ${SOURCE_REPO}/tree/main/docs/site`,
    '',
    '## All documentation pages',
    ''
  ]

  for (const page of pages) {
    const rawPath = getDocRawMarkdownPath(page.slugs)
    const desc = page.data.description ? `: ${page.data.description}` : ''
    lines.push(
      `- [${page.data.title}](${SITE_URL}${page.url})${desc} ([raw markdown](${SITE_URL}${rawPath}))`
    )
  }

  return new Response(`${lines.join('\n')}\n`, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400'
    }
  })
}
