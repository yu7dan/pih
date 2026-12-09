import { useEffect, useMemo, useRef, useState } from "react";
import type { RpcExtensionUIResponse } from "@pi-desktop/shared";
import { Composer } from "./components/composer/Composer.js";
import { FolioRail } from "./components/shell/FolioRail.js";
import {
  ChevronRightIcon,
  CloseIcon,
  SearchIcon,
} from "./components/shell/Icons.js";
import { Titlebar } from "./components/shell/Titlebar.js";
import { WelcomeFolio } from "./components/shell/WelcomeFolio.js";
import { formatClockTime, formatDurationMs } from "./lib/format.js";
import { DaemonProvider } from "./state/DaemonProvider.js";
import type {
  ActiveSessionViewState,
  AssistantTurnItem,
  ExtensionDialogItem,
  ToolCallItem,
} from "./state/types.js";
import { usePiDesktop } from "./state/usePiDesktop.js";

function ToolCallPreview({ tool, depth = 0 }: { tool: ToolCallItem; depth?: number }) {
  const [open, setOpen] = useState(tool.status === "error");

  const argsSummary = useMemo(() => {
    const firstVal = Object.values(tool.arguments)[0];
    if (typeof firstVal === "string") return firstVal;
    const keys = Object.keys(tool.arguments);
    return keys.length > 0 ? keys.join(", ") : "";
  }, [tool.arguments]);

  const resultPreview = useMemo(() => {
    if (tool.resultContent && tool.resultContent.length > 0) {
      return tool.resultContent
        .map((c) => (c.type === "text" ? c.text : `[${c.mimeType}]`))
        .join("\n");
    }
    if (tool.result !== undefined) {
      return typeof tool.result === "string"
        ? tool.result
        : JSON.stringify(tool.result, null, 2);
    }
    if (tool.partialResult !== undefined) {
      return typeof tool.partialResult === "string"
        ? tool.partialResult
        : JSON.stringify(tool.partialResult, null, 2);
    }
    return "";
  }, [tool.partialResult, tool.result, tool.resultContent]);

  return (
    <div
      className="pi-fallback-tool-card"
      data-status={tool.status}
      data-nested={depth > 0 ? "true" : "false"}
    >
      <button
        type="button"
        className="pi-fallback-tool-head"
        data-open={open}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="pi-fallback-tool-status" data-status={tool.status} />
        <span className="pi-fallback-tool-verb pi-mono">{tool.name.toUpperCase()}</span>
        <span className="pi-fallback-tool-arg pi-mono">{argsSummary}</span>
        <span className="pi-fallback-tool-right pi-mono pi-tabular">
          {tool.durationMs !== undefined ? formatDurationMs(tool.durationMs) : tool.status}
          <ChevronRightIcon size={12} className="pi-chevron" />
        </span>
      </button>

      {tool.status === "running" ? <div className="pi-tool-track" /> : null}

      <div className="pi-collapsible" data-open={open ? "true" : "false"}>
        <div className="pi-collapsible-inner">
          <div className="pi-fallback-tool-body pi-mono">
            {Object.keys(tool.arguments).length > 0 ? (
              <pre className="pi-fallback-pre">{JSON.stringify(tool.arguments, null, 2)}</pre>
            ) : tool.rawArgumentsJson ? (
              <pre className="pi-fallback-pre">{tool.rawArgumentsJson}</pre>
            ) : null}
            {resultPreview ? (
              <pre className="pi-fallback-pre pi-fallback-pre-out">
                {resultPreview.slice(0, 4000)}
              </pre>
            ) : null}
          </div>
        </div>
      </div>

      {tool.children.length > 0 ? (
        <div className="pi-fallback-nested-tools">
          {tool.children.map((child) => (
            <ToolCallPreview key={child.id} tool={child} depth={depth + 1} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function AssistantTurnPreview({ turn }: { turn: AssistantTurnItem }) {
  const [thinkingOpen, setThinkingOpen] = useState(false);

  const toolMap = useMemo(() => {
    const map = new Map<string, ToolCallItem>();
    for (const tc of turn.toolCalls) {
      map.set(tc.id, tc);
    }
    return map;
  }, [turn.toolCalls]);

  return (
    <article className="pi-fallback-turn pi-fallback-assistant pi-anim-reveal">
      {turn.blocks.map((block) => {
        if (block.kind === "thinking") {
          const seg = block.segment;
          const isOpen = thinkingOpen || seg.isStreaming;
          return (
            <div key={`think-${block.contentIndex}`} className="pi-fallback-thinking">
              <button
                type="button"
                className="pi-fallback-thinking-head"
                data-open={isOpen}
                aria-expanded={isOpen}
                onClick={() => setThinkingOpen((v) => !v)}
              >
                <span
                  className={`pi-fallback-thinking-label ${seg.isStreaming ? "pi-thinking-text-active" : ""}`}
                >
                  {seg.isStreaming
                    ? "Thinking…"
                    : `Thought${seg.durationMs ? ` · ${formatDurationMs(seg.durationMs)}` : ""}`}
                </span>
                <ChevronRightIcon size={12} className="pi-chevron" />
              </button>
              <div className="pi-collapsible" data-open={isOpen ? "true" : "false"}>
                <div className="pi-collapsible-inner">
                  <div className="pi-fallback-thinking-body">
                    <span
                      className={`pi-fallback-thinking-rail ${seg.isStreaming ? "pi-thinking-rail-active" : ""}`}
                    />
                    <div className="pi-fallback-thinking-text">
                      {seg.redacted ? "[Reasoning redacted]" : seg.text}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        }

        if (block.kind === "toolCall") {
          const tool = toolMap.get(block.toolCallId);
          if (!tool) return null;
          return <ToolCallPreview key={`tc-${tool.id}`} tool={tool} />;
        }

        const seg = block.segment;
        if (!seg.text && !seg.isStreaming) return null;
        return (
          <div key={`txt-${block.contentIndex}`} className="pi-prose pi-fallback-prose">
            {seg.text}
            {seg.isStreaming ? <span className="pi-stream-caret" aria-hidden="true" /> : null}
          </div>
        );
      })}

      {turn.errorMessage ? (
        <div className="pi-fallback-error-note">{turn.errorMessage}</div>
      ) : null}
    </article>
  );
}

function PendingDialogBanner({
  dialog,
  onRespond,
}: {
  dialog: ExtensionDialogItem;
  onRespond: (response: RpcExtensionUIResponse) => Promise<void>;
}) {
  const req = dialog.request;
  const [inputValue, setInputValue] = useState(
    req.method === "editor" ? (req.prefill ?? "") : "",
  );

  useEffect(() => {
    setInputValue(req.method === "editor" ? (req.prefill ?? "") : "");
  }, [req]);

  return (
    <div className="pi-fallback-dialog pi-surface-2 pi-anim-extension" role="dialog">
      <div className="pi-fallback-dialog-head">
        <span className="pi-label-caps">Extension Request · {req.method}</span>
        <button
          type="button"
          className="pi-icon-btn pi-interactive"
          onClick={() =>
            void onRespond({ type: "extension_ui_response", id: req.id, cancelled: true })
          }
          aria-label="Cancel request"
        >
          <CloseIcon size={12} />
        </button>
      </div>
      <div className="pi-fallback-dialog-title">{req.title}</div>

      {req.method === "confirm" ? (
        <>
          <p className="pi-fallback-dialog-msg">{req.message}</p>
          <div className="pi-fallback-dialog-actions">
            <button
              type="button"
              className="pi-btn-primary pi-interactive"
              onClick={() =>
                void onRespond({ type: "extension_ui_response", id: req.id, confirmed: true })
              }
            >
              Approve
            </button>
            <button
              type="button"
              className="pi-btn-subtle pi-interactive"
              onClick={() =>
                void onRespond({ type: "extension_ui_response", id: req.id, confirmed: false })
              }
            >
              Deny
            </button>
          </div>
        </>
      ) : null}

      {req.method === "select" ? (
        <div className="pi-fallback-dialog-options">
          {req.options.map((option, idx) => (
            <button
              key={option}
              type="button"
              className="pi-fallback-select-opt pi-interactive"
              onClick={() =>
                void onRespond({ type: "extension_ui_response", id: req.id, value: option })
              }
            >
              <span className="pi-kbd">{idx + 1}</span>
              <span>{option}</span>
            </button>
          ))}
        </div>
      ) : null}

      {req.method === "input" || req.method === "editor" ? (
        <form
          className="pi-fallback-dialog-form"
          onSubmit={(e) => {
            e.preventDefault();
            void onRespond({ type: "extension_ui_response", id: req.id, value: inputValue });
          }}
        >
          {req.method === "editor" ? (
            <textarea
              className="pi-fallback-dialog-input pi-mono"
              rows={4}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
            />
          ) : (
            <input
              type="text"
              className="pi-fallback-dialog-input"
              placeholder={req.placeholder}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
            />
          )}
          <div className="pi-fallback-dialog-actions">
            <button type="submit" className="pi-btn-primary pi-interactive">
              Submit
            </button>
            <button
              type="button"
              className="pi-btn-subtle pi-interactive"
              onClick={() =>
                void onRespond({ type: "extension_ui_response", id: req.id, cancelled: true })
              }
            >
              Cancel
            </button>
          </div>
        </form>
      ) : null}
    </div>
  );
}

/**
 * Lightweight fallback conversation canvas & pending-dialog host.
 * Phase 1 integration swaps this cleanly for Worker 3's `ConversationStage` & `ExtensionUIHost`.
 */
function FallbackConversationStage({ session }: { session: ActiveSessionViewState }) {
  const { respondExtensionUI, dismissNotification } = usePiDesktop();
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [session.items.length, session.pendingDialogs.length]);

  const activeDialog = session.pendingDialogs[0] ?? null;

  return (
    <div className="pi-stage-scroll">
      <div className="pi-stage-column">
        {session.items.length === 0 ? (
          <div className="pi-stage-empty">
            <span className="pi-label-caps">Session Ready</span>
            <p>
              Connected to <code>{session.cwd}</code>
              {session.model ? ` · ${session.model.name || session.model.id}` : ""}. Enter a prompt
              below or type <code>/</code> for commands.
            </p>
          </div>
        ) : (
          session.items.map((item) => {
            switch (item.kind) {
              case "user":
                return (
                  <article key={item.id} className="pi-fallback-turn pi-anim-reveal">
                    <div className="pi-fallback-turn-meta pi-mono pi-tabular">
                      <span>{formatClockTime(item.timestamp)}</span>
                    </div>
                    <div className="pi-fallback-user-card">
                      <div className="pi-fallback-user-text">{item.text}</div>
                      {item.images.length > 0 ? (
                        <div className="pi-fallback-user-imgs">
                          {item.images.map((img, idx) => (
                            <span key={idx} className="pi-fallback-img-pill pi-mono">
                              {img.mimeType}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </article>
                );

              case "assistant":
                return <AssistantTurnPreview key={item.id} turn={item} />;

              case "bash":
                return (
                  <article key={item.id} className="pi-fallback-turn pi-anim-reveal">
                    <div className="pi-fallback-bash-card" data-status={item.bash.status}>
                      <div className="pi-fallback-bash-head pi-mono">
                        <span className="pi-fallback-bash-badge">SHELL</span>
                        <span className="pi-fallback-bash-cmd">$ {item.bash.command}</span>
                        <span className="pi-tabular">
                          {item.bash.status === "running"
                            ? "running…"
                            : item.bash.exitCode !== undefined
                              ? `exit ${item.bash.exitCode}`
                              : item.bash.status}
                        </span>
                      </div>
                      {item.bash.output ? (
                        <pre className="pi-fallback-pre pi-fallback-pre-out">
                          {item.bash.output.slice(0, 6000)}
                        </pre>
                      ) : null}
                    </div>
                  </article>
                );

              case "compaction":
                return (
                  <div key={item.id} className="pi-fallback-divider pi-mono">
                    <span>Compacted context ({item.tokensBefore} tok before)</span>
                  </div>
                );

              case "branch_summary":
                return (
                  <div key={item.id} className="pi-fallback-divider pi-mono">
                    <span>Branch summary</span>
                  </div>
                );

              case "custom":
                return (
                  <div key={item.id} className="pi-fallback-divider pi-mono">
                    <span>
                      [{item.customType}] {item.content}
                    </span>
                  </div>
                );

              case "system_notice":
                return (
                  <div
                    key={item.id}
                    className="pi-fallback-error-note"
                    data-level={item.level}
                  >
                    <strong>{item.title}</strong>
                    {item.detail ? <pre className="pi-fallback-pre">{item.detail}</pre> : null}
                  </div>
                );
            }
          })
        )}

        {activeDialog ? (
          <PendingDialogBanner dialog={activeDialog} onRespond={respondExtensionUI} />
        ) : null}

        {session.notifications.length > 0 ? (
          <div className="pi-fallback-toasts">
            {session.notifications.map((toast) => (
              <div
                key={toast.id}
                className="pi-fallback-toast pi-surface-3 pi-anim-toast"
                data-type={toast.notifyType}
              >
                <span>{toast.message}</span>
                <button
                  type="button"
                  className="pi-icon-btn"
                  onClick={() => dismissNotification(toast.id)}
                  aria-label="Dismiss notification"
                >
                  <CloseIcon size={11} />
                </button>
              </div>
            ))}
          </div>
        ) : null}

        <div ref={scrollEndRef} className="pi-stage-bottom-spacer" />
      </div>
    </div>
  );
}

/**
 * Lightweight fallback Command Palette (`⌘K`).
 * Phase 1 integration swaps this cleanly for Worker 3's `CommandPalette`.
 */
function FallbackCommandPalette() {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    projects,
    activeSession,
    toggleSidebar,
    toggleTheme,
    startNewSession,
    openFolderAndStartSession,
    compactSession,
    abortRun,
    deselectSession,
  } = usePiDesktop();

  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (commandPaletteOpen) {
      setQuery("");
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [commandPaletteOpen]);

  const actions = useMemo(() => {
    const base: Array<{ id: string; label: string; shortcut?: string; run: () => void }> = [
      {
        id: "open-folder",
        label: "Open Folder & Start New Session…",
        run: () => void openFolderAndStartSession(),
      },
      {
        id: "toggle-sidebar",
        label: "Toggle Folio Navigation Rail",
        shortcut: "⌘B",
        run: toggleSidebar,
      },
      {
        id: "toggle-theme",
        label: "Toggle Dark / Light Theme",
        shortcut: "⌘⇧L",
        run: toggleTheme,
      },
    ];

    if (activeSession) {
      base.unshift(
        {
          id: "compact",
          label: "Compact Active Session Context",
          run: () => void compactSession(),
        },
        {
          id: "abort",
          label: "Abort Active Run & Restore Queue",
          shortcut: "⌘.",
          run: () => void abortRun(),
        },
        {
          id: "welcome",
          label: "Return to Welcome Folio",
          run: deselectSession,
        },
      );
    }

    for (const project of projects.slice(0, 6)) {
      base.push({
        id: `new-${project.id}`,
        label: `New Session in ${project.name}`,
        run: () => void startNewSession(project.cwd),
      });
    }

    const q = query.trim().toLowerCase();
    return q ? base.filter((a) => a.label.toLowerCase().includes(q)) : base;
  }, [
    abortRun,
    activeSession,
    compactSession,
    deselectSession,
    openFolderAndStartSession,
    projects,
    query,
    startNewSession,
    toggleSidebar,
    toggleTheme,
  ]);

  if (!commandPaletteOpen) return null;

  return (
    <div
      className="pi-cmdk-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setCommandPaletteOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") setCommandPaletteOpen(false);
      }}
    >
      <div className="pi-cmdk-dialog pi-surface-3 pi-anim-popover" role="dialog" aria-label="Command Palette">
        <div className="pi-cmdk-search-row">
          <SearchIcon size={14} className="pi-folio-search-icon" />
          <input
            ref={inputRef}
            type="text"
            className="pi-cmdk-input"
            placeholder="Run a workspace command…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && actions[0]) {
                e.preventDefault();
                actions[0].run();
                setCommandPaletteOpen(false);
              }
            }}
          />
          <kbd className="pi-kbd">Esc</kbd>
        </div>
        <div className="pi-cmdk-list">
          {actions.map((action) => (
            <button
              key={action.id}
              type="button"
              className="pi-cmdk-item"
              onClick={() => {
                action.run();
                setCommandPaletteOpen(false);
              }}
            >
              <span>{action.label}</span>
              {action.shortcut ? <kbd className="pi-kbd">{action.shortcut}</kbd> : null}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function DesktopShell() {
  const { activeSession } = usePiDesktop();

  return (
    <div className="pi-shell">
      <Titlebar />
      <div className="pi-workspace">
        <FolioRail />
        <main className="pi-stage">
          {activeSession ? (
            <>
              <FallbackConversationStage session={activeSession} />
              <Composer />
            </>
          ) : (
            <WelcomeFolio />
          )}
        </main>
      </div>
      <FallbackCommandPalette />
    </div>
  );
}

export function App() {
  return (
    <DaemonProvider>
      <DesktopShell />
    </DaemonProvider>
  );
}
