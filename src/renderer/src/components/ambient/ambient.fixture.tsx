// Ported from Obsidian Prism (commit 41c40706, v1.1.0-beta.5, GPL-3.0-only, RMvdesi) — Modified for Pih on 2026-12-15
import { defineFixture } from '../../component-fixtures/component-fixture'
import { AmbientCanvas } from './AmbientCanvas'

export const defaultPrism = defineFixture({
  width: 640,
  render: () => (
    <div className="relative h-64 overflow-hidden rounded-xl border border-border bg-card">
      <AmbientCanvas still sessionState="idle" />
    </div>
  )
})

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
