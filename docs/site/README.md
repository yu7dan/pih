# Pih docs site

Product documentation for **Pih — Pi's native desktop**, served under `/docs` by a self-contained Next.js + Fumadocs app. Content lives in `content/docs/**` as MDX; the site chrome is Pih-specific (no marketing zone or external community links).

This package is intentionally **not** a root monorepo workspace member, so installing the Electron app does not pull Next/fumadocs.

## Local development

Use Node.js 24 and the pnpm version pinned in `package.json`.

```bash
cd docs/site
pnpm install
pnpm dev
```

Open [http://localhost:3004/docs](http://localhost:3004/docs).

## Checks

Run from this directory:

```bash
pnpm check:media   # media budget and referenced /docs media exist
pnpm check:seo     # unique titles/descriptions + internal /docs links
pnpm lint          # oxlint
pnpm exec tsc --noEmit --incremental false
pnpm build         # production Next.js build
```

`pnpm check` runs the media, SEO, lint, and typecheck checks together.

## Documentation map

The Pih docs are organized Pi-first:

- **Start Here:** What is Pih?, Install, Start with Pi.
- **Pi:** Pi in Pih, Pi conversation, Shell command cards, Session tree.
- **Workspaces & Artifacts:** overview, Worktrees, Tabs/panes/splits, Files/editor/source control, Artifacts/diffs/previews.
- **Review:** overview, Diff viewer, Annotate a diff, Commit/push/pull requests.
- **Assistants & Automation:** Assistants and items, Automations, Multi-task collaboration.
- **Ecosystem & Compute:** overview, Pi Ecosystem and providers, Settings, Pih CLI, Remote hosts and servers, Mobile (later).
- **Help:** Troubleshooting/FAQ, Attribution and license.

The Orca-era pages for removed agents (Claude Code, Codex, Cursor CLI, Antigravity, etc.), cloud VMs, the Orca CLI, Orca Bots, and the old terminal-first onboarding model were removed in this rewrite. The old pages remain available in git history; nothing links to them, and `next.config.ts` redirects the main legacy paths (`/docs/agents/*`, `/docs/bots/*`, `/docs/cli/*`, `/docs/model/*`, `/docs/ways-to-run`, `/docs/remote-servers`, `/docs/mobile`, etc.) to their Pi-first Pih equivalents.

Third-party font notice for the docs site (Geist, SIL OFL 1.1) lives in [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md). Pih's project-wide license and notices live at the repository root: `LICENSE`, `NOTICE`, `THIRD_PARTY_NOTICES.md`, and `docs/PRISM_ORIGIN.md`.

## Canonical URL and deployment

Set `NEXT_PUBLIC_DOCS_SITE_URL` at build time to the docs deployment origin (for example `https://docs.example.org`) so canonical links, Open Graph URLs, sitemap entries, and `llms.txt` point at the deployed site. Without it, the site falls back to the Pih repository URL (`https://github.com/yu7dan/pih`).

Routes:

| Path                | Purpose                                                       |
| ------------------- | ------------------------------------------------------------- |
| `/`                 | Redirects to `/docs`                                          |
| `/docs`             | Docs index                                                    |
| `/docs/...`         | Nested doc pages from `content/docs`                          |
| `/docs/api/search`  | Search index                                                  |
| `/docs/og/...`      | Per-page Open Graph PNG image route (1200×630)                |
| `/docs/sitemap.xml` | XML sitemap with per-page `lastModified` timestamps           |
| `/docs/llms.txt`    | Structured AI/LLM documentation index                         |
| `/docs/raw/...`     | Clean raw Markdown per page (`X-Robots-Tag: noindex, follow`) |

Every page links its "Edit this page" action to the real source file in `docs/site/content/docs/` on GitHub.

## Media rules

`pnpm check:media` enforces:

- **No video or GIF binaries in `docs/site/public/`** (`.gif`, `.mp4`, `.mov`, `.webm`, etc.). Animated clips resolve via `src/lib/demoMedia.mjs` from `NEXT_PUBLIC_DOCS_MEDIA_BASE` when configured.
- **250 KB max per static image** under `docs/site/public/` and **3 MB total** for `docs/site/public/`.
- **Reference integrity:** every `/docs/...` image referenced in `content/docs/**/*.mdx` exists on disk, and legacy Orca website URLs are rejected.

The new content references no raster media: `public/docs/logo.svg` is the Pih mark (derived from `resources/logo.svg`) and all diagrams are Markdown or live in `docs/assets/` for the README.

## Layout

- `content/docs/` — MDX pages + `meta.json` navigation
- `public/docs/` — docs-only logo/favicon assets
- `src/app/docs/` — fumadocs routes, OG images, raw markdown, sitemap, llms.txt
- `src/components/` — docs-scoped chrome (header/footer/search)
- `src/lib/site.ts` — canonical URL and Pih repository/legal links
- `scripts/` — media and SEO checks

## Isolation from the desktop app

- Own `package.json` + `pnpm-lock.yaml` under `docs/site/`
- Not listed in the root `pnpm-workspace.yaml`; its own `pnpm-workspace.yaml` makes it a separate workspace root
- Engineering notes remain in repo-root `docs/` — do not confuse with this package
- `.github/workflows/docs.yml` still contains Orca-era release/deploy (Vercel/Cloudflare `orca.dev`) steps; deployment config is outside this documentation rewrite and should be updated or disabled before publishing.
