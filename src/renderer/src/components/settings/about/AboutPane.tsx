import { useEffect, useState } from 'react'
import { ExternalLink, ShieldCheck } from 'lucide-react'
import logo from '../../../../../../resources/logo.svg'
import {
  PIH_ATTRIBUTION,
  PIH_LICENSE_ID,
  PIH_LEGAL_DOCUMENTS,
  PIH_RELEASES_URL,
  PIH_SOURCE_URL,
  PIH_TAGLINE_EN,
  PIH_TAGLINE_ZH
} from '../../../../../shared/legal/pih-legal'
import { openHelpLink } from '@/components/sidebar/chrome/help-link-open'
import { useTranslate } from '@/i18n/use-translate'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { SettingsGroup } from '../section-layout/SettingsGroup'
import { ABOUT_SETTING_ANCHORS } from './about-search'

function AboutLinkRow({
  label,
  description,
  url,
  actionLabel
}: {
  label: string
  description: string
  url: string
  actionLabel: string
}): React.JSX.Element {
  return (
    <div data-settings-row="" className="flex items-center justify-between gap-4 py-3">
      <div className="min-w-0 space-y-0.5">
        <div className="text-sm font-medium text-foreground">{label}</div>
        <p className="break-words text-xs text-muted-foreground">{description}</p>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => openHelpLink(url)}
        className="shrink-0"
      >
        {actionLabel}
        <ExternalLink className="size-3.5" />
      </Button>
    </div>
  )
}

export function AboutPane(): React.JSX.Element {
  const t = useTranslate()
  const [version, setVersion] = useState<string | null>(null)
  const displayVersion = version && /^\d+\.\d+/.test(version) ? version : '0.0.1'

  useEffect(() => {
    let cancelled = false
    const getVersion = window.api?.updater?.getVersion
    if (typeof getVersion !== 'function') {
      return
    }
    void getVersion()
      .then((next) => {
        if (!cancelled) {
          setVersion(next)
        }
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <>
      <SettingsGroup id={ABOUT_SETTING_ANCHORS.overview}>
        <div data-settings-row="" className="flex items-center gap-4 py-4">
          <img
            src={logo}
            alt=""
            aria-hidden="true"
            className="size-14 shrink-0 object-contain invert dark:invert-0"
          />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="text-lg font-semibold leading-tight text-foreground">Pih</span>
              <span className="font-mono text-xs text-muted-foreground">v{displayVersion}</span>
              <Badge variant="compactOutline">{PIH_LICENSE_ID}</Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              {PIH_TAGLINE_ZH} / {PIH_TAGLINE_EN}
            </p>
          </div>
        </div>
      </SettingsGroup>

      <SettingsGroup
        id={ABOUT_SETTING_ANCHORS.license}
        title={t('settings.aboutPih.licenseTitle', 'License & attribution')}
        description={t(
          'settings.aboutPih.licenseDescription',
          'Combined GPL-3.0-only license and upstream credits.'
        )}
      >
        <div data-settings-row="" className="flex items-start gap-3 py-3">
          <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0 space-y-1">
            <div className="text-sm font-medium text-foreground">
              {t('settings.aboutPih.combinedLicense', 'Combined work license: GPL-3.0-only')}
            </div>
            <p className="text-xs text-muted-foreground">
              {t(
                'settings.aboutPih.combinedLicenseDescription',
                'Pih is distributed as a combined work under GPL-3.0-only, with complete corresponding source publicly available.'
              )}
            </p>
          </div>
        </div>
        <div data-settings-row="" className="space-y-1 py-3">
          <div className="text-sm font-medium text-foreground">
            {t('settings.aboutPih.orcaTitle', 'Upstream foundation')}
          </div>
          <p className="break-words text-xs text-muted-foreground">{PIH_ATTRIBUTION.orca}</p>
        </div>
        <div data-settings-row="" className="space-y-1 py-3">
          <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-foreground">
            {t('settings.aboutPih.prismTitle', 'Obsidian Prism')}
            <Badge variant="compactMuted">{PIH_LICENSE_ID}</Badge>
          </div>
          <p className="break-words text-xs text-muted-foreground">{PIH_ATTRIBUTION.prism}</p>
          <p className="break-words text-xs text-muted-foreground">
            {PIH_ATTRIBUTION.prismNonEndorsement}
          </p>
        </div>
        <div data-settings-row="" className="space-y-1 py-3">
          <div className="text-sm font-medium text-foreground">
            {t('settings.aboutPih.piTitle', 'Pi upstream')}
          </div>
          <p className="break-words text-xs text-muted-foreground">{PIH_ATTRIBUTION.pi}</p>
        </div>
      </SettingsGroup>

      <SettingsGroup
        id={ABOUT_SETTING_ANCHORS.documents}
        title={t('settings.aboutPih.documentsTitle', 'Legal documents')}
        description={t(
          'settings.aboutPih.documentsDescription',
          'LICENSE, NOTICE, third-party notices, and source.'
        )}
      >
        {PIH_LEGAL_DOCUMENTS.map((document) => (
          <AboutLinkRow
            key={document.id}
            label={document.label}
            description={document.url}
            url={document.url}
            actionLabel={t('settings.aboutPih.openDocument', 'Open')}
          />
        ))}
        <AboutLinkRow
          label={t('settings.aboutPih.sourceTitle', 'Source repository')}
          description={PIH_SOURCE_URL}
          url={PIH_SOURCE_URL}
          actionLabel={t('settings.aboutPih.openDocument', 'Open')}
        />
        <AboutLinkRow
          label={t('settings.aboutPih.releasesTitle', 'Releases')}
          description={PIH_RELEASES_URL}
          url={PIH_RELEASES_URL}
          actionLabel={t('settings.aboutPih.openDocument', 'Open')}
        />
      </SettingsGroup>
    </>
  )
}
