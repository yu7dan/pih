import { MessageSquare, Palette, SquareTerminal } from 'lucide-react'
import { translate } from '@/i18n/i18n'
import { createLocalizedCatalog } from '@/i18n/localized-catalog'
import { useAppStore } from '@/store/index'
import type { CmdJQuickAction } from '@/components/cmd-j/quick-actions'
import { getWorkspaceScopedActionAvailability } from '@/components/cmd-j/quick-action-context'
import { launchPiChatInGroup } from '@/components/tab-bar/pi-first/launch-pi-chat'
import { openOrSwitchTerminalInGroup } from '@/components/terminal/tabs/on-demand/switch-to-terminal'
import {
  PIH_THEMES,
  applyPihTheme,
  getPihThemeSnapshot,
  pihThemeBase,
  setPihTheme
} from '@/app-shell/appearance/pih-theme'

/** Pi-first command palette actions replace the terminal-first quick actions from the base catalog. */
export const getPiFirstPaletteQuickActions = createLocalizedCatalog((): CmdJQuickAction[] => [
  {
    id: 'new-pi-chat',
    kind: 'action',
    title: translate('palette.actions.newPiChat', 'New Pi chat'),
    description: translate(
      'palette.actions.newPiChatDescription',
      'Start a Pi conversation in the active workspace.'
    ),
    icon: MessageSquare,
    verbKeywords: ['new pi chat', 'new pi', 'pi chat', 'new chat', 'start with pi', 'pi'],
    isAvailable: getWorkspaceScopedActionAvailability,
    run: async (ctx) => {
      const availability = getWorkspaceScopedActionAvailability(ctx)
      if (!availability.available) {
        return { status: 'unavailable', reason: availability.reason }
      }
      if (!ctx.activeWorktreeId) {
        return { status: 'unavailable', reason: 'no-active-workspace' }
      }
      const opened = launchPiChatInGroup({
        worktreeId: ctx.activeWorktreeId,
        ...(ctx.activeGroupId ? { groupId: ctx.activeGroupId } : {}),
        launchSource: 'workspace_jump_palette'
      })
      return opened ? { status: 'ok' } : { status: 'unavailable', reason: 'no-active-chat' }
    }
  },
  {
    id: 'open-terminal',
    kind: 'action',
    title: translate('palette.actions.openTerminal', 'Open terminal'),
    description: translate(
      'palette.actions.openTerminalDescription',
      'Open a real terminal tab in the active workspace (advanced).'
    ),
    icon: SquareTerminal,
    verbKeywords: [
      'open terminal',
      'open in terminal',
      'terminal',
      'shell',
      'new terminal',
      'real terminal'
    ],
    isAvailable: getWorkspaceScopedActionAvailability,
    run: async (ctx) => {
      const availability = getWorkspaceScopedActionAvailability(ctx)
      if (!availability.available || !ctx.activeWorktreeId) {
        return {
          status: 'unavailable',
          reason: availability.available ? 'no-active-workspace' : availability.reason
        }
      }
      await openOrSwitchTerminalInGroup(ctx.activeWorktreeId, ctx.activeGroupId ?? undefined)
      return { status: 'ok' }
    }
  },
  {
    id: 'switch-to-terminal',
    kind: 'action',
    title: translate('palette.actions.switchToTerminal', 'Switch to terminal'),
    description: translate(
      'palette.actions.switchToTerminalDescription',
      'Switch to the open terminal tab in this workspace.'
    ),
    icon: SquareTerminal,
    verbKeywords: ['switch to terminal', 'terminal tab', 'open terminal', 'terminal'],
    isAvailable: getWorkspaceScopedActionAvailability,
    run: async (ctx) => {
      const availability = getWorkspaceScopedActionAvailability(ctx)
      if (!availability.available || !ctx.activeWorktreeId) {
        return {
          status: 'unavailable',
          reason: availability.available ? 'no-active-workspace' : availability.reason
        }
      }
      await openOrSwitchTerminalInGroup(ctx.activeWorktreeId, ctx.activeGroupId ?? undefined)
      return { status: 'ok' }
    }
  },
  {
    id: 'switch-theme',
    kind: 'action',
    title: translate('palette.actions.switchTheme', 'Switch theme preset'),
    description: translate(
      'palette.actions.switchThemeDescription',
      'Cycle Pih Monochrome and the Prism theme presets.'
    ),
    icon: Palette,
    verbKeywords: ['theme', 'switch theme', 'appearance', 'prism', 'monochrome', 'dark', 'light'],
    isAvailable: () => ({ available: true }),
    run: async () => {
      const current = getPihThemeSnapshot()
      const index = PIH_THEMES.findIndex((theme) => theme.id === current)
      const next = PIH_THEMES[(index + 1) % PIH_THEMES.length]
      setPihTheme(next.id)
      const base = pihThemeBase(next.id)
      applyPihTheme(next.id, base === null ? undefined : { dark: base === 'dark' })
      await useAppStore.getState().updateSettings({ theme: base ?? 'system' })
      return { status: 'ok' }
    }
  }
])

/** Replace the base catalog's terminal-first action with the Pi-first action list. */
export function mergePiFirstPaletteActions(base: readonly CmdJQuickAction[]): CmdJQuickAction[] {
  return [
    ...getPiFirstPaletteQuickActions(),
    ...base.filter((action) => action.id !== 'new-terminal-tab')
  ]
}
