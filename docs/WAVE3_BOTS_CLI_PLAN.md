# Wave 3 Prep C — Bots / Items / Multi-Worker Orchestration, CLI & Worker Runtime Audit Plan

Read-only audit of `main` after Wave 1 (Orca import + Pih identity) and Wave 2 (`5cd576ca` non-Pi agents stripped, `75c5b45ac`/`75c5c1f7` cloud/telemetry/trackers stripped). Goal: every worker/bot/orchestration path launches and runs **Pi only**, with no dead multi-agent code or Orca identity bleed.

Scope of source changes for Wave 3: CLI surface (`src/cli/**`), shared agent catalogs/options (`src/shared/agent-launch/**`, `src/shared/agent-session/options/**`), orchestration worker runtime (`src/main/runtime/rpc/methods/orchestration/**`, `src/main/orchestration/**`, `src/main/runtime/orchestration/**`), bots runtime (`src/main/bots/**`, `src/shared/bots/**`), Pi prefill/managed-extension identity, and Pih runtime isolation (`src/shared/pih-identity.ts`, env/CLI identity). No Pi main-process engine rewrite is in scope; see seams in §5.

Evidence baseline: `BOT_AGENTS = ['pi']` (`src/shared/bots/bot-record-schemas.ts`), `TUI_AGENT_CONFIG` only `pi` (`src/shared/agent-launch/catalog/tui-agent-config.ts`), `NATIVE_CHAT_AGENTS = ['pi']` (`src/shared/agent-launch/permissions/agent-chat-permission-support.ts`), `STRUCTURED_AGENT_RUNTIME_CATALOG` only Pi (`src/main/runtime/agent-session/installation/structured-agent-runtime-registrations.ts`). The gaps below are leftovers around those narrowed cores.

---

## 1. Gap Matrix

Priority: **P0** = wrong Pi behavior or user-visible broken/dead command; **P1** = dead multi-agent code or identity bleed; **P2** = cleanup / verification.

### 1.1 Worker launch / agent selection

| Area | Current state | Exact files / symbols | Required change | Priority |
|---|---|---|---|---|
| Worker-start help/agent-context | Advertises removed agents as valid `--agent` values and model support | `src/cli/specs/orchestration-worker-specs.ts` notes (`--agent takes ... claude, codex, copilot, cursor, antigravity, dsh, muse, zcode, opencode, opencode2`; `--model supports Claude, Codex, Copilot, Cursor, Antigravity, Grok, Muse ... OMP ... OpenCode ... DeepSeek Harness`) | Rewrite to Pi-only: `--agent pi`; `--model provider/id`; `--effort` maps to Pi `--thinking` (`off,minimal,low,medium,high,xhigh,max`); remove OMP/OpenCode/dsh/Claude/Codex sentences. Update usage/examples. | P0 |
| OpenCode worker model preflight | Dead branch still probes OpenCode model launch support and threads `openCodeModelLaunchSupported` through local/federated starts | `src/main/runtime/rpc/methods/orchestration/worker/start/launch/worker-opencode-model-preflight.ts` (`probeWorkerOpenCodeModelLaunchSupport`, `resolveLocalWorkerStartLaunch`, `prepareFederationWorkerLaunchOnHost`); callers: `src/main/runtime/rpc/methods/orchestration/worker/start/local-worker-start.ts`, `.../start/launch/worker-start-validation.ts` (`prepareLocalWorkerStart`, `prepareFederationAttachmentWorkerStart`) | Delete file/branch; remove `openCodeModelLaunchSupported` parameter/plumbing; simplify `resolveLocalWorkerStartLaunch` and `prepareFederationWorkerLaunchOnHost` to direct `resolveWorkerConfiguredAgentParams` + `prepareLocalWorkerStart`/`prepareFederationConfiguredWorkerStart`. Update affected tests in same packet. | P0 |
| OpenCode special case in launch preferences | `tuiAgent !== 'opencode' \|\| createsWorktree` bypass remains; OpenCode refusal constants and `openCodeModelLaunchSupported` still exported | `src/main/runtime/rpc/methods/orchestration/worker/start/launch/worker-launch-preferences.ts:221` (`resolveFederatedWorkerLaunchPreferences`); `src/shared/agent-launch/choices/agent-launch-model-preferences.ts` (`OPENCODE_MODEL_VERSION_REFUSAL`, `OPENCODE_MODEL_TRANSPORT_REFUSAL`, `OPENCODE_MODEL_CONFIG_REFUSAL`, `openCodeModelLaunchSupported`); `src/cli/agents/agent-launch-request.ts` (`openCodeModelLaunchSupported: true`); `src/cli/agents/agent-models.ts` | Remove OpenCode constants/branches and parameter. Keep `structuredOnly*` only if Pi needs it (Pi has `modelApply.launchArgs` so it is never structured-only; if no remaining agent uses structured-only, delete). Ensure Pi `provider/id` + `PI_THINKING_LEVELS` validation remains the only path. | P0 |
| Codex Windows startup-prompt exclusion | Special case skips startup brief pointer for `agent === 'codex'`; dead for Pi-only runtime | `src/main/runtime/rpc/methods/orchestration/worker/start/launch/windows-worker-startup-prompt.ts:66` (`args.agent === 'codex'`) | Remove Codex clause; verify Pi on native Windows (`agentPromptRidesLaunchCommand('pi')`) gets the brief pointer. | P1 |
| Agent option catalogs for removed agents | 11 non-Pi catalogs still registered and returned by `getAgentSessionOptionLaunchCatalog` | `src/shared/agent-session/options/agent-session-option-catalog.ts` (`CATALOGS`, `getAgentSessionOptionLaunchCatalog` branches for `copilot/opencode/dsh/claude/codex/antigravity/cursor/gemini/grok/muse/omp/codebuddy`); `src/shared/agent-session/options/catalog-providers/agent-session-option-catalog-{antigravity,claude-codex,codebuddy,copilot,dsh,gemini-cursor,grok,muse,omp,opencode}.ts` | Keep only `agent-session-option-catalog-pi.ts` (+ types); delete non-Pi catalog files and map/branches. Keep `PI_LAUNCH_OPTION_CATALOG`, `isPiModelOptionId`, `piModelOptionIdRefusal` exported (used by CLI/native chat). | P1 |
| Agent arg parser dead agent entries | Required-value option tables include removed CLIs | `src/shared/agent-session/options/launch/agent-session-option-agent-args.ts:6` (`AGENT_REQUIRED_VALUE_OPTIONS` for `claude`, `cursor`, `antigravity`; keep `pi`); `src/shared/agent-session/options/launch/agent-cli-flag-detection.ts` (Codex/OpenCode comments) | Prune to `pi` only; keep Pi flag list (`--provider`, `--model`, `--thinking`, etc.). | P1 |
| TUI config type surface still multi-agent | Union fields for removed agents remain in config type; check display/detection/favicon tables | `src/shared/agent-launch/catalog/tui-agent-config-types.ts` (`DraftPasteReadySignal` includes `hermes-query`/`codex-composer-prompt`/`grok-composer-prompt`/`antigravity-composer-prompt`/`copilot-composer-prompt`/`claude-composer-prompt`/`opencode-agent-row`; `DraftPasteLead` agent union `claude/cursor/copilot/codex/antigravity/...`); verify `tui-agent-display-names.ts`, `tui-agent-detection-commands.ts`, `tui-agent-favicon-domains.ts`, `tui-agent-config.ts` | Narrow types to Pi (+ generic) and remove unused fields; prune display/detection tables if any non-Pi entries remain. Do not narrow `TuiAgent` literal below `'pi' \| (string & {})` (persisted-record compat). | P1 |
| Permission leftovers for removed agents | Dead permission models/flags shipped in shared bundle | `src/shared/agent-launch/permissions/codex-permission-policy.ts`, `copilot-launch-option-names.ts`, `grok-launch-option-names.ts`, `claude-root-bypass-launch.ts`, `agent-permission-args.ts` (`CODEX_PERMISSION_CONFIG_ROOTS`, `CLAUDE_VARIADIC`), `agent-permission-settings-source.ts` (`Claude Code` label), `tui-agent-permission-choice.ts` (Goose env comment/choice), `src/shared/agent-launch/permissions/` other non-Pi files | Delete non-Pi files/stubs; keep Pi's neutral permission behaviour (`agentChatPermissionModes('pi') === null`). | P1 |
| Dead launch/catalog shims | Removed-agent helpers still compiled | `src/shared/agent-launch/cursor-workspace-slug.ts`; `src/shared/agent-launch/installation/managed-runtime-install.ts` (`managedRuntimeRetired` checks antigravity); `src/shared/agent-launch/catalog/agent-cli-installation-problem.ts` (`CodexInstallationProblem`); `src/shared/agent-launch/choices/agent-launch-environment-updates.ts` (Goose); `src/shared/agent-launch/environment/managed-data-account-environment.ts` (`OPENCODE_AUTH_CONTENT`, `OPENCODE_DB`); `src/shared/agent-launch/choices/agent-launch-preferences.ts:26` (`claude` `ultracode`); `src/shared/agent-launch/choices/structured-native-chat-launch-route.ts` (Claude/Codex fallback comments) | Delete or narrow to Pi; update callers and barrels. | P1 |
| Agent launch CLI spec & request | Notes/examples advertise Codex/Claude/Antigravity/dsh/OMP; `callAgentLaunch` has dsh capability gate | `src/cli/specs/agent-launch.ts` notes/examples; `src/cli/agents/agent-launch-request.ts` (`AGENT_LAUNCH_DSH_MODEL_RUNTIME_CAPABILITY` branch) | Pi-only notes/examples; remove dsh capability branch; keep `AGENT_LAUNCH_PI_MODEL_RUNTIME_CAPABILITY` path. | P1 |
| `prepare-codex` agent hook command | Still registered, dispatched, and listed in agent-context | `src/cli/specs/agent-hooks.ts` (`['agent','hooks','prepare-codex']`); `src/cli/agents/agent-hooks.ts:198`; `src/cli/agents/agent-handler-groups.ts:6`; Codex hook modules under `src/main/agent-hooks/installation/...` if still present | Delete `prepare-codex` spec, handler, manifest key, and any Codex-only hook installer; keep Pi hook commands. | P0 |
| CLI antigravity/codex dead code | Env branches for removed agents in CLI runtime/terminal classification | `src/cli/runtime/session-tool-caller.ts:184-216` (`inSharedAgy`, `ORCA_SHARED_TOOL_PROCESS_PROVIDER_ENV === 'antigravity'`, `ORCA_ACP_DIRECT_MCP_AGENT_ENV === 'antigravity'`, shared provider); `src/cli/terminals/codex-command-classification.ts` (`codex`, `claude` classifiers) | Remove antigravity/ACP shared-provider branches (keep Pi identity branch only); delete `codex-command-classification.ts` and callers. | P1 |
| Worker chat permission / approval assumptions | Generic chat permission snapshot may still assume mode-capable agents; Pi chats have no approval modes | `src/main/runtime/rpc/methods/orchestration/worker/start/worker-chat-permission.ts` (`snapshotCoordinatorChatPermission`), `src/main/runtime/rpc/methods/orchestration/worker/start/worker-start-selector-refusal.ts`; `worker-approval-answer.ts` (agent option picking) | Verify Pi path: `chatAsksNoApprovals('pi') === true`; coordinator snapshot must not block Pi chat worker start or invent permission modes. Align approval option selection with Pi extension dialog option labels (see §1.4). | P2 |

### 1.2 Bots runtime

| Area | Current state | Exact files / symbols | Required change | Priority |
|---|---|---|---|---|
| Live skills refresh excludes Pi | Hardcoded set of agents that reload watched skills folder mid-chat is `claude, codex`; Pi bots never refresh | `src/main/bots/bot-structured-session-wiring.ts:49` (`LIVE_SKILLS_PROVIDERS = new Set(['claude', 'codex'])`), used in `liveSkills` checks for linked/own skills | Change to Pi (`new Set(['pi'])`) or remove the gate if Pi should always reload; verify Pi extension/loader behaviour in live smoke. This is a functional Pi bug, not just dead code. | P0 |
| Bot own-skills folders include Claude/Antigravity | Scans `.claude` skills folder, links `claude`+`agents`, has Antigravity Windows copy path | `src/main/bots/bot-own-skills.ts` (`AGENT_FOLDERS` includes `['claude', BOT_AGENT_SKILLS_FOLDERS.claude]`; `linkBotOwnSkills` `copyAgentsFolder = platform === 'win32' && options.agent === 'antigravity'`); `src/shared/bots/bot-package.ts:210` (`BOT_AGENT_SKILLS_FOLDERS` `{claude, agents}`); `src/main/bots/sharing/bot-share-skills.ts:67-71` (`agentFirst: ['agents','claude']`) | Keep `.agents/skills` only (Pi reads `.agents/skills`); remove `claude` folder scan/link and Antigravity copy branch; keep read-compat for existing `.claude` links if needed (document migration). Update package/share skill enumeration and tests. | P0 |
| Bot background completion wakeup is an empty shim | `BACKGROUND_COMPLETION_STARTS_TURN` is `new Set()` — no agent starts a new turn on background completion; verify intended Pi behaviour | `src/main/bots/bot-background-completion-wakeup.ts` (`botBackgroundCompletionStartsTurn`) and callers | Decide Pi semantics: if Pi should wake a new turn on background completion, add `'pi'`; otherwise delete the shim and simplify callers. Do not leave a silently always-false check. | P1 |
| Bot import from other apps agent hint | Import candidates carry arbitrary provider agent ids (`openclaw`/`hermes`/`openbot` agent names); bot-package schema restricts `agentHint` to `BOT_AGENTS` | `src/main/bots/bot-import-sources.ts`; `src/shared/bots/bot-import.ts` (`BotImportCandidate.agent`); `src/shared/bots/bot-package.ts:80` (`agentHint: z.enum(BOT_AGENTS)`); `src/main/bots/bot-import*.ts` create/apply path | Confirm imported bots are created with `agent: 'pi'` (never the source app's agent id); treat `agent` only as provenance/label. If import currently passes it as bot agent, force `pi` and keep source id in import metadata. | P1 |
| Bot preamble/agent rules still keyed generically | `botRulesSections`/`laterTurnRule` take `BotAgent`; legacy provider fallback `botSessionAgent` may carry old provider strings | `src/main/bots/bot-preamble.ts` (`laterTurnRule`, `botRulesSections`, `botSessionAgent`), `src/main/bots/bot-home-lifecycle.ts` (`isBotAgent` checks) | Keep `pi` rule sections; remove dead branch tables/comments for other agents if present; ensure persisted bots with old `provider` fall back to `pi` cleanly (home lifecycle already checks `isBotAgent`). | P1 |
| Rollback/older-build agent allowlists | Lists of removed agents retained for older-build read compat | `src/shared/bots/bot-older-build-support.ts` (`BOT_AGENTS_OLDER_BUILDS_READ = claude, codex, grok, opencode, omp, pi, antigravity`); `src/shared/bots/bot-record-schemas.ts` (`BOT_HELD_BACK_AGENTS = [] as const`, `BOT_AGENTS = ['pi']`) | Keep read-compat only if rollback to older Pih/Orca build is a supported requirement; otherwise reduce to `['pi']` and delete `BOT_HELD_BACK_AGENTS` shim. Document decision; never launch non-Pi from these lists. | P1 |
| `BotAgent` widened string type | `BotAgent = (typeof BOT_AGENTS)[number] \| (string & {})`; helpers accept arbitrary strings | `src/shared/bots/bot-record-schemas.ts:251`; `src/shared/bot-types.ts` (`isBotAgent`); `src/shared/bots/bot-proposal.ts`, `bot-group-schema.ts`, `bot-package.ts`, `bot-agent-setup.ts` (all `z.enum(BOT_AGENTS)` writes) | Keep widened type for persisted-record tolerance, but ensure every **create/update RPC schema** rejects non-`pi` via `z.enum(BOT_AGENTS)` (already true in inspected schemas — add a regression check/contract test if cheap). `botAutomationSetup` already falls back to bot agent on unreadable setup. | P1 |
| Multi-agent bot menu branches / tests | `botAgentChoices`/`botNewChatAgents` loop over `BOT_AGENTS` (now only `pi`, harmless), but offer/create tests still reference `codex`/`claude` | `src/shared/bots/bot-agent-choices.ts`; `src/cli/bots/bot-create-offer-agent.test.ts`; `src/main/bots/team-share/*.test-support.ts` (`provider: 'claude'`, `agent: 'codex'`); `src/main/runtime/rpc/methods/orchestration/worker-start-card-scenario.test-fixture.ts:48` (`expect card.body.worker.agent === 'codex'`) | Simplify Pi-only choices or leave generic loops; update/remove low-value tests/fixtures that assert removed agents. Keep a `pi`-only default assertion. | P2 |
| Bot owner-name blacklist / comments | Name filter includes `claude`, `codex`, `orca`; comments say "Orca last recorded" | `src/main/bots/bot-owner-names.ts` (`NOT_NAMES`); `src/main/bots/bot-structured-session-wiring.ts` comment | Low priority: remove `orca`/removed-agent entries from name filter if they are no longer relevant (risk: user genuinely named Claude would then be treated as owner name — decide). Fix stale comments. | P2 |
| Bots templates / look-around / item mail assumptions | Templates create bots with default agent; look-around/work/item code was mostly agent-agnostic | `src/main/bots/bot-template-create.ts` (`templatePackage`, `botTemplate`); `src/shared/bots/bot-templates.ts`; `src/cli/bots/bot-look-around.ts`; `src/main/bots/bot-look-around*.ts`; `src/main/bots/bot-items-*.ts`; `src/main/bots/bot-automation-agent-sync.ts` (`BotAgentSetupSchema`) | Verify grep-clean (no removed agent ids / "Claude Code or Codex" copy), template-created bots default to `pi`, and item ask/mail round-trips through Pi. Fix only concrete findings. | P2 |

### 1.3 CLI (`src/cli`, `pih`/`pihd` bins, agent-context)

| Area | Current state | Exact files / symbols | Required change | Priority |
|---|---|---|---|---|
| `account` commands advertised but handlers deleted | `ACCOUNT_COMMAND_SPECS` still registered in specs/help/agent-context; `src/cli/accounts/` account handlers were removed in Wave 2 | `src/cli/specs/account.ts` (`ACCOUNT_COMMAND_SPECS`); `src/cli/specs/index.ts:50`; `src/cli/discovery/root-help-text-primary.ts:27-30`; `root-help-text-secondary.ts:45-47`; `src/cli/discovery/help.ts:225` | Remove `ACCOUNT_COMMAND_SPECS` and all help references; audit `src/cli/specs/auth.ts` (`auth login/status/logout`) against remaining handlers and remove/fix if orphaned. Regenerate agent-context. | P0 |
| `claude-teams` command still fully wired | CLI entry special-cases `claude-teams`, spawns `claude`, calls `agentTeams.prepareLaunch`; main service still exists | `src/cli/cli-main.ts:71,241,265,273`; `src/cli/runtime/commands/cli-lifecycle-handlers.ts:37-70` (`runClaudeAgentTeams`, `claude-teams` handler); `src/cli/dispatch/handler-group-manifest.ts:24`; `src/cli/discovery/root-help-text-primary.ts:161`; spec entry (find in `src/cli/specs/*` / help); `src/main/runtime/terminal/agent-teams/claude-agent-teams-service.ts` | Delete the `claude-teams` command, its spec/help/manifest entry, `runClaudeAgentTeams`, and the `agentTeams.prepareLaunch` RPC/main service (plus renderer callers if any). | P0 |
| Bot CLI help states wrong data home and agents | Help says bots live in `~/.orca/bots`; `--agent` note says `claude, codex…`; tools note names Claude Code/Codex | `src/cli/specs/bot.ts:10` (`BOT_NOTES`), `:38` (`--agent` note), `:195` (own tools note) | Change data home to `~/.pih/bots` (per `resolvePihHomeDir`/`PIH_HOME_DIR_NAME`), `--agent` to Pi-only, tools note to Pi. Verify other bot specs (`bot-items.ts`, `bot.ts`) for Orca naming. | P0 |
| Automations CLI help/examples multi-agent | Notes list 10 agents and `--extra-agent-args` supported agents; examples use `--provider codex/claude` | `src/cli/specs/automations.ts:81,84-90`; `src/cli/specs/automations.ts:99` watch-pr `--agent`; related `src/cli/automations/*` | Rewrite to Pi-only provider/agent wording and Pi examples; verify `--provider` accepted values now map to Pi only. | P1 |
| CLI help/usage still Orca-branded | All specs use `orca ...` usage/notes; root help says Orca; `ORCA_CLI_COMMAND` defaults to `orca` | `src/cli/discovery/root-help-text-primary.ts`, `root-help-text-secondary.ts`, `flag-help-text.ts`, `command-scoped-flag-help.ts`; `src/cli/specs/*` (many); `src/shared/cli/orca-cli-display-command.ts` (`ORCA_CLI_SHELL_LAUNCHER = '"${ORCA_CLI_COMMAND:-orca}"'`, `plainLauncher` → `orca`); `src/cli/skills/bundled-skill-guides.ts` | Establish canonical display command from `PIH_CLI_COMMAND` (`pih`) / dev command; update root help/usage and shell launcher default to `pih` (with `PIH_CLI_COMMAND` first, `ORCA_CLI_COMMAND` legacy fallback if needed). Regenerate bundled guides if generated. Verify agent-context examples/notes. | P1 |
| CLI env identity uses ORCA_ names | CLI entry and client read `ORCA_CLI_COMMAND`, `ORCA_ENVIRONMENT`, `ORCA_CLI_CWD`, `ORCA_PAIRING_CODE` as primary | `src/cli/index.ts:8-10` (`PIH_CLI_CWD ?? ORCA_CLI_CWD`), `src/cli/cli-main.ts:185-231`, `src/cli/runtime/client.ts` (`ORCA_PAIRING_CODE`/`ORCA_ENVIRONMENT` defaults), `src/cli/agents/agent-models.ts:50`, `src/cli/orchestration/identity/agent-server-route.ts:23`, `src/cli/orchestration/recovery/runtime-compatibility.ts:16-61`, `src/cli/orchestration/recovery/orchestration-recovery-command.ts:5`, `src/main/runtime/orchestration/workers/launch/orchestration-cli-command.ts:27` (`localOrchestrationCliCommand`) | Migrate reads to `PIH_*` (`PIH_CLI_COMMAND`, `PIH_ENVIRONMENT`, `PIH_PAIRING_CODE`, `PIH_CLI_CWD`) with `ORCA_*` fallback only where legacy callers exist; ensure Pih's own terminals export `PIH_CLI_COMMAND=pih` (and stop exporting/overwriting host `ORCA_*`). Keep `stripInheritedOrcaHostEnv` stripping host `ORCA_*` at entry. | P1 |
| Skills/MCP residual agent aliases | Skills CLI aliases map `claude-code`/`opencode`; MCP connect has Antigravity normalization | `src/cli/skills/skills-cli-agent-aliases.ts` (`CANONICAL_PROVIDER_BY_SKILLS_CLI_KEY` `claude-code`, `opencode`); `src/cli/mcp/mcp-connect.ts:93` (`normalizeArrayItems: agent === 'antigravity'`); `src/cli/skills/skills-cli-agent-aliases.ts` against narrowed `skill-install-providers` | Check if `SkillInstallProviderId` still contains these; if not, delete dead aliases. Remove Antigravity MCP branch. | P1 |
| Agent-hooks prepare-codex in CLI | Listed in agent hooks group/help | `src/cli/specs/agent-hooks.ts:6-8`; `src/cli/agents/agent-hooks.ts:198`; `src/cli/agents/agent-handler-groups.ts:6` | Delete (same change as §1.1). | P0 |
| Agent-context schema / help flags | Schema builder is agent-agnostic; generated output inherits stale specs including `account`, `prepare-codex`, `claude-teams`; flag help has account-specific block | `src/cli/discovery/agent-context.ts`, `agent-context-handlers.ts`; `src/cli/discovery/help.ts:225`; `src/cli/discovery/command-scoped-flag-help.ts` | After spec pruning, regenerate/verify `agent-context --json` contains zero removed-agent strings and no dead commands; update help blocks. | P2 |
| `pihd` bin/daemon identity | `package.json` `bin` only `pih` + `pih-dev`; no `pihd` bin; `pihd` appears only in a comment | `package.json` (`bin`), `config/scripts/cli-build/verify-cli-bin.mjs`, `src/main/bots/bot-home.ts:97` comment, `src/main/daemon/**` | Confirm whether a `pihd` entry point is required by Pih packaging; if yes add bin/wrapper and verify; if no, remove/update stale comment. Ensure daemon sockets/launchd labels stay `pih`-namespaced. | P2 |
| Terminal command classification | Codex/Claude terminal command classifiers dead | `src/cli/terminals/codex-command-classification.ts`; `src/cli/terminals/terminal.ts` | Delete dead classifier/callers (same as §1.1). | P2 |

### 1.4 Orchestration runtime services (runs/tasks/dispatches/gates, items, worker terminals, Pi engine seams)

| Area | Current state | Exact files / symbols | Required change | Priority |
|---|---|---|---|---|
| Pi Extension UI ↔ worker approval round-trip | Approval method exists and picks agent options; Pi RPC maps `confirm`→approval / `select`/`input`→question; need proof they connect for Pi terminal workers | `src/main/pi/rpc/rpc-extension-dialogs.ts` (`piRpcDialogPresentation`, `confirm`/`select`/`input`/`editor`); `src/main/pi/rpc/rpc-dialog-callbacks.ts`; `src/main/pi/rpc/rpc-session.ts`; `src/main/runtime/rpc/methods/orchestration/worker/worker-approval-answer.ts` (`answerWorkerApproval`); `src/main/orchestration/workers/approvals/chat-worker-approval-prompt.ts` (`answerChatWorkerApproval`, `readChatWorkerPrompt`), `worker-approval.ts` (`workerApprovalPayload`), `worker-approval-report.ts` | Audit/instrument the path Pi dialog → session prompt card → `orchestration.approve/deny` → Pi RPC reply (`{confirmed}` / option id). Add/keep a focused test only for the option-mapping/round-trip logic (silent-regression risk); live smoke in §3. Do not change shared `AgentSessionPromptResponse` contract without Pi engine owner. | P0 (verification) |
| Pi session resume / worker session reuse | Structured worker session lifecycle writes/reads provider session id; generic code must resume only Pi sessions | `src/main/pi/rpc/rpc-session-adapter.ts`, `rpc-session-startup.ts`, `rpc-session-contracts.ts`; `src/shared/agent-session/lifecycle/agent-session-resume.ts`; `src/main/runtime/rpc/methods/orchestration/structured-workers/orchestration-structured-worker-session.ts`, `orchestration-structured-worker-lifecycle.ts`, `orchestration-worker-start-mode.ts` | Verify Pi `providerSession` capture/resume is the only branch; remove any non-Pi provider fallback if present; validate worker reuse (`--terminal`/`--retry-of`/chat lineage) resumes a Pi session rather than launching an unknown agent. | P1 |
| Worker model/effort → Pi argv and RPC options | Pi catalog maps `--model` (no CLI recognition) and `--thinking` from `PI_THINKING_LEVELS`; worker launch seed path needs end-to-end check | `src/shared/agent-session/options/catalog-providers/agent-session-option-catalog-pi.ts` (`PI_LAUNCH_OPTION_CATALOG`, `piModelOptionIdRefusal`); `src/shared/agent-session/options/reconciliation/structured-agent-session-effective-effort.ts` (`PI_THINKING_LEVELS`); `src/shared/agent-session/options/launch/agent-session-option-launch.ts`; `src/main/runtime/rpc/methods/orchestration/worker/start/launch/worker-launch-preferences.ts` (`resolveWorkerLaunchPreferences`, `createWorkerLaunchReceipt`); `worker-start-method.ts`; tests `worker/start/worker-model-option-seed.test.ts` | Ensure `orchestration worker-start --agent pi --model provider/id --effort <level>` passes exact `provider/id` and maps effort to Pi `--thinking` (terminal) / RPC options (structured); reconcile receipt `requested/effective`. Keep test updated for Pi. | P1 |
| Runs/tasks/dispatches/gates/messaging | Mostly agent-agnostic; stale agent fixtures remain | `src/main/runtime/rpc/methods/orchestration/runs/**`, `gates/gates.ts`, `messaging/**`, `federation/**`; fixtures `worker-start-card-scenario.test-fixture.ts:48` (`codex`), `worker-release.test-fixture.ts:130,188` (`codex`/`claude`) | Remove/update non-Pi fixtures and any agent-specific gate assumptions (`chat-assignee-admission.ts`, `worker-start-selector-refusal.ts`). No production logic change expected if grep-clean. | P2 |
| Readiness/setup gates for Pi TUI | Generic readiness probes; Pi has 20s submit retry budget and env-seeded draft prompt | `src/main/runtime/rpc/methods/orchestration/worker/start/readiness/**` (`worker-start-structured-setup-gate.ts`, `placed-worker-readiness.ts`, `deliver-worker-dispatch-preamble.ts`, `carried-worker-readiness.ts`); `src/shared/agent-launch/catalog/tui-agent-config.ts` (`submitRetryBudgetMs: 20000`, `draftPromptEnvVar: 'ORCA_PI_PREFILL'`) | Verify startup/draft prompt delivery works for Pi terminal workers on macOS/Linux/Windows; use verified readiness behavior (see §3 smoke). | P2 |
| Worker terminal/approval UI tokens | Generic worker terminal/approval RPCs; check no multi-agent UI branches | `src/main/runtime/rpc/methods/orchestration/worker/**` (`worker-control.ts`, `worker-stop.ts`, `worker-keep-open.ts`, `session-worker-projection.ts`); `src/main/runtime/terminal/agent-teams/claude-agent-teams-service.ts` (remove per §1.3) | Remove `claude-agent-teams-service.ts` and its RPC; keep worker terminal accounting generic. | P1 |

### 1.5 Runtime isolation (`~/.pih`, `pih`/`pihd` identity, no Orca bleed)

| Area | Current state | Exact files / symbols | Required change | Priority |
|---|---|---|---|---|
| Pi prefill env/extension still `ORCA_`-named | Pi draft prompt env is `ORCA_PI_PREFILL`; managed extension file is `orca-prefill.ts`; an OpenCode Pi plugin hook file also references it | `src/shared/agent-launch/catalog/tui-agent-config.ts:18` (`draftPromptEnvVar: 'ORCA_PI_PREFILL'`); `src/main/pi/managed-extensions/prefill-extension-source.ts` (`ORCA_PI_PREFILL_EXTENSION_FILE = 'orca-prefill.ts'`, `pi: 'ORCA_PI_PREFILL'`); `src/main/pi/managed-extensions/titlebar-extension-service.ts:11,102`; `src/main/agent-hooks/installation/opencode-pi-plugin-hook-files.ts` (Opencode-named leftover) | Rename to Pih names (`PIH_PI_PREFILL`, `pih-prefill.ts`) across config + extension + launcher; keep dual-read of old env in the extension for one release if existing worker envs matter; verify no `ORCA_PI_PREFILL` in built output. Remove the OpenCode-named hook file if dead (it belongs to removed OpenCode integration). | P1 |
| Bot home vs CLI help mismatch | Runtime home is `~/.pih` (`bot-home.ts` comment + `resolvePihHomeDir`), CLI help says `~/.orca/bots` | `src/cli/specs/bot.ts:10`; verify `src/main/bots/bot-home.ts`, `bot-tool-credentials.ts`, `bot-group-store.ts` use `resolvePihHomeDir`/`PIH_HOME_DIR_NAME` | Fix CLI copy to `~/.pih/bots`; add assertions in `src/main/isolation/pih-isolation.test.ts` that no bot path resolves under `~/.orca`. | P0/P1 |
| `.orca` metadata inside bot homes | Bot-local metadata folders/files still named `.orca` | `src/main/bots/bot-tools-path.ts:8` (`.orca/bot-tools.json`); `src/main/bots/bot-skill-copy-manifest.ts:11` (`COPIES_MANIFEST_DIR = '.orca'`), `.orca-old-*` backups `bot-skill-copy-recovery.ts`, `bot-skill-copy-prepare.ts`; `src/main/bots/bot-memory-ops-pilot.ts:14` (`.orca-memory-pilot`); `src/main/bots/sharing/bot-package-transport.ts:21` (`dev.orca.bot-sharing/manifest.json`); `src/main/bots/sharing/bot-share-sources.ts:177`; `src/main/bots/bot-memory-ops-pilot.ts` | Decide migration policy: either keep read-compat only (document as Orca-schema compat) or migrate to `.pih`/`dev.pih.bot-sharing` with read-old/write-new migration. Do not silently break existing bot folders. Record chosen policy in code comments. | P1/P2 |
| CLI/daemon/worker env identity | Many `ORCA_` env names remain in CLI and worker paths (see §1.3 env row); Pih uses `PIH_*` in `src/shared/pih-identity.ts` but callers still read `ORCA_*` | `src/shared/pih-identity.ts` (`PIH_ENV`, `INHERITED_ORCA_HOST_ENV_KEYS`, `stripInheritedOrcaHostEnv`); `src/cli/index.ts`, `src/cli/cli-main.ts`, `src/cli/runtime/client.ts`, `src/main/runtime/orchestration/workers/launch/orchestration-cli-command.ts`, `src/shared/cli/orca-cli-display-command.ts`, `src/cli/hosts/*`, `src/cli/orchestration/identity/agent-server-route.ts`, `src/cli/orchestration/recovery/*` | Audit all `process.env.ORCA_*` reads in CLI/main-worker paths. Keep `stripInheritedOrcaHostEnv` stripping host values; migrate Pih-owned exports/reads to `PIH_*`; ensure Pih terminals/daemons never advertise `orca` as launch command. Keep legacy fallback reads only where persisted configs need them. | P1 |
| `pih`/`pihd` identity and isolation guard | Isolation test exists; guard covers Wave 1 surfaces; extend for new identity surfaces | `src/main/isolation/pih-isolation.test.ts`; `src/shared/pih-identity.ts`; `config/packaged-runtime-node-modules.cjs`, `config/scripts/cli-build/verify-cli-bin.mjs` | Extend guard checks: bot CLI help/home, Pi prefill env/file name, CLI display command default, no `account`/`claude-teams`/`prepare-codex` in agent-context. | P1/P2 |
| Bot owner names / copy mentions Orca | Low impact naming bleed | `src/main/bots/bot-owner-names.ts` (`NOT_NAMES` includes `orca`, `claude`, `codex`); comments in bots (`bot-structured-session-wiring.ts`, `bot-import-sources.ts`) | Clean copy where user-visible; keep filters conservative. | P2 |

---

## 2. Parallelizable Work Packets (disjoint owned paths, dependency order)

Three packets can run in parallel after the short Packet 0–1 seam agreement; Packet 2 (`ORCH`) and Packet 3 (`BOTS`) consume only types/symbols already exported by Packet 1's shared cleanup. If run strictly serially, order: **Packet 1 → Packet 2 → Packet 3** (Packet 1 removes shared catalog/files that must settle before worker/bot tests are updated).

### Packet 1 — CLI Surface + Agent Catalog Pruning (foundation, no main engine changes)

**Owned paths (write):**
- `src/cli/**` **except** `src/cli/specs/bot.ts` and `src/cli/bots/**` (owned by Packet 3)
- `src/shared/agent-launch/**` (catalog, choices, permissions, installation, environment)
- `src/shared/agent-session/options/**` (catalogs, launch/agent args)
- `src/shared/cli/orca-cli-display-command.ts`
- `src/cli/specs/orchestration-worker-specs.ts`, `src/cli/specs/agent-launch.ts`, `src/cli/specs/account.ts`, `src/cli/specs/agent-hooks.ts`, `src/cli/specs/automations.ts`, `src/cli/specs/index.ts`

**Tasks (from matrix):** §1.1 rows for worker-start help, agent option catalogs, agent arg parser, TUI config types, permission leftovers, dead launch shims, agent launch spec/request, `prepare-codex`, antigravity/codex CLI dead code; §1.3 rows for `account` specs removal, `claude-teams` removal, automations help/examples, block CLI copy for bot spec only if Packet 3 not started (prefer Packet 3 owns bot spec), Orca CLI branding + env reads, skills/MCP aliases, agent-context prune, `pihd` decision, terminal classifier deletion.

**Key symbol edits:**
- Delete `CATALOGS` entries and non-Pi files in `src/shared/agent-session/options/catalog-providers/`; keep `agent-session-option-catalog-pi.ts` exports.
- Delete `OPENCODE_MODEL_*_REFUSAL`, `openCodeModelLaunchSupported` and plumbing across `checkAgentLaunchModelPreferences` / `readCliAgentLaunch` / `resolveFederatedWorkerLaunchPreferences`.
- Delete `claude-teams` handler + `runClaudeAgentTeams` + `agentTeams.prepareLaunch` main service (coordinate with Packet 2 if it touches `src/main/runtime/terminal/agent-teams`; Packet 2 owns `src/main/orchestration/**` only, so assign `src/main/runtime/terminal/agent-teams/claude-agent-teams-service.ts` to **Packet 1** explicit ownership).
- Remove `ACCOUNT_COMMAND_SPECS` from `src/cli/specs/index.ts` and root help.

**Acceptance criteria:**
1. `pih agent-context --json` (rebuilt CLI) has no `account`, `claude-teams`, `agent hooks prepare-codex`, and no removed-agent tokens (`claude|codex|cursor|antigravity|opencode|copilot|grok|muse|omp|dsh|zcode`) in command notes/examples.
2. `TUI_AGENT_CONFIG` has only `pi`; `getAgentSessionOptionLaunchCatalog('pi')` returns `PI_LAUNCH_OPTION_CATALOG`; every other agent returns `null` (or type-safe missing).
3. `rg -n "claude-teams|prepare-codex|ACCOUNT_COMMAND_SPECS|OPENCODE_MODEL_" src/cli src/shared/agent-launch src/shared/agent-session/options` returns zero production hits.
4. Typecheck + CLI build + targeted tests pass (commands §3.1).
5. Manual CLI smoke: `pih agent installed --json`, `pih agent launch --agent pi --help`, `pih orchestration worker-start --help` show Pi-only text; `pih account list` is an unknown command (or clean removal), not a listed-but-unhandled command.

### Packet 2 — Orchestration Worker Runtime (Pi launch/model/approval/resume)

**Owned paths (write):**
- `src/main/runtime/rpc/methods/orchestration/**`
- `src/main/orchestration/**`
- `src/main/runtime/orchestration/**`
- `src/main/runtime/terminal/agent-teams/**` is owned by Packet 1 (do not edit here; consume its removal)

**Tasks (from matrix):** §1.1 rows for OpenCode model preflight removal, OpenCode launch-preferences branch, Codex Windows startup-prompt clause, worker permission snapshot check; §1.4 all rows: approval round-trip audit/test, Pi resume audit, model/effort → Pi argv/RPC verification, runs/tasks/dispatches/gates/fixtures cleanup, readiness/Pi TUI verification, worker terminal services cleanup.

**Key symbol edits:**
- Delete `worker-opencode-model-preflight.ts` (`probeWorkerOpenCodeModelLaunchSupport`, `resolveLocalWorkerStartLaunch`, `prepareFederationWorkerLaunchOnHost`); update `prepareLocalWorkerStart` / `prepareFederationAttachmentWorkerStart` signatures and callers (`local-worker-start.ts`, `worker-start-validation.ts`, federation start).
- Remove `tuiAgent !== 'opencode'` clause in `resolveFederatedWorkerLaunchPreferences`; simplify `settleWorkerLaunchPreferencesForMode` if structured-only has no remaining agent (verify `isStructuredOnlyWorkerLaunchPreferences('pi') === false`).
- Remove `args.agent === 'codex'` clause in `resolveWindowsWorkerStartupPrompt`.
- Replace non-Pi test fixtures (`worker-start-card-scenario.test-fixture.ts`, `worker-release.test-fixture.ts`) with `pi` expectations or delete low-value fixtures per AGENTS test rules.
- Verify `answerWorkerApproval` option mapping against `piRpcDialogPresentation` (`src/main/pi/rpc/rpc-extension-dialogs.ts`) and `chat-worker-approval-prompt.ts`; add a single invariant test only if the mapping logic is untested and regression-prone.

**Acceptance criteria:**
1. `rg -n "opencode|codex|claude" src/main/runtime/rpc/methods/orchestration src/main/orchestration src/main/runtime/orchestration --glob '*.ts'` shows only intentional legacy read-compat (none in launch/preflight/mode paths); no non-Pi production branch.
2. `orchestration worker-start --agent pi --model <provider/id> --effort <level>` receipt shows requested/effective Pi model+effort; terminal worker argv contains `--model <provider/id>` and `--thinking <level>` (or structured session options carry same); no refusal for Pi.
3. Worker start with removed agent id (`--agent codex`) fails validation at CLI/args boundary (`Unknown TUI agent` / `z.enum`), never launches a process.
4. Approval round-trip smoke: Pi terminal worker raises a Pi extension dialog → `orchestration approve/deny` resolves it with the matching option; worker continues/denies as expected.
5. Pi session resume/reuse (`--terminal`, retry, chat lineage) reuses the Pi provider session id without launching another agent.
6. Typecheck + targeted vitest pass.

### Packet 3 — Bots Runtime + Isolation (Pi skills, import, identity/home)

**Owned paths (write):**
- `src/main/bots/**`
- `src/shared/bots/**`
- `src/cli/specs/bot.ts`
- `src/cli/bots/**`
- `src/shared/pih-identity.ts`
- `src/main/pi/managed-extensions/**`
- `src/main/agent-hooks/installation/opencode-pi-plugin-hook-files.ts`
- `src/main/bots/sharing/**`

**Tasks (from matrix):** §1.2 all rows: `LIVE_SKILLS_PROVIDERS` Pi fix, bot own-skills folders, background wakeup decision, import agent forcing, preamble/older-build support decision, `BotAgent` create validation check, menu/tests cleanup, templates/look-around/item mail verification; §1.5 rows: Pi prefill env/extension rename, `~/.pih` help/home assertion, `.orca` bot metadata migration policy, isolation guard extension, bot copy cleanup.

**Key symbol edits:**
- `src/main/bots/bot-structured-session-wiring.ts`: `LIVE_SKILLS_PROVIDERS` → Pi (or remove gate).
- `src/main/bots/bot-own-skills.ts` `AGENT_FOLDERS`, `linkBotOwnSkills` copy branch; `src/shared/bots/bot-package.ts` `BOT_AGENT_SKILLS_FOLDERS`; `src/main/bots/sharing/bot-share-skills.ts` `agentFirst`.
- `src/main/bots/bot-import-sources.ts` / bot import create path: force `agent: 'pi'`, keep provenance in import metadata.
- `src/shared/agent-launch/catalog/tui-agent-config.ts` has `draftPromptEnvVar: 'ORCA_PI_PREFILL'` — **cross-packet seam:** assign this single file to Packet 3 (with prefill extension) and instruct Packet 1 not to edit it; alternatively sequence Packet 3 after Packet 1. Recommend Packet 1 owns it and applies the env rename in the same edit, since it already touches `tui-agent-config-types.ts`; then Packet 3 owns only `src/main/pi/managed-extensions/**` and `src/shared/pih-identity.ts`. Choose one owner in kickoff; do not both edit.
- `src/cli/specs/bot.ts`: `~/.pih/bots`, `--agent pi`, Pi tools note.

**Acceptance criteria:**
1. Creating/importing a bot always yields `agent: 'pi'`; persisted old bots with removed agent strings either fail validation gracefully or migrate/fall back to `pi` per documented policy; no crash on load.
2. Pi bot skill changes refresh in a live chat (verify with file change + subsequent turn); bot own-skills settings read/write only `.agents/skills` (+ documented legacy read).
3. `rg -n "ORCA_PI_PREFILL|orca-prefill|~/.orca/bots|LIVE_SKILLS_PROVIDERS.*claude" src` returns zero production hits (except intentional legacy read-compat constants documented in code).
4. Generated Pi launch env uses `PIH_*`/pih identity when Pih starts Pi; built/injected Pi extension reads the new env and seeds draft prompt; no host `ORCA_*` env leaks from Pih worker/terminal launches (assert in `pih-isolation.test.ts`).
5. Bots/workers resolve home under `~/.pih` (override via `PIH_HOME`); `pih-isolation.test.ts` passes.
6. Targeted bot tests + typecheck + build + live Pi bot smoke pass.

---

## 3. Verification Commands

Run from repo root. Use `ORCA_BACKGROUND_LAUNCH=1` for any launched app/Electron; never steal focus (`AGENTS.md`).

### 3.1 Per-packet static/build/test gates

```sh
# always build workspace packages before tests/builds
node config/scripts/workspace-package-build/build-workspace-packages.mjs

# full typecheck (5,8xx files, parallel)
node config/scripts/typecheck/project-execution/run-typecheck-projects-in-parallel.mjs

# targeted tests (example paths; pick files touched by packet)
./node_modules/.bin/vitest run --config config/vitest.config.ts \
  src/shared/agent-launch/choices/agent-launch-model-preferences.test.ts \
  src/shared/agent-session/options/agent-session-option-catalog.test.ts \
  src/cli/agents/agent-send-compatibility.test.ts

# Packet 1 extra
node config/scripts/cli-build/build-cli.mjs
node -e "const {execFileSync}=require('child_process'); console.log(execFileSync('./out/cli/index.js',['agent-context','--json'],{encoding:'utf8'}))" | rg -i "account|claude-teams|prepare-codex|codex|claude|antigravity|opencode" || true

# Packet 2 extra
./node_modules/.bin/vitest run --config config/vitest.config.ts \
  src/main/runtime/rpc/methods/orchestration/worker/start/launch/worker-agent-host-preflight.test.ts \
  src/main/runtime/rpc/methods/orchestration/worker/start/worker-model-option-seed.test.ts \
  src/main/runtime/rpc/methods/orchestration/worker/worker-approval-reason-follow-up.test.ts

# Packet 3 extra
./node_modules/.bin/vitest run --config config/vitest.config.ts \
  src/shared/bots/bot-agent-choices.test.ts \
  src/shared/bots/bot-agent-setup.test.ts \
  src/main/bots/bot-own-skills.test.ts \
  src/main/bots/bot-import.test.ts

# isolation guard (must pass before any live launch)
./node_modules/.bin/vitest run --config config/vitest.config.ts src/main/isolation/pih-isolation.test.ts

# electron build smoke
node config/scripts/desktop-build/execution/run-electron-vite-build.mjs
```

If `pnpm` scripts needed: `pnpm tc:node`, `pnpm tc:cli`, `pnpm tc:web` (per AGENTS while iterating); final gate for the change: `pnpm check:changed` (never `--no-verify`).

### 3.2 Static no-leftover gates (all packets, after merge)

```sh
# removed agents anywhere in production CLI/shared launch/orchestration/bots paths
rg -n "\b(claude|codex|cursor|antigravity|opencode|opencode2|copilot|gemini|grok|muse|omp|dsh|zcode)\b" \
  src/cli src/shared/agent-launch src/shared/agent-session/options \
  src/main/runtime/rpc/methods/orchestration src/main/orchestration src/main/runtime/orchestration \
  src/main/bots src/shared/bots --glob '*.ts' --glob '*.tsx' --glob '!*.test.*' --glob '!*.test-fixture.*'

# identity bleed in production CLI/bots paths
rg -n "~/.orca/bots|ORCA_PI_PREFILL|orca-prefill|ORCA_CLI_SHELL_LAUNCHER.*orca|ORCA_CLI_COMMAND:-orca" src --glob '*.ts' --glob '*.tsx' --glob '!*.test.*'
```

Expected: only intentional legacy read-compat identifiers, each with a comment naming the compatibility reason.

### 3.3 Live smoke (background, reproducible state)

```sh
# hidden Electron / CDP only; no show()/focus
ORCA_BACKGROUND_LAUNCH=1 pnpm dev   # or packaged dev build; then CDP screenshots per $electron skill
```

Smoke checklist:
1. `pih agent installed --json` lists only `pi` (+ shell), `default` resolves to `pi`.
2. `pih orchestration worker-start --agent pi --model <configured provider/id> --effort low --spec "..." --worktree current --json` starts a Pi terminal worker; worker argv/log shows `--model <provider/id> --thinking low`; worker reports ready; `worker-read` returns Pi output.
3. Bot flow: create a bot (`agent` defaults `pi`), send a chat turn, verify Pi process starts in `~/.pih` home; add/change a bot skill file and verify live refresh behavior; verify bot CLI help says `~/.pih/bots`.
4. Item mail / automation: trigger a bot item ask; verify item status/mail flows and Pi extension dialog appears as approval/question card; `orchestration approve` resolves.
5. Isolation: launch Pih inside an Orca terminal with `ORCA_*` set; verify Pih strips host Orca env, uses `~/.pih`, never connects to host Orca sockets/daemon; verify Pi extension env is `PIH_*` and draft prompt seeds correctly.

---

## 4. Risks and Seams with Main-Process Pi Engine

| Seam | Risk | Mitigation |
|---|---|---|
| `src/main/pi/rpc/*` (dialog schema/session adapter) | Shared `AgentSessionPromptResponse` / dialog schema is the contract for approvals; CLI/orchestration cleanup must not change wire shapes | Packet 2 only verifies/maps option ids; any protocol change needs a dedicated main-process Pi engine change (out of Wave 3 Prep C scope). |
| `src/shared/agent-session/options/**` consumed by main native-chat and worker launch | Deleting non-Pi catalogs/maps can break model menus, create-support checks, or persisted option resolution at runtime | Packet 1 keeps Pi exports intact and runs main typecheck + targeted model menu/option tests; grep callers of `getAgentSessionOptionCatalog`/`getAgentSessionOptionLaunchCatalog` before deletion. |
| `TuiAgent` widened literal / `AgentType` open string | Narrowing types too far breaks persisted records (`bot.agent`, `BotAgent`, `AgentType` payloads from older hosts) | Keep `'pi' \| (string & {})` and `isTuiAgent`/`isBotAgent` runtime validation; only prune concrete dead tables/branches. |
| Bot rollback/older-build support + `.orca` bot metadata | Existing bots on disk may contain old agent strings, `.claude` skill folders/links, `.orca` manifests, or removed-agent setups; blind rename loses data | Packet 3 must pick read-old/write-new migration or documented compat; extend isolation guard with fixture homes; never delete user bot folders. |
| Pi prefill env rename (`ORCA_PI_PREFILL` → `PIH_PI_PREFILL`) | Already-running Pi worker sessions or cached managed extension may look for old env/file name | Extension reads new env first, old env fallback for one release; write both extension filenames if needed during transition; verify built output. |
| Pi approval/permission model | Pi chats ask no approvals (`chatAsksNoApprovals('pi') === true`), while terminal Pi workers can emit extension UI prompts; orchestration approve/deny assumes option-carrying prompts | Do not route Pi chat workers through approval-mode admission that expects modes; keep approval logic scoped to actual Pi dialogs with yes/no or select options; verify with live smoke. |
| `worker-opencode-model-preflight` signature changes | `prepareLocalWorkerStart` / federation start are called from multiple worker/federation paths and tests | Packet 2 updates all call sites in one change and runs orchestration vitest + typecheck; no CLI dependency (Packet 1 only removes preference constants). |
| CLI env identity migration (`ORCA_ENVIRONMENT`/`ORCA_CLI_COMMAND` → `PIH_*`) | External scripts/evals (`src/cli/bot-automation-eval/*`, `bot-orchestration-eval/*`) and exported terminal shims may still set `ORCA_*`; changing both sides at once can break eval harnesses | Migrate read order to `PIH_*` then `ORCA_*` fallback; update eval stand-ins and `pih-isolation.test.ts`; keep `stripInheritedOrcaHostEnv` so host Orca vars never select a runtime. |
| `pihd` binding / daemon packaging | Adding or renaming a bin affects packaging, `verify-cli-bin.mjs`, and launch wrappers | Resolve requirement first; if adding, verify packaged/runtime bin checks and daemon socket/label isolation tests. |

---

## 5. Immediate Kickoff Order

1. **Packet 1 first** (or concurrent with 2/3 with explicit file ownership freeze): fixes broken CLI surface (`account`, `claude-teams`, `prepare-codex`), worker-start help, shared dead catalogs. Unblocks clean agent-context snapshot used by acceptance checks.
2. **Packet 2** in parallel: remove OpenCode/Codex worker branches, verify Pi model/effort/approval/resume, clean fixtures.
3. **Packet 3** in parallel: Pi live skills + bot import/skills cleanup + Pi prefill/isolation identity; verify `~/.pih` and env isolation with `pih-isolation.test.ts`.
4. Integration gate: run `pnpm check:changed`, static no-leftover greps (§3.2), isolation guard, build (CLI + Electron), then live smoke (§3.3) with `ORCA_BACKGROUND_LAUNCH=1` and CDP screenshots only.
