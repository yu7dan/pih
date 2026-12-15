import { FolderPlus, GitCompare, MessageSquare, SquareTerminal } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'

function WelcomeValueRow({
  icon: Icon,
  title,
  body
}: {
  icon: LucideIcon
  title: string
  body: string
}): React.JSX.Element {
  return (
    <li className="flex items-start gap-3 px-4 py-3.5">
      <span className="pih-light-edge relative mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg border border-border bg-muted/40">
        <Icon className="size-4 text-foreground/80" aria-hidden="true" />
      </span>
      <div className="min-w-0 space-y-0.5">
        <p className="text-sm font-medium text-foreground">{title}</p>
        <p className="text-xs leading-relaxed text-muted-foreground">{body}</p>
      </div>
    </li>
  )
}

/** Pi-first welcome: what working with Pi feels like, then one primary workspace action. */
export function WelcomeStep({
  hasSelectedWorkspace,
  workspaceName,
  onAddProject
}: {
  hasSelectedWorkspace: boolean
  workspaceName?: string | null
  onAddProject: () => void
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <div className="space-y-6">
      <ul className="pih-rim relative divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
        <WelcomeValueRow
          icon={MessageSquare}
          title={t('components.onboarding.welcome.engineTitle', 'Talk to Pi')}
          body={t(
            'components.onboarding.welcome.engineBody',
            'Ask, steer mid-run, or queue a follow-up. Pi reads and edits your workspace.'
          )}
        />
        <WelcomeValueRow
          icon={GitCompare}
          title={t('components.onboarding.welcome.reviewTitle', 'Review every change')}
          body={t(
            'components.onboarding.welcome.reviewBody',
            'Diffs, files, and the session tree sit beside the chat. Fork or rewind any turn.'
          )}
        />
        <WelcomeValueRow
          icon={SquareTerminal}
          title={t('components.onboarding.welcome.shellTitle', 'Commands as cards')}
          body={t(
            'components.onboarding.welcome.shellBody',
            'Shell runs show output and exit codes inline. A real terminal is one shortcut away.'
          )}
        />
      </ul>

      <section className="space-y-2.5">
        <h2 className="text-sm font-medium text-foreground">
          {t('components.onboarding.welcome.workspaceTitle', 'Workspace')}
        </h2>
        {hasSelectedWorkspace ? (
          <p className="text-xs leading-relaxed text-muted-foreground">
            {workspaceName
              ? t(
                  'components.onboarding.welcome.workspaceReady',
                  'Pi will open in {{workspace}} when you finish.',
                  { workspace: workspaceName }
                )
              : t(
                  'components.onboarding.welcome.workspaceReadyGeneric',
                  'Pi will open in your selected workspace when you finish.'
                )}
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" variant="outline" size="sm" onClick={onAddProject}>
              <FolderPlus className="size-3.5" />
              {t('components.onboarding.welcome.addProject', 'Add your first project')}
            </Button>
            <p className="text-xs text-muted-foreground">
              {t(
                'components.onboarding.welcome.addProjectHint',
                'You can add more projects later from the sidebar.'
              )}
            </p>
          </div>
        )}
      </section>
    </div>
  )
}
