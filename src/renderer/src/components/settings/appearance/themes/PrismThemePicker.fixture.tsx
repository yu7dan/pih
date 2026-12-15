import { Check } from 'lucide-react'
import { getDefaultSettings } from '../../../../../../shared/orca-profiles/constants'
import { defineFixture } from '../../../../component-fixtures/component-fixture'
import type { PihThemeId } from '@/app-shell/appearance/pih-theme'
import { Button } from '../../../ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../../ui/card'
import { SwitchIndicator } from '../../../ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../../ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '../../../ui/toggle-group'
import { PrismThemePicker } from './PrismThemePicker'
import { SettingsGroup } from '../../section-layout/SettingsGroup'

const settings = getDefaultSettings('/home/fixture')

function MaterialSample(): React.JSX.Element {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button>Create session</Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="outline">Outline</Button>
        <Button variant="ghost">Ghost</Button>
        <Button variant="destructive">Delete</Button>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Pi session</CardTitle>
          <CardDescription>Card surface and text tokens in this palette.</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="chat">
            <TabsList size="sm">
              <TabsTrigger value="chat">Chat</TabsTrigger>
              <TabsTrigger value="files">Files</TabsTrigger>
              <TabsTrigger value="diff">Diff</TabsTrigger>
            </TabsList>
            <TabsContent value="chat">
              <p className="text-xs text-muted-foreground">
                Tabs track, active pill, and content inherit the theme tokens.
              </p>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
      <div className="flex flex-wrap items-center gap-4">
        <ToggleGroup type="single" variant="segmented-pill" defaultValue="subtle">
          <ToggleGroupItem value="off">Off</ToggleGroupItem>
          <ToggleGroupItem value="subtle">Subtle</ToggleGroupItem>
          <ToggleGroupItem value="standard">Standard</ToggleGroupItem>
        </ToggleGroup>
        <span className="flex items-center gap-2 text-xs text-muted-foreground">
          <SwitchIndicator checked />
          <SwitchIndicator checked={false} />
          Motion
        </span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="pih-smoked relative rounded-lg border p-3">
          <p className="text-xs font-medium text-foreground">Smoked surface</p>
          <p className="mt-0.5 text-xs text-muted-foreground">Solid panel material, no blur.</p>
        </div>
        <div className="relative overflow-hidden rounded-lg border border-border bg-accent/40 p-3">
          <div className="pih-glass pih-rim relative rounded-md border border-floating-border p-2.5 shadow-floating-glass">
            <p className="text-xs font-medium text-foreground">Frosted glass</p>
            <p className="mt-0.5 text-xs text-muted-foreground">Blur only on floating surfaces.</p>
          </div>
        </div>
      </div>
      <div className="pih-cut-crystal h-3 w-40 rounded-full" aria-label="Cut crystal sample" />
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Check className="size-3" aria-hidden /> Accent and light edges follow the palette.
      </p>
    </div>
  )
}

function themeFixture(id: PihThemeId, dark: boolean) {
  return defineFixture({
    width: 760,
    render: () => (
      <div
        data-pih-theme-scope
        data-pih-theme={id}
        className={`${dark ? 'dark' : 'light'} bg-background p-4 text-foreground`}
      >
        <SettingsGroup>
          <div className="space-y-4 py-2">
            <PrismThemePicker
              themePreference={id === 'monochrome' ? settings.theme : dark ? 'dark' : 'light'}
              applyTheme={() => {}}
              value={id}
            />
            <MaterialSample />
          </div>
        </SettingsGroup>
      </div>
    )
  })
}

export const monochrome = themeFixture('monochrome', true)

export const monochromeLight = themeFixture('monochrome', false)

export const obsidianDark = themeFixture('obsidian-dark', true)

export const warmCharcoal = themeFixture('warm-charcoal', true)

export const daylightCrystal = themeFixture('daylight-crystal', false)

export const warmAlabaster = themeFixture('warm-alabaster', false)
