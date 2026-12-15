import { describe, expect, it } from 'vitest'
import {
  EFFORT_GLINT_ANCHORS,
  EFFORT_REDUCED_GLINT_INTENSITY,
  EFFORT_STARFIELD,
  effortGlintIntensityAt,
  effortGlintIntensities,
  effortOpticalEnergy,
  effortProximityFactor,
  effortStarOpacity
} from './native-chat-effort-optics'

describe('effort optical model', () => {
  it('maps Pi level indices to 0..1 energy and deterministic star visibility', () => {
    expect(effortOpticalEnergy(-1, 7)).toBe(0)
    expect(effortOpticalEnergy(0, 7)).toBe(0)
    expect(effortOpticalEnergy(3, 7)).toBe(0.5)
    expect(effortOpticalEnergy(6, 7)).toBe(1)
    expect(effortOpticalEnergy(0, 0)).toBe(0)
    // Fixed golden-ratio starfield: positions and brightness never depend on time or host state.
    expect(EFFORT_STARFIELD).toHaveLength(22)
    expect(EFFORT_STARFIELD.slice(0, 3).map((star) => [star.id, star.y, star.brightness])).toEqual([
      [0, 52, 0.64],
      [1, 84, 0.671],
      [2, 64, 0.703]
    ])
    expect(effortStarOpacity(EFFORT_STARFIELD[0], 0)).toBe(0)
    expect(effortStarOpacity(EFFORT_STARFIELD[0], 1)).toBe(0.64)
    expect(effortStarOpacity(EFFORT_STARFIELD[0], 0.5)).toBeLessThan(
      effortStarOpacity(EFFORT_STARFIELD[0], 1)
    )
  })

  it('keeps Prism glint anchors and lands reduced motion on their deterministic frame', () => {
    expect(EFFORT_GLINT_ANCHORS.map((anchor) => anchor.u)).toEqual([0.17, 0.41, 0.63, 0.83])
    expect(effortGlintIntensities(1, true)).toEqual([...EFFORT_REDUCED_GLINT_INTENSITY])
    expect(effortGlintIntensities(1, true)).toEqual([0, 0.42, 0.24, 0])
    expect(effortGlintIntensityAt(EFFORT_GLINT_ANCHORS[1], 0)).toBeCloseTo(0.016868, 6)
    expect(effortGlintIntensityAt(EFFORT_GLINT_ANCHORS[0], 1)).toBeCloseTo(0.013783, 6)
    for (const value of effortGlintIntensities(2.5, false)) {
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThanOrEqual(1)
    }
  })

  it('wakes the crystal fully inside its capsule and fades to zero past the radius', () => {
    expect(effortProximityFactor(100, 14, 200, 28)).toBe(1)
    expect(effortProximityFactor(-9999, 0, 200, 28)).toBe(0)
    // 14px half-height + 105px wake radius: anything past y = -120 is outside the wake.
    expect(effortProximityFactor(100, -140, 200, 28)).toBe(0)
    const near = effortProximityFactor(100, -40, 200, 28)
    const farther = effortProximityFactor(100, -90, 200, 28)
    expect(near).toBeGreaterThan(farther)
    expect(farther).toBeGreaterThan(0)
  })
})
