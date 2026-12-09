# Pi Desktop Architecture & Protocol Specification

> **Protocol Version:** `1.0.0` (`DAEMON_PROTOCOL_VERSION`)  
> **Grounded Pi Baseline:** `@earendil-works/pi-coding-agent@1.7.0`  
> **Canonical Types:** `packages/shared/src/{pi-rpc,session-tree,timeline,daemon-protocol}.ts`

This document is the authoritative contract for Phase 1 and Phase 2 workers building the Local Pi Daemon and Electron/React Desktop UI.

---

## 1. Package Boundaries

```text
packages/
├── shared   (@pi-desktop/shared)   Pure TS types, runtime guards, strict JSONL helpers (zero runtime deps)
├── daemon   (@pi-desktop/daemon)   Independent Node 24 HTTP+WS daemon, Pi RPC process bridge, session indexer, Git turn-diff tracker
└── desktop  (@pi-desktop/desktop)  Electron main/preload + React 19 / Vite 6 renderer (never spawns Pi or touches ~/.pi directly)
```

### Strict Ownership Rules
- **Renderer (`packages/desktop/src`)** communicates **only** with the Local Daemon over WebSocket (`/ws`) and HTTP (`/health`), plus minimal window/config IPC via `window.piDesktop`. It never spawns `pi`, never reads `~/.pi` directly, and never shells out to `git`.
- **Electron Main (`packages/desktop/electron`)** owns native window chrome (`titleBarStyle: 'hiddenInset'`, macOS vibrancy, traffic lights), secure preload (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`), and optional daemon process supervision.
- **Local Daemon (`packages/daemon`)** runs independently of Electron window lifecycles. Closing or reloading Desktop windows must not kill live Pi sessions; reconnecting clients re-subscribe via `sessions.list_live` and `pi.command` (`get_state`, `get_messages`, `get_entries`, `get_tree`).
- **Shared (`packages/shared`)** is the single source of truth for all wire contracts. Neither `daemon` nor `desktop` may duplicate Pi RPC or Daemon envelope definitions.

---

## 2. Daemon Lifecycle, Ports & Transport

| Setting | Default | Override Env |
|---|---|---|
| Bind Host | `127.0.0.1` | `PI_DESKTOP_DAEMON_HOST` |
| Bind Port | `18420` | `PI_DESKTOP_DAEMON_PORT` |
| Health Endpoint | `GET /health` | — |
| WebSocket Endpoint | `ws://127.0.0.1:18420/ws` | — |
| Pi Agent Dir | `~/.pi/agent` | `PI_CODING_AGENT_DIR` |
| Pi Sessions Dir | `~/.pi/agent/sessions` | `PI_CODING_AGENT_SESSION_DIR` |

- Always bind to loopback (`127.0.0.1`) by default; never expose the daemon on `0.0.0.0`.
- `GET /health` returns HTTP `200` with `DaemonHealthResponse`: `{ ok: true, status: "healthy", daemon: DaemonInfo }`.
- Upon WebSocket connection to `/ws`, the daemon immediately pushes a `daemon.ready` event carrying `DaemonInfo`.
- Shutdown (`SIGINT` / `SIGTERM`): daemon cleanly closes active WebSocket clients (code `1001`) and requests orderly shutdown of every managed `pi --mode rpc` child process before exiting.

---

## 3. WebSocket Message Framing (`Desktop <-> Daemon`)

Every WebSocket text frame is one JSON object conforming to `ClientToDaemonMessage` or `DaemonToClientMessage`. All envelopes carry `version: "1.0.0"`.

### 3.1 Request (`Client -> Daemon`)
```json
{
  "kind": "request",
  "version": "1.0.0",
  "requestId": "req-42",
  "method": "pi.command",
  "params": {
    "sessionId": "sess-handle-1",
    "command": { "type": "get_state" }
  }
}
```

### 3.2 Response (`Daemon -> Client`)
Success:
```json
{
  "kind": "response",
  "version": "1.0.0",
  "requestId": "req-42",
  "method": "pi.command",
  "ok": true,
  "data": {
    "sessionId": "sess-handle-1",
    "response": { "id": "rpc-7", "type": "response", "command": "get_state", "success": true, "data": {} }
  }
}
```
Error:
```json
{
  "kind": "response",
  "version": "1.0.0",
  "requestId": "req-42",
  "method": "pi.command",
  "ok": false,
  "error": { "code": "SESSION_NOT_FOUND", "message": "No active session with id 'sess-handle-1'" }
}
```

### 3.3 Push Event (`Daemon -> Client`)
```json
{
  "kind": "event",
  "version": "1.0.0",
  "event": "pi.event",
  "timestamp": "2026-12-09T11:00:00.000Z",
  "payload": {
    "sessionId": "sess-handle-1",
    "event": { "type": "agent_settled", "aborted": false }
  }
}
```

### 3.4 Method Matrix
| Method | Purpose |
|---|---|
| `daemon.info` | Return `DaemonInfo` (version, protocol, paths, counts) |
| `projects.list` | Discover projects under `~/.pi/agent/sessions/` (with optional git branch & session lists) |
| `sessions.list` | List persisted + live sessions (filterable by `cwd` / `projectDir` / `limit`) |
| `sessions.get_tree` | Parse JSONL session file into enriched `SessionTree` (roots, branches, fork points, labels) |
| `sessions.list_live` | List all currently running daemon-managed `LiveSessionDescriptor`s |
| `sessions.attach` | Spawn or reuse a `pi --mode rpc` subprocess (`new`, `resume`, or `ephemeral`) |
| `sessions.detach` | Unsubscribe client from session events without terminating Pi |
| `sessions.close` | Gracefully shut down the Pi RPC subprocess (`force: true` escalates if needed) |
| `pi.command` | Forward any Pi 1.7.0 `RpcCommandPayload` (daemon injects/correlates internal RPC `id`) |
| `pi.extension_ui_response` | Forward a user's `RpcExtensionUIResponse` to Pi's stdin |
| `timeline.get_turns` | Return `SessionTimelineSummary` for a live/indexed session |
| `timeline.get_file_diff` | Return hunk-level `FileDiffDetail` for a file in a turn (or cumulative) |
| `timeline.get_git_status` | Return `GitWorkingTreeStatus` for a workspace `cwd` |
| `git.revert` | Safely revert a file, turn, or hunk using pre-turn snapshot ref |
| `git.checkout` | Checkout a git ref or restore paths within a workspace |
| `sessions.rename` | Rename a session in desktop metadata and safely append Pi v3 `session_info` when not busy |
| `sessions.delete` | Soft-delete session JSONL file(s) into `.pi-desktop-trash/<trashToken>/` (closing live RPC sessions first) |
| `sessions.restore` | Restore soft-deleted session file(s) from a `trashToken` batch |
| `sessions.update_meta` | Persist desktop sidebar metadata (`pinned`, `archived`, `customTitle`) for a session |
| `sessions.export_markdown` | Render the active branch of a Pi v3 session tree as clean Markdown |
| `projects.add` | Register a workspace directory in desktop metadata (even with 0 existing sessions) |
| `projects.remove` | Remove a custom-added workspace directory from desktop metadata |
| `projects.update_meta` | Persist desktop sidebar metadata (`pinned`, `hidden`) for a project workspace |
| `workspace.list_files` | List workspace files (`git ls-files` or safe recursive walk) with fuzzy/substring query filter |
| `workspace.read_file` | Read a UTF-8 file inside `cwd` with strict symlink/traversal checks, binary detection, and byte cap |
| `workspace.git_branches` | Inspect local Git branches, upstream tracking info, and ahead/behind counts |
| `settings.get` | Return persisted `DesktopSettings` and `settingsPath` |
| `settings.update` | Atomically persist a partial `DesktopSettings` patch and broadcast `settings.updated` |
| `pi.resources` | Inspect Pi skills/extensions/prompts/themes, sanitized settings, and non-sensitive provider auth status |
| `daemon.logs` | Return recent structured `DaemonLogEntry` diagnostics from the daemon ring buffer |

### 3.5 Push Event Matrix
| Event | Payload Summary |
|---|---|
| `daemon.ready` | Initial handshake with `DaemonInfo` |
| `session.lifecycle` | `LiveSessionDescriptor` + transition `reason` (`attached`, `started`, `state_changed`, `detached`, `closed`, `exited`, `error`) |
| `pi.event` | `sessionId` + Pi 1.7.0 `PiRpcEvent` (`JsonAgentSessionEvent \| RpcExtensionErrorEvent`) |
| `pi.extension_ui_request` | `sessionId` + Pi 1.7.0 `RpcExtensionUIRequest` (both blocking dialogs & fire-and-forget UI notices) |
| `pi.stderr` | `sessionId` + raw stderr diagnostic chunk (never parsed as protocol JSON) |
| `pi.process_exit` | `sessionId`, `exitCode`, `signal`, `unexpected`, optional `stderrTail` |
| `session.tree_updated` | `sessionId`, `sessionPath?`, `leafId`, `entryCount` |
| `timeline.turn_diff_updated` | `sessionId` + updated `TurnDiffSnapshot` |
| `projects.updated` | Filesystem watcher or mutation notification when projects/sessions change |
| `settings.updated` | Updated `DesktopSettings` broadcast after `settings.update` |

---

## 4. Pi 1.7.0 `--mode rpc` Bridging Rules

Phase 1 daemon implementers **must** obey every Pi 1.7.0 wire invariant below:

1. **Strict LF-Only JSONL Framing (CRITICAL)**
   - Write stdin records with `serializeJsonlRecord()` (`JSON.stringify(obj) + "\n"`).
   - Read stdout as a UTF-8 stream and split records with `splitJsonlBuffer()` (splits **only** on `\n`, stripping optional preceding `\r`).
   - **NEVER** use Node's `readline` module — `readline` splits on `U+2028` and `U+2029`, which are legal inside JSON strings and will corrupt Pi output.
   - Read stdout continuously to avoid pipe backpressure stalls; honor stdin backpressure on writes.
   - Stdout is strictly protocol JSONL; stderr is diagnostics only (`pi.stderr`).

2. **Correlation & Async Ordering**
   - Daemon generates unique per-process RPC command `id`s (e.g., `rpc-<seq>`) when forwarding `pi.command`, and matches responses by `response.id` rather than arrival order.
   - `bash_execution_update` events echo the originating `bash` command's `id`.
   - Parse failures from malformed stdin return `{ type: "response", command: "parse", success: false, error }` with no `id`.

3. **Run Settlement (`agent_end` vs `agent_settled`)**
   - `prompt` returns `data: { disposition: "started" | "queued" | "handled" }`. If `"handled"` (extension command or input handler consumed it), **no agent run starts** — do not wait for `agent_settled`.
   - `steer` and `follow_up` return `data: { disposition: "handled" | "queued" }`.
   - `agent_end` (`{ messages, willRetry }`) closes one low-level agent loop iteration; retries, overflow compaction recovery, steering, or follow-ups may still continue.
   - `agent_settled` (`{ aborted }`) is the authoritative signal that Pi is completely idle and will not continue automatically.
   - For interactive Esc-to-cancel behavior, send `clear_queue` before `abort` and restore returned `{ steering, followUp }` text to the composer.

4. **Delta-Only `message_update` Streaming**
   - Pi 1.7.0 wire `message_update` omits cumulative `message` and `assistantMessageEvent.partial` snapshots.
   - It carries `{ type: "message_update", usage, assistantMessageEvent }`.
   - `toolcall_start` includes `{ contentIndex, id, toolName }` directly on the wire event.
   - Clients buffer `text_delta` / `thinking_delta` / `toolcall_delta` by `contentIndex`, replace each block on `text_end` / `thinking_end` / `toolcall_end`, and replace the full message on `message_end`.

5. **Compaction & Retry Events (Pi 1.7.0 Exact Names)**
   - Compaction emits `compaction_start` (`reason: "manual" | "threshold" | "overflow"`) and `compaction_end` (NOT `auto_compaction_*`).
   - Assistant retries emit `auto_retry_start` / `auto_retry_end`.
   - Compaction & branch-summary retries emit `summarization_retry_scheduled`, `summarization_retry_attempt_start`, and `summarization_retry_finished`.
   - Nested tool calls (via `ctx.executeTool()`) carry `parentToolCallId` on `tool_execution_start`, `tool_execution_update`, and `tool_execution_end`.

6. **Extension UI Subprotocol Round-Trip**
   - Blocking dialogs (`select`, `confirm`, `input`, `editor`): Daemon tracks pending request IDs (updating `LiveSessionDescriptor.pendingUiRequestCount` and setting status `"waiting_ui"`), pushes `pi.extension_ui_request`, and forwards the client's `pi.extension_ui_response` (`{ type: "extension_ui_response", id, value | confirmed | cancelled: true }`) directly to Pi stdin. Pi does **not** emit a normal `response` record for `extension_ui_response`.
   - If a dialog has a `timeout`, Pi auto-resolves server-side on expiry; clients may display a countdown but do not need to synthesize timeout responses.
   - Fire-and-forget methods (`notify`, `setStatus`, `setWidget`, `setTitle`, `set_editor_text`) expect no response and must not increment `pendingUiRequestCount`.

7. **Orderly Subprocess Shutdown**
   - Close Pi's stdin (EOF) and optionally send `SIGTERM` to trigger graceful disposal. Wait for exit (e.g., 5s grace timeout) before escalating to `SIGKILL` (or a second `SIGTERM`, which forces immediate exit in Pi 1.7.0).

---

## 5. `~/.pi/agent/sessions` Discovery & Compatibility Guarantees

Pi 1.7.0 stores sessions at:
```text
~/.pi/agent/sessions/--<encoded-cwd>--/<timestamp>_<session-id>.jsonl
```
where `<encoded-cwd>` is computed by `encodePiSessionDirName(cwd)`:
1. Resolve/strip trailing path separators.
2. Strip leading `/` or `\`.
3. Replace every `/`, `\`, and `:` with `-`.
4. Wrap with `--` prefix and suffix (e.g., `/Users/alice/app` -> `--Users-alice-app--`).

### Compatibility Invariants
- **Read-only indexing:** The daemon parses `.jsonl` files directly for fast sidebar discovery (`projects.list`, `sessions.list`, `sessions.get_tree`) but **never mutates Pi `.jsonl` files outside Pi itself**. All session writes (messages, labels, forks, clones, renames, compactions) go through Pi RPC commands so terminal `pi --resume` and Pi Desktop remain 100% bidirectionally compatible.
- **Version 3 tree fidelity:** Support all 11 Pi 1.7.0 `SessionEntry` types (`message`, `thinking_level_change`, `model_change`, `usage`, `compaction`, `branch_summary`, `custom`, `custom_message`, `context_edit`, `label`, `session_info`) plus multiple roots (`parentId: null`) and orphaned nodes.
- **Unknown forward-compatibility:** Preserve unknown `UsageEntry.kind`, unknown `CustomEntry.customType`, and unknown future `AgentMessage` roles gracefully without crashing tree parsing.
- **Header-only fast scan:** For project/session listings, scan the first line (`SessionHeader`) and lightweight tail/entry counts without hydrating full tool output payloads in memory.
- **Live session sync:** Prefer Pi's `get_entries` (with durable `since` entry-ID cursor) and `get_tree` for live sessions, emitting `session.tree_updated` when `leafId` or `entryCount` changes.

---

## 6. Turn Diff Capture Contract (`Code Timeline & Review`)

To power the Code Timeline & Review UI without interfering with the user's Git repository state:

1. **Non-Invasive Snapshot Strategy (`git_tree_snapshot`)**
   - For Git repositories, capture working-tree state at `turn_start` (`baseTreeRef`) and at `turn_end` (`afterTreeRef`) using a **temporary index file** (`GIT_INDEX_FILE=<tmp>`):
     1. Seed temporary index from `HEAD` (or empty tree for unborn HEAD).
     2. Stage working-tree tracked + non-ignored untracked files into the temporary index (`git add -A`).
     3. Run `git write-tree` to obtain an immutable tree SHA (`baseTreeRef` / `afterTreeRef`).
     4. Delete the temporary index immediately.
   - **Never** touch the user's `.git/index`, `HEAD`, branches, or `git stash`.
   - Compute per-turn `FileDiffSummary[]` and on-demand `FileDiffDetail` hunks with `git diff --numstat` / `git diff -U3 <baseTreeRef> <afterTreeRef> [-- <filePath>]`.
   - For non-Git directories, degrade gracefully to `fs_hash_fallback` (recording touched files observed in `tool_execution_start/end` for `edit`/`write`/`bash`) or mark `status: "unavailable"` with `unavailableReason`.

2. **Turn Lifecycle & Push Updates**
   - On `turn_start`: capture `baseTreeRef`, create a `TurnDiffSnapshot` with `status: "capturing"`, emit `timeline.turn_diff_updated`.
   - During the turn: record file-mutating tool executions (`edit`, `write`, `bash`, etc.) into `toolTouches`.
   - On `turn_end`: capture `afterTreeRef`, compute changed files (`status: "ready"` if changes exist, `"empty"` if no net file delta), associate `userEntryId` / `assistantEntryId` if available, and emit `timeline.turn_diff_updated`.

3. **Safe Revert Contract (`git.revert`)**
   - Before modifying working-tree files for a `file`, `turn`, or `hunk` revert, capture a `backupTreeRef` of the current working tree so the user can undo any revert.
   - If the target file has diverged from `afterTreeRef` (i.e., user or later turns modified it) and `confirmDirtyOverwrite !== true`, reject with `GIT_ERROR` and details listing conflicting paths.

---

## 7. Phase 2 Desktop Persistence, Workspace Security & Electron Native IPC

1. **Atomic Desktop Metadata & Settings (`<agentDir>`)**
   - `pi-desktop-settings.json` stores `DesktopSettings` atomically via temp-file + `rename`.
   - `pi-desktop-meta.json` stores per-session metadata (`pinned`, `archived`, `customTitle`) and per-project metadata (`pinned`, `hidden`, `customAdded`), merged transparently into `sessions.list` (`cleanTitle`, `pinned`, `archived`) and `projects.list` (`pinned`, `hidden`, `customAdded`).
   - Soft-deleted sessions live in `<sessionsDir>/.pi-desktop-trash/<trashToken>/` alongside `manifest.json` and are strictly ignored by the session indexer and filesystem watcher.

2. **Strict Path Containment & Secret Hygiene**
   - All session file mutations (`sessions.rename`, `sessions.delete`, `sessions.restore`, `sessions.update_meta`, `sessions.export_markdown`) enforce canonical `realpath` containment within `sessionsDir`.
   - `workspace.read_file` enforces canonical `realpath` containment within `cwd`, rejects symlink escapes, detects binary files via null bytes in the first 4KB, and bounds reads to `maxBytes` (default 256KB).
   - `pi.resources` reads `<agentDir>/auth.json`, `<agentDir>/models.json`, and `<agentDir>/settings.json` strictly redacting all credential values, API keys, and OAuth tokens — exposing only provider names, `configured` booleans, `authType`, and model counts.

3. **Electron Preload Bridge (`window.piDesktop`)**
   - Native desktop actions exposed over context-isolated IPC: `openInEditor(targetPath, editor)`, `revealInFinder(targetPath)`, `exportMarkdownFile(defaultFilename, content)`, `restartDaemon()`, and `setWindowTheme(theme)` (neutral `#f5f5f5` / `#0a0a0a` backing).
   - Menu accelerators (`CmdOrCtrl+,` Settings, `CmdOrCtrl+I` Toggle Inspector, `CmdOrCtrl+N` New Session, `CmdOrCtrl+B` Toggle Sidebar, `CmdOrCtrl+K` Command Palette) dispatch through `onShortcut` and dedicated subscriptions (`onOpenSettings`, `onToggleInspector`, `onNewSession`, `onToggleSidebar`, `onCommandPalette`).
