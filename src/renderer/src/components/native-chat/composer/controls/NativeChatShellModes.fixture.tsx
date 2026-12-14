import { defineFixture } from '../../../../component-fixtures/component-fixture'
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
      <NativeChatShellResultRow result={result} running={false} onDismiss={() => {}} />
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
        onDismiss={() => {}}
      />
    </div>
  )
})
