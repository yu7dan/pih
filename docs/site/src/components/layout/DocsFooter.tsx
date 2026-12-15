import Link from 'next/link'
import Image from 'next/image'
import siteChrome from './site-chrome.json'

const currentYear = new Date().getFullYear()

type ChromeFooterLink = {
  label: string
  href?: string
  external?: boolean
}

type ChromeFooterColumn = {
  title: string
  links: readonly ChromeFooterLink[]
}

const footerColumns: readonly ChromeFooterColumn[] = siteChrome.footer.columns

export function DocsFooter() {
  return (
    <footer className="relative overflow-hidden border-t border-white/[0.06] bg-background">
      <div className="site-container relative z-10 py-16 md:py-20">
        <div className="grid gap-12 md:grid-cols-[1.4fr_repeat(3,1fr)]">
          <div>
            <Link href="/docs" className="inline-flex items-center gap-2.5 text-white">
              <Image src="/docs/logo.svg" alt="" width={26} height={26} />
              <span className="text-[15px] font-semibold tracking-[-0.02em]">
                {siteChrome.brand.name}
              </span>
            </Link>
            <p className="mt-5 max-w-xs text-sm leading-relaxed text-muted-foreground">
              {siteChrome.footer.tagline}
            </p>
          </div>

          {footerColumns.map((column) => (
            <div key={column.title}>
              <h4 className="text-[13px] font-medium text-white">{column.title}</h4>
              <ul className="mt-4 space-y-3">
                {column.links.map((link) => {
                  const href = link.href ?? '/docs'
                  const isInternal = href.startsWith('/')
                  return (
                    <li key={link.label}>
                      {isInternal ? (
                        <Link
                          href={href}
                          className="text-[13.5px] text-muted-foreground transition-colors hover:text-white"
                        >
                          {link.label}
                        </Link>
                      ) : (
                        <a
                          href={href}
                          {...(link.external
                            ? { target: '_blank', rel: 'noopener noreferrer' }
                            : {})}
                          className="text-[13.5px] text-muted-foreground transition-colors hover:text-white"
                        >
                          {link.label}
                        </a>
                      )}
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-16 flex flex-col gap-3 border-t border-white/[0.06] pt-8 text-[12.5px] text-muted-foreground md:flex-row md:items-center md:justify-between">
          <p>
            © {currentYear} {siteChrome.footer.copyrightOwner}.
          </p>
          <p className="max-w-2xl md:text-right">{siteChrome.footer.subline}</p>
        </div>
      </div>
    </footer>
  )
}
