'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import { BookOpen, ChevronRight, Menu, X } from 'lucide-react'
import { GithubIcon } from '@/components/icons/BrandIcons'
import siteChrome from './site-chrome.json'

const GITHUB_URL = siteChrome.header.social.github
const PI_URL = siteChrome.header.social.pi

const primaryLinks = [
  { href: '/docs', label: 'Docs', internal: true },
  { href: '/docs/install', label: 'Install', internal: true },
  { href: '/docs/first-session', label: 'Start with Pi', internal: true },
  { href: '/docs/pi/shell', label: 'Shell', internal: true }
] as const

const externalLinks = [
  { href: GITHUB_URL, label: 'Pih on GitHub', kind: 'github' as const },
  { href: PI_URL, label: 'Pi upstream', kind: 'pi' as const }
] as const

export function DocsMobileSiteMenu() {
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)

  useEffect(() => {
    if (!open) {
      return
    }
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = prev
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <>
      <button
        type="button"
        aria-label={open ? 'Close site menu' : 'Open site menu'}
        aria-expanded={open}
        aria-controls="mobile-site-menu"
        onClick={() => setOpen((prev) => !prev)}
        className="relative inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md border border-white/[0.1] text-white/80 transition-colors after:absolute after:-inset-1.5 hover:border-white/20 hover:text-white sm:hidden"
      >
        {open ? (
          <X className="size-4" aria-hidden="true" />
        ) : (
          <Menu className="size-4" aria-hidden="true" />
        )}
      </button>

      {open
        ? createPortal(
            <>
              <button
                type="button"
                aria-label="Close site menu"
                className="fixed inset-0 z-[60] bg-black/70 sm:hidden"
                onClick={close}
              />
              <nav
                id="mobile-site-menu"
                aria-label="Site"
                className="fixed inset-y-0 right-0 z-[70] flex w-[min(100vw-2.5rem,20rem)] flex-col border-s border-white/[0.08] bg-background shadow-2xl sm:hidden"
              >
                <div className="flex items-center justify-between border-b border-white/[0.08] py-1.5 pe-1.5 ps-4">
                  <span className="text-[13px] font-semibold tracking-wide text-white/90">
                    Menu
                  </span>
                  <button
                    type="button"
                    aria-label="Close site menu"
                    onClick={close}
                    className="inline-flex size-11 cursor-pointer items-center justify-center rounded-lg text-white/75 transition-colors hover:bg-white/[0.08] hover:text-white"
                  >
                    <X className="size-5" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto px-3 py-4">
                  <ul className="space-y-0.5">
                    {primaryLinks.map(({ href, label }) => (
                      <li key={href}>
                        <Link
                          href={href}
                          onClick={close}
                          className="flex min-h-12 items-center justify-between rounded-lg px-3 text-[15px] font-medium text-white/80 transition-colors hover:bg-white/[0.05] hover:text-white"
                        >
                          {label}
                          <ChevronRight className="size-4 text-white/30" aria-hidden="true" />
                        </Link>
                      </li>
                    ))}
                  </ul>

                  <div className="my-3 h-px bg-white/[0.08]" />

                  <ul className="space-y-0.5">
                    {externalLinks.map(({ href, label, kind }) => (
                      <li key={href}>
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={close}
                          className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-[14px] text-white/70 transition-colors hover:bg-white/[0.05] hover:text-white"
                        >
                          {kind === 'github' ? (
                            <GithubIcon className="size-4 shrink-0" />
                          ) : (
                            <BookOpen className="size-4 shrink-0" />
                          )}
                          {label}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              </nav>
            </>,
            document.body
          )
        : null}
    </>
  )
}
