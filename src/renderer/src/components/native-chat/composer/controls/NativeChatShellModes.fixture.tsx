import { defineFixture } from '../../../../component-fixtures/component-fixture'
import {
  OpticalFixtureFrame,
  applyOpticalFixtureTheme,
  type OpticalFixtureTheme
} from '../optical/native-chat-optical-fixture-frame'
import { NativeChatShellPill } from './NativeChatShellPill'
import { NativeChatShellResultRow } from './NativeChatShellResultRow'

const result = {
  command: 'ls -la src',
  output: 'drwxr-xr-x  renderer\n-rw-r--r--  package.json\n-rw-r--r--  tsconfig.json',
  exitCode: 0,
  ok: true
}

export const shellPill = defineFixture({
  width: 390,
  render: () => (
    <div className="native-chat-appearance bg-chat-composer-surface p-4">
      <NativeChatShellPill />
    </div>
  )
})

export const shellResultSuccess = defineFixture({
  width: 390,
  render: () => (
    <div className="native-chat-appearance bg-chat-pane p-4">
      <NativeChatShellResultRow
        result={result}
        running={false}
        durationMs={86}
        onDismiss={() => {}}
        onOpenTerminal={() => {}}
      />
    </div>
  )
})

export const shellResultRunning = defineFixture({
  width: 390,
  render: () => (
    <div className="native-chat-appearance bg-chat-pane p-4">
      <NativeChatShellResultRow
        result={{
          command: 'pnpm test composer',
          output: 'RUN v5.1.0\n',
          exitCode: null,
          ok: false
        }}
        running
        durationMs={1240}
        onDismiss={() => {}}
        onCancel={() => {}}
        onOpenTerminal={() => {}}
        terminalAction="switch"
      />
    </div>
  )
})

export const shellResultCancelled = defineFixture({
  width: 390,
  render: () => (
    <div className="native-chat-appearance bg-chat-pane p-4">
      <NativeChatShellResultRow
        result={{ command: 'pnpm dev', output: 'starting…\n', exitCode: 130, ok: false }}
        running={false}
        cancelled
        durationMs={2100}
        onDismiss={() => {}}
      />
    </div>
  )
})

export const shellResultFailed = defineFixture({
  width: 390,
  render: () => (
    <div className="native-chat-appearance bg-chat-pane p-4">
      <NativeChatShellResultRow
        result={{
          command: 'pnpm test missing',
          output: '',
          exitCode: 1,
          ok: false,
          error: 'Command "missing" not found'
        }}
        running={false}
        durationMs={340}
        onDismiss={() => {}}
      />
    </div>
  )
})

function shellThemeFixture(theme: OpticalFixtureTheme) {
  return defineFixture({
    width: 420,
    setup: () => applyOpticalFixtureTheme(theme),
    render: () => (
      <OpticalFixtureFrame theme={theme}>
        <div className="flex w-[380px] flex-col gap-2">
          <NativeChatShellResultRow
            result={result}
            running={false}
            durationMs={86}
            onDismiss={() => {}}
            onOpenTerminal={() => {}}
          />
          <NativeChatShellResultRow
            result={{
              command: 'pnpm test missing',
              output: '',
              exitCode: 1,
              ok: false,
              error: 'Command "missing" not found'
            }}
            running={false}
            durationMs={340}
            onDismiss={() => {}}
            onOpenTerminal={() => {}}
          />
        </div>
      </OpticalFixtureFrame>
    )
  })
}

export const monochromeDark = shellThemeFixture('monochrome-dark')
export const monochromeLight = shellThemeFixture('monochrome-light')
export const obsidianDark = shellThemeFixture('obsidian-dark')
export const warmCharcoal = shellThemeFixture('warm-charcoal')
export const daylightCrystal = shellThemeFixture('daylight-crystal')
export const warmAlabaster = shellThemeFixture('warm-alabaster')
