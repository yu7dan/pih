import { FolderPlus, MessageSquare } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'

/** Pi-first welcome: one Pi engine, no multi-agent picker, and one primary workspace action. */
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
    <div className="space-y-5">
      <div className="rounded-xl border border-border bg-card p-4">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg border border-border bg-muted/50">
            <MessageSquare className="size-4 text-muted-foreground" aria-hidden="true" />
          </span>
          <div className="min-w-0 space-y-1">
            <p className="text-sm font-medium text-foreground">
              {t('components.onboarding.welcome.engineTitle', 'One conversation with Pi')}
            </p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {t(
                'components.onboarding.welcome.engineBody',
                'Pi is the default engine. Your workspace, artifacts, and shell command cards live beside one main Pi conversation. A real terminal stays available on demand.'
              )}
            </p>
          </div>
        </div>
      </div>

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
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-2"
              onClick={onAddProject}
            >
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
