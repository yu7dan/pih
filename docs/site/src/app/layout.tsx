import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { RootProvider } from 'fumadocs-ui/provider/next'
import { SITE_URL, SOURCE_REPO } from '@/lib/site'
import './globals.css'

export const metadata: Metadata = {
  title: 'Pih Docs — Pi’s native desktop',
  description:
    'Documentation for Pih, the Pi-only native desktop workbench: Pi conversation, session tree, shell command cards, worktrees, artifacts, assistants, automations, multi-task collaboration, and themes.',
  metadataBase: new URL(SITE_URL),
  applicationName: 'Pih',
  authors: [{ name: 'Pih Contributors', url: SOURCE_REPO }],
  creator: 'Pih Contributors',
  publisher: 'Pih Contributors',
  category: 'Developer Tools',
  icons: {
    icon: '/docs/logo.svg',
    shortcut: '/docs/logo.svg'
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: `${SITE_URL}/docs`,
    siteName: 'Pih',
    title: 'Pih Docs',
    description:
      'Documentation for Pih, the Pi-only native desktop workbench built around one main Pi conversation and its artifacts.',
    images: [
      {
        url: '/docs/og',
        width: 1200,
        height: 630,
        alt: 'Pih Docs'
      }
    ]
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Pih Docs',
    description:
      'Documentation for Pih, the Pi-only native desktop workbench built around one main Pi conversation and its artifacts.',
    images: ['/docs/og']
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1
    }
  },
  alternates: {
    canonical: `${SITE_URL}/docs`
  }
}

export default function RootLayout({
  children
}: Readonly<{
  children: ReactNode
}>) {
  return (
    <html lang="en" className="dark bg-background text-foreground" suppressHydrationWarning>
      <body className="font-sans antialiased" suppressHydrationWarning>
        <RootProvider theme={{ enabled: false, forcedTheme: 'dark' }} search={{ enabled: false }}>
          {children}
        </RootProvider>
      </body>
    </html>
  )
}
