# Pih Phase 2.1 — default Prism optics screenshots

Generated on 2026-12-16 from the `yu7dan/pih-phase21-r2` branch with hidden renders only
(`ORCA_BACKGROUND_LAUNCH=1`).

## Fixture matrix (`pnpm fixtures:shot <id>`)

Each surface is captured in the five required palettes: `monochrome-light`, `monochrome-dark`,
`obsidian-dark`, `daylight-crystal`, `warm-alabaster`.

| Surface                                                                   | Fixture ids                                                  |
| ------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Composer (vial, inline crystal effort slider, frosted card, model picker) | `native-chat/composer/NativeChatComposerOptics:<theme>`      |
| Chat stream (bubbles, code block, transcript card, shell card)            | `native-chat/messages/rows/NativeChatStreamOptics:<theme>`   |
| Shell command card                                                        | `native-chat/composer/controls/NativeChatShellModes:<theme>` |
| Sidebar                                                                   | `sidebar/SidebarHierarchy:sidebarOptics<Theme>`              |
| Tab strip                                                                 | `tab-bar/TabBar:optics<Theme>`                               |
| Settings material cards + theme picker                                    | `settings/appearance/themes/PrismThemePicker:<theme>`        |
| Dialog                                                                    | `ui/OpticalSurfaces:dialog<Theme>`                           |
| Command palette                                                           | `ui/OpticalSurfaces:palette<Theme>`                          |

## Hidden CDP app matrix

Captured with `node config/scripts/design-qa/cdp-hidden-screenshots.mjs --build --theme
monochrome-light,monochrome-dark,obsidian-dark,daylight-crystal,warm-alabaster`.

- `cdp-workspace-shell.<theme>.png` — default shell, sidebar, tabs, app rail, ambient backdrop, companion corner.
- `cdp-pi-chat.<theme>.png` — chat transcript + frosted composer + inline effort slider + context vial.
- `cdp-command-palette.<theme>.png` — command palette glass surface over the app shell.
- `cdp-settings-appearance.<theme>.png` — settings card material and theme presets.
