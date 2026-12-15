import type React from 'react'
import { AlertTriangle, FolderOpen, FolderSearch } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslate, type Translate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import type {
  PiEcosystemResourceGroup,
  PiEcosystemResourceKind
} from '../../../../../shared/rpc-contract/pi-ecosystem/pi-ecosystem-types'
import { SettingsBadge } from '../form-controls/SettingsFormControls'
import { SettingsGroup } from '../section-layout/SettingsGroup'

type KindCopy = { title: string; empty: string; hint: string }

function getKindCopy(kind: PiEcosystemResourceKind, t: Translate): KindCopy {
  switch (kind) {
    case 'skill':
      return {
        title: t('settings.piEcosystem.skill.title', 'Skills'),
        empty: t('settings.piEcosystem.skill.empty', 'No skills found yet.'),
        hint: t(
          'settings.piEcosystem.skill.hint',
          'Add a folder with SKILL.md under skills/ to teach Pi reusable workflows.'
        )
      }
    case 'extension':
      return {
        title: t('settings.piEcosystem.extension.title', 'Extensions'),
        empty: t('settings.piEcosystem.extension.empty', 'No extensions found yet.'),
        hint: t(
          'settings.piEcosystem.extension.hint',
          'Add .ts or .js files (or a folder with index.ts) under extensions/.'
        )
      }
    case 'prompt':
      return {
        title: t('settings.piEcosystem.prompt.title', 'Prompt Templates'),
        empty: t('settings.piEcosystem.prompt.empty', 'No prompt templates found yet.'),
        hint: t(
          'settings.piEcosystem.prompt.hint',
          'Add Markdown files under prompts/ to expose reusable slash commands.'
        )
      }
    case 'theme':
      return {
        title: t('settings.piEcosystem.theme.title', 'Themes'),
        empty: t('settings.piEcosystem.theme.empty', 'No custom themes found yet.'),
        hint: t(
          'settings.piEcosystem.theme.hint',
          'Add theme JSON files under themes/. Pi picks themes up on its next launch or /reload.'
        )
      }
  }
}

function scopeLabel(scope: 'user' | 'project', t: Translate): string {
  return scope === 'user'
    ? t('settings.piEcosystem.scope.user', 'User')
    : t('settings.piEcosystem.scope.project', 'Workspace')
}

function ResourceGroup({
  group,
  kind,
  onOpenFolder
}: {
  group: PiEcosystemResourceGroup
  kind: PiEcosystemResourceKind
  onOpenFolder: (scope: 'user' | 'project', kind: PiEcosystemResourceKind) => void
}): React.JSX.Element {
  const t = useTranslate()
  const copy = getKindCopy(kind, t)
  return (
    <div data-settings-row="" className="space-y-2 py-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium">{scopeLabel(group.scope, t)}</span>
            <SettingsBadge tone="muted">
              {group.resources.length} {t('settings.piEcosystem.resourceCount', 'items')}
            </SettingsBadge>
            {!group.exists ? (
              <SettingsBadge tone="muted">
                {t('settings.piEcosystem.folderMissing', 'Not created yet')}
              </SettingsBadge>
            ) : null}
          </div>
          <p className="truncate font-mono text-2xs text-muted-foreground" title={group.directory}>
            {group.directory}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!group.directory}
          onClick={() => onOpenFolder(group.scope, kind)}
        >
          <FolderOpen className="size-3.5" />
          {t('settings.piEcosystem.openFolder', 'Open folder')}
        </Button>
      </div>

      {group.error ? (
        <p className="flex items-start gap-1.5 text-xs text-destructive">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
          {group.error}
        </p>
      ) : group.resources.length === 0 ? (
        <p className="text-xs text-muted-foreground">{copy.empty}</p>
      ) : (
        <ul className="space-y-1.5">
          {group.resources.map((resource) => (
            <li
              key={resource.id}
              className="pih-inner-light pih-light-edge relative rounded-md border border-border/60 bg-background/40 px-3 py-2"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="min-w-0 truncate text-xs font-medium">{resource.name}</span>
                {resource.format ? (
                  <SettingsBadge tone="muted">{resource.format}</SettingsBadge>
                ) : null}
                {resource.warnings?.length ? (
                  <SettingsBadge tone="accent">
                    <AlertTriangle className="mr-1 size-3" />
                    {t('settings.piEcosystem.needsAttention', 'Check file')}
                  </SettingsBadge>
                ) : null}
                <span className="ml-auto truncate font-mono text-2xs text-muted-foreground">
                  {resource.relativePath}
                </span>
              </div>
              {resource.description ? (
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {resource.description}
                </p>
              ) : null}
              {resource.warnings?.length ? (
                <ul className="mt-1 space-y-0.5 text-2xs text-muted-foreground">
                  {resource.warnings.map((warning) => (
                    <li key={warning}>• {warning}</li>
                  ))}
                </ul>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function PiEcosystemResourceSection({
  kind,
  groups,
  loading,
  onOpenFolder
}: {
  kind: PiEcosystemResourceKind
  groups: readonly PiEcosystemResourceGroup[]
  loading: boolean
  onOpenFolder: (scope: 'user' | 'project', kind: PiEcosystemResourceKind) => void
}): React.JSX.Element | null {
  const t = useTranslate()
  const copy = getKindCopy(kind, t)
  if (groups.length === 0) {
    return null
  }
  const total = groups.reduce((count, group) => count + group.resources.length, 0)
  const title = copy.title
  const hint = copy.hint
  return (
    <SettingsGroup
      id={`pi-ecosystem-${kind}`}
      title={
        <span className="flex flex-wrap items-center gap-2">
          {title}
          <SettingsBadge tone={total > 0 ? 'accent' : 'muted'}>{total}</SettingsBadge>
        </span>
      }
      description={hint}
      wrapAction
    >
      {groups.map((group) => (
        <ResourceGroup
          key={`${group.scope}:${group.directory}`}
          group={group}
          kind={kind}
          onOpenFolder={onOpenFolder}
        />
      ))}
      {groups.every((group) => !group.exists) ? (
        <p
          className={cn(
            'flex items-start gap-2 py-3 text-xs text-muted-foreground',
            loading && 'opacity-60'
          )}
        >
          <FolderSearch className="mt-0.5 size-3.5 shrink-0" />
          {t(
            'settings.piEcosystem.emptyFolders',
            'Pi resource folders will be created as soon as you add files or open one from here.'
          )}
        </p>
      ) : null}
    </SettingsGroup>
  )
}
