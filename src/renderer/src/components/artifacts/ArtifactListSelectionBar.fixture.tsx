import { defineFixture } from '../../component-fixtures/component-fixture'
import { ArtifactListSelectionBar } from './ArtifactListSelectionBar'

export const selected = defineFixture({
  width: 420,
  render: () => (
    <div className="flex p-3">
      <ArtifactListSelectionBar
        count={3}
        deleteDisabled={false}
        onDelete={() => {}}
        onClear={() => {}}
      />
    </div>
  )
})

export const deleting = defineFixture({
  width: 420,
  render: () => (
    <div className="flex p-3">
      <ArtifactListSelectionBar count={3} deleteDisabled onDelete={() => {}} onClear={() => {}} />
    </div>
  )
})
