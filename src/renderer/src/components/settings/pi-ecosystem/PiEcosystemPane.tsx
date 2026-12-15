import type React from 'react'
import { AlertTriangle, CheckCircle2, FolderOpen, Loader2, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import type {
  PiEcosystemCatalog,
  PiEcosystemResourceGroup,
  PiEcosystemResourceKind
} from '../../../../../shared/rpc-contract/pi-ecosystem/pi-ecosystem-types'
import { SettingsGroup } from '../section-layout/SettingsGroup'
import { PiEcosystemProvidersSection } from './PiEcosystemProvidersSection'
import { PiEcosystemResourceSection } from './PiEcosystemResourceSection'
import { usePiEcosystemCatalog } from './use-pi-ecosystem-catalog'

const RESOURCE_KINDS: readonly PiEcosystemResourceKind[] = ['skill', 'extension', 'prompt', 'theme']

function catalogGroups(
  catalog: PiEcosystemCatalog,
  kind: PiEcosystemResourceKind
): PiEcosystemResourceGroup[] {
  switch (kind) {
    case 'skill':
      return catalog.skills
    case 'extension':
      return catalog.extensions
    case 'prompt':
      return catalog.prompts
    case 'theme':
      return catalog.themes
  }
}

export function PiEcosystemPane(): React.JSX.Element {
  const t = useTranslate()
  const locale = useIntlLocale()
  const { catalog, loading, error, reload, openFolder } = usePiEcosystemCatalog()

  const handleValidate = async (): Promise<void> => {
    const next = await reload()
    if (!next) {
      return
    }
    const configured = next.providers.filter((provider) => provider.configured).length
    const warnings = next.warnings.length
    if (warnings === 0) {
      toast.success(
        t('settings.piEcosystem.validateOk', 'Pi ecosystem configuration looks valid.', {
          providers: configured
        })
      )
    } else {
      toast.warning(
        t(
          'settings.piEcosystem.validateWarnings',
          'Found {{count}} configuration warning(s). Review the status below.',
          { count: warnings }
        )
      )
    }
  }

  if (loading && !catalog) {
    return (
      <div
        className="pih-inner-light flex items-center gap-2 px-1 py-4 text-sm text-muted-foreground"
        role="status"
      >
        <Loader2 className="size-4 animate-spin" />
        {t('settings.piEcosystem.loading', 'Reading Pi ecosystem files…')}
      </div>
    )
  }

  if (error && !catalog) {
    return (
      <div className="space-y-3 px-1 py-4" role="status">
        <p className="text-sm text-destructive">
          {t('settings.piEcosystem.loadFailed', 'Could not read Pi ecosystem files: {{error}}', {
            error
          })}
        </p>
        <Button type="button" variant="outline" size="sm" onClick={() => void reload()}>
          <RefreshCw className="size-3.5" />
          {t('settings.piEcosystem.retry', 'Retry')}
        </Button>
      </div>
    )
  }

  if (!catalog) {
    return <div className="px-1 py-4 text-sm text-muted-foreground" />
  }

  const totalResources = RESOURCE_KINDS.reduce(
    (count, kind) =>
      count + catalogGroups(catalog, kind).reduce((sum, group) => sum + group.resources.length, 0),
    0
  )

  return (
    <div className="space-y-8">
      <SettingsGroup
        title={t('settings.piEcosystem.overview.title', 'Pi home')}
        description={t(
          'settings.piEcosystem.overview.description',
          'Pi reads user resources from its directory and project resources from the workspace .pi folder.'
        )}
        action={
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading}
              onClick={() => void reload()}
            >
              {loading ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <RefreshCw className="size-3.5" />
              )}
              {t('settings.piEcosystem.reload', 'Reload')}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading}
              onClick={() => void handleValidate()}
            >
              <CheckCircle2 className="size-3.5" />
              {t('settings.piEcosystem.validate', 'Validate')}
            </Button>
          </div>
        }
        wrapAction
      >
        <div className="space-y-3 py-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="text-xs font-medium">
                {t('settings.piEcosystem.agentDir', 'Pi directory')}
                {catalog.agentDirSource === 'PI_CODING_AGENT_DIR' ? (
                  <span className="ml-2 font-mono text-2xs text-muted-foreground">
                    PI_CODING_AGENT_DIR
                  </span>
                ) : null}
              </p>
              <p
                className="truncate font-mono text-2xs text-muted-foreground"
                title={catalog.agentDir}
              >
                {catalog.agentDir}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void openFolder({ scope: 'user', kind: 'root' })}
            >
              <FolderOpen className="size-3.5" />
              {t('settings.piEcosystem.openFolder', 'Open folder')}
            </Button>
          </div>

          {catalog.projectRoot ? (
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="text-xs font-medium">
                  {t('settings.piEcosystem.projectDir', 'Workspace .pi folder')}
                </p>
                <p
                  className="truncate font-mono text-2xs text-muted-foreground"
                  title={catalog.projectPiDir ?? ''}
                >
                  {catalog.projectPiDir}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void openFolder({ scope: 'project', kind: 'root' })}
              >
                <FolderOpen className="size-3.5" />
                {t('settings.piEcosystem.openFolder', 'Open folder')}
              </Button>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              {t(
                'settings.piEcosystem.noWorkspace',
                'Open a workspace to inspect project-level .pi resources.'
              )}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2 text-2xs text-muted-foreground">
            <span>
              {t('settings.piEcosystem.overview.resources', '{{count}} resources discovered', {
                count: totalResources
              })}
            </span>
            <span aria-hidden>·</span>
            <span>
              {t('settings.piEcosystem.overview.collected', 'Read at {{time}}', {
                time: new Intl.DateTimeFormat(locale, { timeStyle: 'medium' }).format(
                  new Date(catalog.collectedAt)
                )
              })}
            </span>
          </div>

          {catalog.warnings.length > 0 ? (
            <div className="space-y-1 rounded-md border border-status-warning/40 bg-status-warning/5 px-3 py-2">
              <p className="flex items-center gap-1.5 text-xs font-medium">
                <AlertTriangle className="size-3.5" />
                {t('settings.piEcosystem.overview.warnings', 'Warnings')}
              </p>
              <ul className="space-y-0.5 text-2xs text-muted-foreground">
                {catalog.warnings.map((warning) => (
                  <li key={warning}>• {warning}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </SettingsGroup>

      <PiEcosystemProvidersSection catalog={catalog} onReload={() => void reload()} />

      {RESOURCE_KINDS.map((kind) => (
        <PiEcosystemResourceSection
          key={kind}
          kind={kind}
          groups={catalogGroups(catalog, kind)}
          loading={loading}
          onOpenFolder={(scope, targetKind) => void openFolder({ scope, kind: targetKind })}
        />
      ))}
    </div>
  )
}
