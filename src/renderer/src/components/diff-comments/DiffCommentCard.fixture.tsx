import { defineFixture } from '../../component-fixtures/component-fixture'
import { DiffCommentCard } from './DiffCommentCard'

export const note = defineFixture({
  width: 420,
  render: () => (
    <div className="bg-background p-4">
      <DiffCommentCard
        lineNumber={42}
        body="Tighten this guard so an empty selection leaves the previous value untouched."
        sentAt={Date.now()}
        author="Reviewer"
        onDelete={() => {}}
        onSubmitEdit={async () => true}
      />
    </div>
  )
})

export const editing = defineFixture({
  width: 420,
  render: () => (
    <div className="bg-background p-4">
      <DiffCommentCard
        lineNumber={42}
        body="Tighten this guard so an empty selection leaves the previous value untouched."
        author="Reviewer"
        onDelete={() => {}}
        onSubmitEdit={async () => true}
      />
    </div>
  ),
  interact: (frame) =>
    frame.querySelector<HTMLButtonElement>('button[aria-label="Edit note"]')?.click()
})
