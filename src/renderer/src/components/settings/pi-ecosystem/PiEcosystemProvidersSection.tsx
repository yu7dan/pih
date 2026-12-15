import type React from 'react'
import { AlertTriangle, KeyRound, ServerCog, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useIntlLocale, useTranslate, type Translate } from '@/i18n/use-translate'
import type {
  PiEcosystemCatalog,
  PiProviderAuthStatus
} from '../../../../../shared/rpc-contract/pi-ecosystem/pi-ecosystem-types'
import { SettingsBadge, SettingsSubsectionHeader } from '../form-controls/SettingsFormControls'
import { SettingsGroup } from '../section-layout/SettingsGroup'

function authTypeLabel(entry: PiProviderAuthStatus, t: Translate): string {
  switch (entry.authType) {
    case 'oauth':
      return t('settings.piEcosystem.authType.oauth', 'OAuth sign-in')
    case 'api_key':
      return t('settings.piEcosystem.authType.apiKey', 'Stored API key')
    case 'command':
      return t('settings.piEcosystem.authType.command', 'Key command')
    case 'environment':
      return t('settings.piEcosystem.authType.environment', 'Environment variable')
    case 'unknown':
      return t('settings.piEcosystem.authType.unknown', 'Not configured')
  }
}

function providerStatusTone(entry: PiProviderAuthStatus): 'accent' | 'muted' {
  return entry.configured ? 'accent' : 'muted'
}

function formatExpiry(expiresAt: number, locale: string): string | null {
  const ms = expiresAt < 1_000_000_000_000 ? expiresAt * 1000 : expiresAt
  const date = new Date(ms)
  if (Number.isNaN(date.getTime())) {
    return null
  }
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

function SettingsFileStatus({
  label,
  path,
  exists,
  valid,
  error
}: {
  label: string
  path: string
  exists: boolean
  valid: boolean
  error?: string
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <div className="space-y-0.5 py-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium">{label}</span>
        {!exists ? (
          <SettingsBadge tone="muted">
            {t('settings.piEcosystem.fileMissing', 'Not created yet')}
          </SettingsBadge>
        ) : valid ? (
          <SettingsBadge tone="accent">
            {t('settings.piEcosystem.fileValid', 'Valid')}
          </SettingsBadge>
        ) : (
          <SettingsBadge tone="accent">
            {t('settings.piEcosystem.fileInvalid', 'Needs attention')}
          </SettingsBadge>
        )}
      </div>
      <p className="truncate font-mono text-2xs text-muted-foreground" title={path}>
        {path}
      </p>
      {error ? (
        <p className="flex items-start gap-1.5 text-xs text-destructive">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
          {error}
        </p>
      ) : null}
    </div>
  )
}

export function PiEcosystemProvidersSection({
  catalog,
  onReload
}: {
  catalog: PiEcosystemCatalog
  onReload: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const locale = useIntlLocale()
  const configuredCount = catalog.providers.filter((entry) => entry.configured).length

  return (
    <SettingsGroup
      id="pi-ecosystem-providers"
      title={
        <span className="flex flex-wrap items-center gap-2">
          {t('settings.piEcosystem.providers.title', 'Providers & Auth')}
          <SettingsBadge tone={configuredCount > 0 ? 'accent' : 'muted'}>
            {configuredCount} {t('settings.piEcosystem.providers.configured', 'configured')}
          </SettingsBadge>
        </span>
      }
      description={t(
        'settings.piEcosystem.providers.description',
        'Read-only view of Pi provider credentials, models, and defaults. Secrets are never shown.'
      )}
      action={
        <Button type="button" variant="outline" size="sm" onClick={onReload}>
          <KeyRound className="size-3.5" />
          {t('settings.piEcosystem.providers.refresh', 'Refresh')}
        </Button>
      }
      wrapAction
    >
      <div className="space-y-4 py-3">
        <p className="pih-inner-light pih-light-edge relative rounded-md border border-border/60 bg-muted/20 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
          {t(
            'settings.piEcosystem.providers.signInGuidance',
            'Run pi and use /login or /logout to manage provider sign-in. Pi stores credentials in auth.json; environment variables (for example ANTHROPIC_API_KEY or OPENAI_API_KEY) work without a login.'
          )}
        </p>

        <div className="space-y-2">
          <SettingsSubsectionHeader
            title={t('settings.piEcosystem.providers.accountsTitle', 'Provider credentials')}
          />
          {catalog.providers.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              {t(
                'settings.piEcosystem.providers.none',
                'No provider credentials found. Sign in through Pi or set a provider API key in the environment.'
              )}
            </p>
          ) : (
            <ul className="pih-inner-light pih-light-edge relative divide-y divide-border/60 rounded-md border border-border/60">
              {catalog.providers.map((entry) => {
                const expiry =
                  entry.expiresAt !== undefined ? formatExpiry(entry.expiresAt, locale) : null
                return (
                  <li key={entry.provider} className="flex flex-wrap items-center gap-2 px-3 py-2">
                    <ShieldCheck className="size-3.5 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 truncate font-mono text-xs">{entry.provider}</span>
                    <SettingsBadge tone={providerStatusTone(entry)}>
                      {entry.configured
                        ? t('settings.piEcosystem.providers.configuredBadge', 'Configured')
                        : t('settings.piEcosystem.providers.unconfiguredBadge', 'No credentials')}
                    </SettingsBadge>
                    <span className="text-2xs text-muted-foreground">
                      {authTypeLabel(entry, t)} ·{' '}
                      {t('settings.piEcosystem.providers.source', 'source: {{source}}', {
                        source: entry.source
                      })}
                    </span>
                    {expiry ? (
                      <span className="ml-auto text-2xs text-muted-foreground">
                        {t('settings.piEcosystem.providers.expires', 'expires {{when}}', {
                          when: expiry
                        })}
                      </span>
                    ) : null}
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div className="space-y-2">
          <SettingsSubsectionHeader
            title={t('settings.piEcosystem.providers.configTitle', 'Pi configuration files')}
          />
          <div className="pih-inner-light pih-light-edge relative divide-y divide-border/60 rounded-md border border-border/60 px-3">
            <SettingsFileStatus
              label="auth.json"
              path={catalog.auth.path}
              exists={catalog.auth.exists}
              valid={catalog.auth.valid}
              error={catalog.auth.error}
            />
            <SettingsFileStatus
              label="models.json"
              path={catalog.models.path}
              exists={catalog.models.exists}
              valid={catalog.models.valid}
              error={catalog.models.error}
            />
            <SettingsFileStatus
              label="settings.json"
              path={catalog.settings.path}
              exists={catalog.settings.exists}
              valid={catalog.settings.valid}
              error={catalog.settings.error}
            />
            {catalog.projectSettings ? (
              <SettingsFileStatus
                label={t('settings.piEcosystem.projectSettings', 'Workspace .pi/settings.json')}
                path={catalog.projectSettings.path}
                exists={catalog.projectSettings.exists}
                valid={catalog.projectSettings.valid}
                error={catalog.projectSettings.error}
              />
            ) : null}
          </div>
        </div>

        {catalog.models.providers.length > 0 ? (
          <div className="space-y-2">
            <SettingsSubsectionHeader
              title={t(
                'settings.piEcosystem.providers.modelsJsonTitle',
                'Custom providers in models.json'
              )}
            />
            <ul className="pih-inner-light pih-light-edge relative divide-y divide-border/60 rounded-md border border-border/60">
              {catalog.models.providers.map((provider) => (
                <li
                  key={provider.id}
                  className="flex flex-wrap items-center gap-2 px-3 py-2 text-xs"
                >
                  <ServerCog className="size-3.5 shrink-0 text-muted-foreground" />
                  <span className="font-mono">{provider.id}</span>
                  <span className="text-muted-foreground">
                    {provider.modelCount} {t('settings.piEcosystem.providers.models', 'models')}
                  </span>
                  {provider.api ? <SettingsBadge tone="muted">{provider.api}</SettingsBadge> : null}
                  {provider.hasApiKey ? (
                    <SettingsBadge tone="muted">
                      {t('settings.piEcosystem.providers.hasApiKey', 'API key set')}
                    </SettingsBadge>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {catalog.models.models.length > 0 ? (
          <div className="space-y-2">
            <SettingsSubsectionHeader
              title={t('settings.piEcosystem.providers.modelsTitle', 'Configured models')}
            />
            <ul className="scrollbar-sleek max-h-64 space-y-1 overflow-y-auto rounded-md border border-border/60 p-2">
              {catalog.models.models.map((model) => (
                <li
                  key={`${model.provider}:${model.id}`}
                  className="flex flex-wrap items-center gap-2 text-xs"
                >
                  <span className="font-mono">{model.provider}</span>
                  <span aria-hidden className="text-muted-foreground">
                    /
                  </span>
                  <span className="min-w-0 truncate">{model.name ?? model.id}</span>
                  {model.reasoning ? (
                    <SettingsBadge tone="muted">
                      {t('settings.piEcosystem.providers.reasoning', 'reasoning')}
                    </SettingsBadge>
                  ) : null}
                </li>
              ))}
            </ul>
            {catalog.models.truncated ? (
              <p className="text-2xs text-muted-foreground">
                {t(
                  'settings.piEcosystem.providers.modelsTruncated',
                  'Showing the first {{count}} models.',
                  { count: catalog.models.models.length }
                )}
              </p>
            ) : null}
          </div>
        ) : null}

        {catalog.settings.valid && catalog.settings.exists ? (
          <p className="text-2xs text-muted-foreground">
            {t('settings.piEcosystem.providers.defaults', 'Defaults:')}{' '}
            {[
              catalog.settings.defaultProvider &&
                t('settings.piEcosystem.providers.defaultProvider', 'provider {{provider}}', {
                  provider: catalog.settings.defaultProvider
                }),
              catalog.settings.defaultModel &&
                t('settings.piEcosystem.providers.defaultModel', 'model {{model}}', {
                  model: catalog.settings.defaultModel
                }),
              catalog.settings.defaultThinkingLevel &&
                t('settings.piEcosystem.providers.defaultThinking', 'thinking {{level}}', {
                  level: catalog.settings.defaultThinkingLevel
                }),
              catalog.settings.theme &&
                t('settings.piEcosystem.providers.defaultTheme', 'theme {{theme}}', {
                  theme: catalog.settings.theme
                })
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        ) : null}
      </div>
    </SettingsGroup>
  )
}
