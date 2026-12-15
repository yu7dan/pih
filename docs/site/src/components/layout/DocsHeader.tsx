import Link from 'next/link'
import Image from 'next/image'
import { BookOpen } from 'lucide-react'
import { GithubIcon } from '@/components/icons/BrandIcons'
import { DocsMobileSiteMenu } from '@/components/layout/DocsMobileSiteMenu'
import siteChrome from './site-chrome.json'

const GITHUB_URL = siteChrome.header.social.github
const PI_URL = siteChrome.header.social.pi

const navLinks = [
  { label: 'Docs', href: '/docs', internal: true },
  { label: 'Install', href: '/docs/install', internal: true },
  { label: 'Start with Pi', href: '/docs/first-session', internal: true }
] as const

export function DocsHeader() {
  return (
    <header className="fixed inset-x-0 top-0 z-50">
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 border-b border-white/[0.06] bg-background/80 backdrop-blur-xl transition-opacity duration-300 ease-out"
      />
      <div className="site-container flex h-16 items-center justify-between gap-4">
        <div className="flex items-center gap-8">
          <Link
            href="/docs"
            className="flex items-center gap-2.5 text-white transition-opacity hover:opacity-80"
          >
            <Image src="/docs/logo.svg" alt="" width={26} height={26} priority />
            <span className="text-[15px] font-semibold tracking-[-0.02em]">Pih</span>
          </Link>

          <nav className="hidden items-center gap-1 sm:flex" aria-label="Primary">
            {navLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="inline-flex h-8 items-center px-2.5 text-[13.5px] font-medium tracking-[-0.005em] text-white/65 transition-colors hover:text-white"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="hidden items-center gap-0.5 sm:flex">
            <a
              href={PI_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Pi upstream repository"
              className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-[13px] font-medium text-white/70 transition-colors hover:bg-white/[0.05] hover:text-white"
            >
              <BookOpen className="size-3.5" aria-hidden="true" />
              Pi
            </a>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Pih on GitHub"
              className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-[13px] font-medium text-white/90 transition-colors hover:bg-white/[0.05] hover:text-white"
            >
              <GithubIcon className="size-3.5" />
              GitHub
            </a>
          </div>

          <DocsMobileSiteMenu />
        </div>
      </div>
    </header>
  )
}
