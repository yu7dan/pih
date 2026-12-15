import { defineFixture } from '../../component-fixtures/component-fixture'
import { AmbientCanvas } from './AmbientCanvas'

export const standardMono = defineFixture({
  width: 640,
  render: () => (
    <div className="relative h-64 overflow-hidden rounded-xl border border-border bg-card">
      <AmbientCanvas still tier="standard" palette="mono" sessionState="idle" />
    </div>
  )
})

export const runningAura = defineFixture({
  width: 640,
  render: () => (
    <div className="relative h-64 overflow-hidden rounded-xl border border-border bg-card">
      <AmbientCanvas
        still
        tier="standard"
        palette="aura"
        sessionState="working"
        auraStyle="balanced"
      />
    </div>
  )
})

export const ultraPrism = defineFixture({
  width: 640,
  render: () => (
    <div className="relative h-64 overflow-hidden rounded-xl border border-border bg-card">
      <AmbientCanvas
        still
        tier="ultra"
        palette="prism"
        sessionState="needs-input"
        auraStyle="vivid"
      />
    </div>
  )
})
