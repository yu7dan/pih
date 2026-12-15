import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { PIH_ATTRIBUTION, PIH_LICENSE_ID, PIH_TAGLINE_EN, PIH_TAGLINE_ZH } from './pih-legal'

const repoRoot = resolve(import.meta.dirname, '../../..')
const read = (relativePath: string): string => readFileSync(resolve(repoRoot, relativePath), 'utf8')

describe('Pih legal invariants', () => {
  it('ships the GPL-3.0-only combined license with Orca and Prism provenance', () => {
    const license = read('LICENSE')
    expect(license).toContain('GNU GENERAL PUBLIC LICENSE')
    expect(license).toContain('Version 3, 29 June 2007')
    expect(license).toContain('GPL-3.0-only')
    expect(license).toContain('Copyright (C) 2026 Pih Contributors')
    expect(license).toContain('Orca (MIT)')
    expect(license).toContain('Obsidian Prism (GPL-3.0-only)')
    expect(license).toContain('RMvdesi')
  })

  it('ships the required Obsidian Prism notice clauses, absorbed MIT notices and non-endorsement', () => {
    const notice = read('NOTICE')
    expect(notice).toContain('Obsidian Prism')
    expect(notice).toContain('RMvdesi')
    expect(notice).toContain('https://github.com/RMvdesi/obsidian-prism')
    expect(notice).toContain('GPL-3.0-only')
    expect(notice).toContain('complete corresponding source')
    expect(notice).toMatch(/modification marking/i)
    expect(notice).toMatch(/non-endorsement/i)
    expect(notice).toContain('0DNANCY/agy-claude-style')
    expect(notice).toContain('ATtacK030130/antigrative-dashboard')
    expect(notice).toContain('LLYSH-HANNARI/antigravity-Codex-Claude-effort-slider')
    expect(notice).toContain('yiheng8023/antigravity-chinese')
    expect(notice).toContain('Orca (MIT)')
    expect(notice).toContain('Pi')
    expect(notice).toContain('not an official Obsidian Prism release')
  })

  it('preserves Orca (MIT) attribution and adds Prism, absorbed MIT, Pi and bundled licenses', () => {
    const notices = read('THIRD_PARTY_NOTICES.md')
    expect(notices).toContain('Orca (MIT)')
    expect(notices).toContain('stablyai/orca')
    expect(notices).toContain('decedf761654564b1912016e0bfb5ce8e4bd0e51')
    expect(notices).toContain('MIT License')
    expect(notices).toContain('Obsidian Prism (GPL-3.0-only)')
    expect(notices).toContain('RMvdesi')
    expect(notices).toContain('41c40706f41fc8d17abb132ff6c3e167800d33c9')
    expect(notices).toContain('0DNANCY/agy-claude-style')
    expect(notices).toContain('ATtacK030130/antigrative-dashboard')
    expect(notices).toContain('LLYSH-HANNARI/antigravity-Codex-Claude-effort-slider')
    expect(notices).toContain('yiheng8023/antigravity-chinese')
    expect(notices).toContain('earendil-works/pi')
    expect(notices).toContain('resources/licenses/')
  })

  it('keeps the Prism origin manifest template', () => {
    const origin = read('docs/PRISM_ORIGIN.md')
    expect(origin).toContain('Ported from Obsidian Prism')
    expect(origin).toContain('Copyright (C) 2026 RMvdesi')
    expect(origin).toContain('GPL-3.0-only')
    expect(origin).toContain('41c40706f41fc8d17abb132ff6c3e167800d33c9')
    expect(origin).toContain('Modification date')
  })

  it('keeps the README Attribution & License section and package metadata', () => {
    const readme = read('README.md')
    expect(readme).toContain('## Attribution & License')
    expect(readme).toContain('Orca (MIT)')
    expect(readme).toContain('Obsidian Prism (GPL-3.0-only)')
    expect(readme).toContain('https://github.com/earendil-works/pi')
    expect(readme).toContain('THIRD_PARTY_NOTICES.md')
    expect(readme).toContain('LICENSE')
    expect(readme).toContain('NOTICE')
    expect(readme).not.toContain(
      '## License\n\nOrca is free and open source under the [MIT License]'
    )

    const pkg = JSON.parse(read('package.json')) as {
      version: string
      description: string
      license: string
    }
    expect(pkg.version).toBe('0.0.1')
    expect(pkg.license).toBe(PIH_LICENSE_ID)
    expect(pkg.description).toBe("Pih — Pi's native desktop")
  })

  it('exposes the canonical tagline and attribution constants to in-product About', () => {
    expect(PIH_TAGLINE_EN).toBe("Pi's native desktop")
    expect(PIH_TAGLINE_ZH).toBe('Pi 的原生桌面端')
    expect(PIH_ATTRIBUTION.orca).toContain('Orca (MIT)')
    expect(PIH_ATTRIBUTION.prism).toContain('Obsidian Prism (GPL-3.0-only)')
    expect(PIH_ATTRIBUTION.prism).toContain('RMvdesi')
    expect(PIH_ATTRIBUTION.prismNonEndorsement).toContain('not an official Obsidian Prism release')
  })
})
