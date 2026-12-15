import type { FaqItem } from './docs-metadata'
import { LICENSE_URL, PI_REPO, RELEASES_URL, SITE_URL, SOURCE_REPO } from './site'

const ORGANIZATION = {
  '@type': 'Organization',
  name: 'Pih Contributors',
  url: SOURCE_REPO,
  logo: {
    '@type': 'ImageObject',
    url: `${SITE_URL}/docs/logo.svg`
  },
  sameAs: [SOURCE_REPO, PI_REPO]
} as const

export type BreadcrumbItem = {
  name: string
  url?: string
}

export function buildDocJsonLd({
  title,
  description,
  url,
  ogImagePath,
  dateModified,
  keywords,
  breadcrumbs,
  isIndexPage,
  faqItems
}: {
  title: string
  description: string
  url: string
  ogImagePath: string
  dateModified: Date
  keywords?: string[]
  breadcrumbs: BreadcrumbItem[]
  isIndexPage: boolean
  faqItems?: FaqItem[]
}) {
  const canonicalUrl = `${SITE_URL}${url}`
  const imageUrl = `${SITE_URL}${ogImagePath}`

  const graph: Record<string, unknown>[] = [
    {
      '@type': 'BreadcrumbList',
      itemListElement: breadcrumbs.map((crumb, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: crumb.name,
        ...(crumb.url ? { item: crumb.url } : {})
      }))
    },
    {
      '@type': 'TechArticle',
      headline: title,
      description,
      url: canonicalUrl,
      mainEntityOfPage: {
        '@type': 'WebPage',
        '@id': canonicalUrl
      },
      image: imageUrl,
      inLanguage: 'en-US',
      dateModified: dateModified.toISOString(),
      ...(keywords && keywords.length > 0 ? { keywords: keywords.join(', ') } : {}),
      author: ORGANIZATION,
      publisher: ORGANIZATION,
      isPartOf: {
        '@type': 'WebSite',
        name: 'Pih Docs',
        url: `${SITE_URL}/docs`
      }
    }
  ]

  if (isIndexPage) {
    graph.push({
      '@type': 'SoftwareApplication',
      name: 'Pih',
      applicationCategory: 'DeveloperApplication',
      operatingSystem: 'macOS, Windows, Linux',
      url: SOURCE_REPO,
      downloadUrl: RELEASES_URL,
      license: LICENSE_URL,
      description:
        "Pih is Pi's native desktop: a Pi-only native workbench built around one main Pi conversation and its artifacts.",
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD'
      },
      author: ORGANIZATION
    })
  }

  if (faqItems && faqItems.length > 0) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: faqItems.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.answer
        }
      }))
    })
  }

  return {
    '@context': 'https://schema.org',
    '@graph': graph
  }
}

export function serializeJsonLd(payload: unknown): string {
  return JSON.stringify(payload).replace(/</g, '\\u003c')
}
