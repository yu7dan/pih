# Third-Party Notices

Pih is a **GPL-3.0-only** combined work. See [`LICENSE`](./LICENSE) for the full GNU General Public License v3.0 text and [`NOTICE`](./NOTICE) for the combined-work notices and required upstream clauses.

Pih is built on **Orca (MIT)** and adapts optical UI, theme, motion and companion components from **Obsidian Prism (GPL-3.0-only, RMvdesi)**. Pi is a separate upstream project hosted by Pih. The existing bundled third-party licenses under [`resources/licenses/`](./resources/licenses) (ripgrep, heic-to, emojibase-data, scowl, shadcn) are preserved unchanged.

## Orca (MIT) — Upstream Foundation

Pih is a derivative desktop application built on top of the MIT-licensed open-source **Orca (MIT)** codebase.

- **Project**: Orca (`stablyai/orca`)
- **Repository**: https://github.com/stablyai/orca
- **Upstream Snapshot Commit**: `decedf761654564b1912016e0bfb5ce8e4bd0e51`
- **Upstream Commit Date**: `2026-12-09T14:49:28+00:00`
- **License**: MIT License

### Upstream License Text

```text
MIT License

Copyright (c) 2026 Lovecast Inc.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### Upstream License Text — Pih Bootstrap

Pih itself is distributed under GPL-3.0-only as a combined work; Orca's MIT terms above remain preserved for Orca-derived code. Pih's original code and modifications are Copyright (c) 2026 Pih Contributors (https://github.com/yu7dan/pih).

## Obsidian Prism (GPL-3.0-only)

Pih Phase 2 adapts optical UI, theme, motion and companion components from **Obsidian Prism**.

- **Project**: Obsidian Prism (黑曜棱镜)
- **Author**: RMvdesi
- **Repository**: https://github.com/RMvdesi/obsidian-prism
- **Version inspected**: `1.1.0-beta.5`
- **Commit**: `41c40706f41fc8d17abb132ff6c3e167800d33c9`
- **License**: GNU General Public License v3.0 only (`GPL-3.0-only`)
- **Copyright**: Copyright (C) 2026 RMvdesi

Pih's combined distribution is licensed GPL-3.0-only; complete corresponding source is publicly available at https://github.com/yu7dan/pih. Pih preserves Obsidian Prism's `NOTICE` requirements, including copyleft/source availability, preservation of copyright and attribution notices, prominent modification marking with dates, and non-endorsement. Adapted files carry a `Ported from Obsidian Prism` header and are tracked in [`docs/PRISM_ORIGIN.md`](./docs/PRISM_ORIGIN.md). Settings → About shows equivalent attribution in Pih.

**Non-endorsement**: Pih is not an official Obsidian Prism release and is not endorsed or sponsored by RMvdesi or the Obsidian Prism project. The names "Obsidian Prism" and "RMvdesi" are used only to credit the upstream origin and required attribution.

**Non-affiliation / trademark disclaimer**: Obsidian Prism is an independent open-source project and is not affiliated with or endorsed by Google LLC. "Antigravity" and "Google" are trademarks or product names of Google LLC, referenced solely to describe compatibility.

### Absorbed & Unified Upstream Projects (MIT License — GPL-3.0 Compatible)

Obsidian Prism unifies, refactors, and builds upon components from the following MIT-licensed open-source repositories. Under the terms of the MIT License (which is upward-compatible with GPL-3.0), their original copyright notices and permission statements are preserved below.

#### `0DNANCY/agy-claude-style`

- **Repository**: https://github.com/0DNANCY/agy-claude-style
- **Copyright**: `Copyright (c) 2026 0DNANCY`
- **Original License**: MIT License
- **Scope in Obsidian Prism**: Optical UI theme foundation, 4-tier spring choreography base, WebGL2 horizon glow & character matrix ripple field, pixel mascot rig foundation, and zero-dependency bundle compiler.

#### `ATtacK030130/antigrative-dashboard` (`v0.9.1`)

- **Repository**: https://github.com/ATtacK030130/antigrative-dashboard
- **Upstream Baseline**: `v0.9.1`
- **Copyright**: `Copyright (c) 2026 AG Pulse contributors`
- **Original License**: MIT License (compatible with `GPL-3.0-only`)
- **Scope in Obsidian Prism**: Absorbed and adapted in `vendor/pulse-dashboard/` for telemetry/quota/usage panels and associated compatibility helpers.

#### `LLYSH-HANNARI/antigravity-Codex-Claude-effort-slider`

- **Repository**: https://github.com/LLYSH-HANNARI/antigravity-Codex-Claude-effort-slider
- **Copyright**: `Copyright (c) 2026 月上寒 (LLYSH-HANNARI)`
- **Original License**: MIT License (compatible with `GPL-3.0-only`)
- **Scope in Obsidian Prism**: Absorbed in `vendor/effort-slider/` for the interactive reasoning effort slider inside the model selector menu.

#### `yiheng8023/antigravity-chinese` (`v3.3.63`)

- **Repository**: https://github.com/yiheng8023/antigravity-chinese
- **Upstream Baseline**: `v3.3.63`
- **Copyright**: `Copyright (c) 2026 Antigravity Chinese Localization Contributors`
- **Original License**: MIT License (compatible with `GPL-3.0-only`)
- **Scope in Obsidian Prism**: Upstream `zh-CN` dictionary source and DOM translation matching pattern reference, re-architected into `vendor/host-i18n/`. Pih P0 does not vendor these host-i18n modules; the credit is preserved as an upstream Obsidian Prism component.

### Upstream Design Inspiration & Component Credits

- `Nwflower/dsh-claude-style` — https://github.com/Nwflower/dsh-claude-style — studio-style minimalist typography, clean composer framing, warm editorial surface aesthetics.
- `Microqian2th/dsh-codex-effort-slider` — https://github.com/Microqian2th/dsh-codex-effort-slider — starfield energy track, hysteresis detent snapping, continuous damped motion curves for reasoning effort controls.
- `mobius/dsh-performance-slider` — https://github.com/mobius/dsh-performance-slider — interactive performance tier slider concepts and responsive visual feedback patterns.
- `claudenoshujin/claude-web` — https://github.com/claudenoshujin/claude-web — Mascot Pile & Micro-Ecology Interaction Inspiration (clean-room implementation in Obsidian Prism; zero source code copied).
- `wp3171216237/dsh-TUI` — https://github.com/wp3171216237/dsh-TUI — `Copyright (c) 2026 chimney (@wp3171216237)`, MIT License — visual silhouette, cobalt-blue + white-belly palette and water-spout animation concept of the Deepy DeepSeek pixel whale mascot, adapted into Obsidian Prism's pixel grammar.

### Preserved Upstream MIT License Text

```text
MIT License

Copyright (c) 2026 0DNANCY (agy-claude-style)
Copyright (c) 2026 AG Pulse contributors (antigrative-dashboard)
Copyright (c) 2026 月上寒 / LLYSH-HANNARI (antigravity-Codex-Claude-effort-slider)
Copyright (c) 2026 Antigravity Chinese Localization Contributors (yiheng8023/antigravity-chinese)
Copyright (c) 2026 chimney / @wp3171216237 (dsh-TUI / Deepy mascot reference)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Pi Upstream

- **Project**: Pi (`earendil-works/pi`)
- **Repository**: https://github.com/earendil-works/pi
- **License**: Pi's own upstream license (applies to Pi itself, not to Pih's code)

Pih is a desktop host for Pi. Pih does not claim ownership of Pi and does not imply Pi is a Pih product or that Pih is an official Pi release. Attribution and links to Pi docs remain in Pih's Help/About surfaces and documentation.

## Bundled Third-Party Components

The existing bundled third-party licenses under [`resources/licenses/`](./resources/licenses) are preserved unchanged, including:

- `resources/licenses/ripgrep/**`
- `resources/licenses/heic-to/**`
- `resources/licenses/emojibase-data/**`
- `resources/licenses/scowl/**`
- `resources/licenses/shadcn/**`

Additional dependency licenses are recorded in the repository's lockfile and package metadata.
