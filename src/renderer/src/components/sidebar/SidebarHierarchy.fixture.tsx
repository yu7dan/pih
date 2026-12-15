import { defineFixture } from '../../component-fixtures/component-fixture'
import { stubBots } from '../../component-fixtures/fixture-bots'
import { applyPihTheme, type PihThemeId } from '@/app-shell/appearance/pih-theme'
import { applyDocumentTheme } from '@/app-shell/appearance/document-theme'
import { makeFolderWorkspace } from '@/store/folder-workspaces/folder-workspace.test-fixture'
import type { Bot } from '../../../../shared/bot-types'
import { mascotAvatar, type BotMascotId } from '../../../../shared/bot-avatar'
import { SidebarBotsSection } from '../bots/SidebarBotsSection'
import { SidebarBotsSplit, SidebarProjectsListSlot } from './SidebarBotsSplit'
import { SidebarContentViewport } from './SidebarContentViewport'
import SidebarHeader from './chrome/SidebarHeader'
import { SidebarAdvancedSection } from './chrome/SidebarAdvancedSection'
import { ConfirmationDialogProvider } from '../dismiss/confirmation/confirmation-dialog'

function bot(id: string, name: string, mascot: BotMascotId, sidebarOrder: number): Bot {
  return {
    id,
    name,
    hostId: 'local',
    folder: id,
    folderWorkspaceId: `fw-${id}`,
    agent: 'pi',
    avatar: mascotAvatar(mascot),
    paused: false,
    notifications: { needsPermission: true, taskComplete: true, couldNotFinish: true },
    members: [],
    slack: null,
    linear: null,
    github: null,
    chatSessionId: `chat-${id}`,
    sidebarOrder,
    createdAt: 1,
    updatedAt: 1
  }
}

const BOTS = [bot('disk', 'Disk Space', 'D1', 0), bot('triage', 'Triage bot', 'K2', 1)]

function ProjectRows(): React.JSX.Element {
  return (
    <div className="p-1">
      {['pih-desktop', 'pih-docs', 'pih-mobile'].map((name) => (
        <div
          key={name}
          className="my-0.5 rounded-md bg-worktree-sidebar-accent px-2 py-1.5 text-xs text-worktree-sidebar-foreground"
        >
          {name}
        </div>
      ))}
      <p className="px-2 py-1.5 text-[11px] text-worktree-sidebar-foreground/55">
        Main Pi session open in pih-desktop
      </p>
    </div>
  )
}

function SidebarFrame(): React.JSX.Element {
  return (
    <div
      className="flex flex-col bg-worktree-sidebar text-worktree-sidebar-foreground"
      style={{ height: 520 }}
    >
      <SidebarContentViewport>
        <SidebarAdvancedSection />
        <SidebarHeader collapsible onWorkspaceBoardMenuOpenChange={() => {}} />
        <SidebarProjectsListSlot botsShown>
          <ProjectRows />
        </SidebarProjectsListSlot>
        <SidebarBotsSplit projectsFirst>
          <SidebarBotsSection onOpenBot={() => {}} />
        </SidebarBotsSplit>
      </SidebarContentViewport>
    </div>
  )
}

const store = {
  sidebarBotsHeight: 140,
  folderWorkspaces: BOTS.map((owner) =>
    makeFolderWorkspace({
      id: owner.folderWorkspaceId,
      projectGroupId: 'assistants',
      name: owner.name,
      folderPath: `/home/me/.pih/assistants/${owner.folder}`
    })
  ),
  detectedAgentIds: ['pi'],
  isDetectingAgents: false
}

function renderSidebar(): React.JSX.Element {
  return (
    <ConfirmationDialogProvider>
      <SidebarFrame />
    </ConfirmationDialogProvider>
  )
}

export const sidebarAdvancedCollapsed = defineFixture({
  width: 300,
  store,
  setup: () => stubBots(BOTS),
  render: renderSidebar
})

export const sidebarAdvancedExpanded = defineFixture({
  width: 300,
  store,
  setup: () => stubBots(BOTS),
  render: renderSidebar,
  interact: (frame) => {
    frame.querySelector<HTMLButtonElement>('[data-sidebar-advanced-trigger]')?.click()
  }
})

export const sidebarAdvancedPrismObsidian = defineFixture({
  width: 300,
  store,
  setup: () => {
    stubBots(BOTS)
    applyPihTheme('obsidian-dark', { dark: true })
  },
  render: renderSidebar,
  interact: (frame) => {
    frame.querySelector<HTMLButtonElement>('[data-sidebar-advanced-trigger]')?.click()
  }
})

export const sidebarAdvancedPrismDaylight = defineFixture({
  width: 300,
  store,
  setup: () => {
    stubBots(BOTS)
    applyPihTheme('daylight-crystal', { dark: false })
  },
  render: renderSidebar,
  interact: (frame) => {
    frame.querySelector<HTMLButtonElement>('[data-sidebar-advanced-trigger]')?.click()
  }
})

type SidebarOpticalTheme =
  | 'monochrome-light'
  | 'monochrome-dark'
  | 'obsidian-dark'
  | 'daylight-crystal'
  | 'warm-alabaster'

function sidebarOpticalFixture(theme: SidebarOpticalTheme) {
  const dark = theme === 'monochrome-dark' || theme === 'obsidian-dark'
  const id: PihThemeId =
    theme === 'monochrome-light' || theme === 'monochrome-dark' ? 'monochrome' : theme
  return defineFixture({
    width: 300,
    store,
    setup: () => {
      stubBots(BOTS)
      applyDocumentTheme(dark ? 'dark' : 'light')
      applyPihTheme(id, { dark })
    },
    render: renderSidebar,
    interact: (frame) => {
      frame.querySelector<HTMLButtonElement>('[data-sidebar-advanced-trigger]')?.click()
    }
  })
}

export const sidebarOpticsMonochromeLight = sidebarOpticalFixture('monochrome-light')
export const sidebarOpticsMonochromeDark = sidebarOpticalFixture('monochrome-dark')
export const sidebarOpticsObsidianDark = sidebarOpticalFixture('obsidian-dark')
export const sidebarOpticsDaylightCrystal = sidebarOpticalFixture('daylight-crystal')
export const sidebarOpticsWarmAlabaster = sidebarOpticalFixture('warm-alabaster')
