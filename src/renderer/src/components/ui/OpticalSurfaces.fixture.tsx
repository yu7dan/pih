import { CommandDialog, CommandGroup, CommandInput, CommandItem, CommandList } from './command'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from './dialog'
import { Button } from './button'
import { Input } from './input'
import { defineFixture } from '../../component-fixtures/component-fixture'
import { applyPihTheme } from '@/app-shell/appearance/pih-theme'
import { applyDocumentTheme } from '@/app-shell/appearance/document-theme'
import type { PihThemeId } from '@/app-shell/appearance/pih-theme'

type OpticalTheme =
  | 'monochrome-light'
  | 'monochrome-dark'
  | 'obsidian-dark'
  | 'daylight-crystal'
  | 'warm-alabaster'

function applyTheme(theme: OpticalTheme): void {
  const dark = theme === 'monochrome-dark' || theme === 'obsidian-dark'
  const id: PihThemeId =
    theme === 'monochrome-light' || theme === 'monochrome-dark' ? 'monochrome' : theme
  applyDocumentTheme(dark ? 'dark' : 'light')
  applyPihTheme(id, { dark })
}

function SurfaceScene(): React.JSX.Element {
  return (
    <div className="min-h-[520px] bg-background p-6 text-foreground">
      <div className="mx-auto w-[620px] rounded-xl border border-border bg-card p-4 shadow-sm">
        <p className="text-sm font-medium">Default surfaces</p>
        <div className="mt-3 flex items-center gap-2">
          <Input className="w-56" placeholder="Search Pi settings" defaultValue="Optical" />
          <Button>Create session</Button>
          <Button variant="outline">Inspect</Button>
        </div>
      </div>
    </div>
  )
}

function dialogFixture(theme: OpticalTheme) {
  return defineFixture({
    width: 760,
    setup: () => applyTheme(theme),
    render: () => (
      <>
        <SurfaceScene />
        <Dialog open>
          <DialogContent size="form">
            <DialogHeader>
              <DialogTitle>Confirm optical surface</DialogTitle>
              <DialogDescription>
                Dialogs render as frosted glass with a rim and light edge in every palette.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline">Cancel</Button>
              <Button>Open</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </>
    )
  })
}

function paletteFixture(theme: OpticalTheme) {
  return defineFixture({
    width: 900,
    setup: () => applyTheme(theme),
    render: () => (
      <>
        <SurfaceScene />
        <CommandDialog
          open
          title="Command palette"
          description="Search Pi commands"
          surface="palette"
        >
          <CommandInput placeholder="Search Pi, workspaces and commands" />
          <CommandList>
            <CommandGroup heading="Recent Pi chats">
              <CommandItem>Alpha chat</CommandItem>
              <CommandItem>Notification center design doc</CommandItem>
              <CommandItem>app.ts · src/app.ts</CommandItem>
            </CommandGroup>
            <CommandGroup heading="Recent workspaces">
              <CommandItem>Alpha workspace · demo/alpha-workspace</CommandItem>
              <CommandItem>Billing cleanup · demo/billing-cleanup</CommandItem>
            </CommandGroup>
          </CommandList>
        </CommandDialog>
      </>
    )
  })
}

export const dialogMonochromeLight = dialogFixture('monochrome-light')
export const dialogMonochromeDark = dialogFixture('monochrome-dark')
export const dialogObsidianDark = dialogFixture('obsidian-dark')
export const dialogDaylightCrystal = dialogFixture('daylight-crystal')
export const dialogWarmAlabaster = dialogFixture('warm-alabaster')

export const paletteMonochromeLight = paletteFixture('monochrome-light')
export const paletteMonochromeDark = paletteFixture('monochrome-dark')
export const paletteObsidianDark = paletteFixture('obsidian-dark')
export const paletteDaylightCrystal = paletteFixture('daylight-crystal')
export const paletteWarmAlabaster = paletteFixture('warm-alabaster')
