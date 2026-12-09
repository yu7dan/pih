import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
  type KeyboardEvent,
} from "react";
import type { ImageContent, RpcSlashCommand } from "@pi-desktop/shared";
import { formatBytes } from "../../lib/format.js";
import { usePiDesktop } from "../../state/usePiDesktop.js";
import {
  CloseIcon,
  PaperclipIcon,
  SendArrowIcon,
  SlashIcon,
  StopSquareIcon,
  TerminalPromptIcon,
} from "../shell/Icons.js";
import { ModelThinkingBar } from "./ModelThinkingBar.js";
import { SlashCommandMenu } from "./SlashCommandMenu.js";

interface AttachedImage {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  data: string;
  previewUrl: string;
}

type StreamingSendMode = "steer" | "follow_up";
type ComposerVisualMode = "normal" | "steer" | "follow_up" | "shell";

const ALLOWED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

function readImageFile(file: File): Promise<AttachedImage | null> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const commaIdx = result.indexOf(",");
      if (commaIdx === -1) {
        resolve(null);
        return;
      }
      const base64 = result.slice(commaIdx + 1);
      resolve({
        id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: file.name || `image.${file.type.split("/")[1] || "png"}`,
        size: file.size,
        mimeType: file.type,
        data: base64,
        previewUrl: result,
      });
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

export interface ComposerProps {
  /** Hide widgets/queue/status pills already rendered by ConversationStage's TurnStatusBar. */
  hideStageTelemetry?: boolean;
}

export function Composer({ hideStageTelemetry = false }: ComposerProps = {}) {
  const {
    activeSession,
    connectionStatus,
    sendPrompt,
    sendSteer,
    sendFollowUp,
    abortRun,
    runBash,
    setModel,
    setThinkingLevel,
    cycleThinkingLevel,
    compactSession,
    restoredDraft,
  } = usePiDesktop();

  const [text, setText] = useState("");
  const [attachments, setAttachments] = useState<AttachedImage[]>([]);
  const [streamingMode, setStreamingMode] = useState<StreamingSendMode>("steer");
  const [isDragging, setIsDragging] = useState(false);
  const [steerCommitPulse, setSteerCommitPulse] = useState(false);
  const [slashIndex, setSlashIndex] = useState(0);
  const [slashDismissed, setSlashDismissed] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastOverrideSeqRef = useRef<number>(0);
  const lastRestoredSeqRef = useRef<number>(0);

  const isRunning = Boolean(activeSession?.isAgentRunning || activeSession?.isStreaming);
  const isShellMode = text.startsWith("!");
  const visualMode: ComposerVisualMode = isShellMode
    ? "shell"
    : isRunning
      ? streamingMode
      : "normal";

  // Sync extension `set_editor_text` requests into the composer textarea
  useEffect(() => {
    const override = activeSession?.editorTextOverride;
    if (override && override.seq !== lastOverrideSeqRef.current) {
      lastOverrideSeqRef.current = override.seq;
      setText(override.text);
      textareaRef.current?.focus();
    }
  }, [activeSession?.editorTextOverride]);

  // Restore cleared queued messages into textarea after Esc/⌘. abort
  useEffect(() => {
    if (restoredDraft && restoredDraft.seq !== lastRestoredSeqRef.current) {
      lastRestoredSeqRef.current = restoredDraft.seq;
      setText((prev) => (prev.trim() ? `${prev}\n${restoredDraft.text}` : restoredDraft.text));
      textareaRef.current?.focus();
    }
  }, [restoredDraft]);

  // Auto-grow textarea height smoothly without animating layout in loops
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    const nextHeight = Math.min(220, Math.max(42, el.scrollHeight));
    el.style.height = `${nextHeight}px`;
  }, [text]);

  // Slash command filtering driven by Pi's real `get_commands`
  const slashQuery = useMemo(() => {
    if (!text.startsWith("/") || text.includes("\n") || slashDismissed) {
      return null;
    }
    const firstSpace = text.indexOf(" ");
    if (firstSpace !== -1) return null;
    return text.slice(1).toLowerCase();
  }, [text, slashDismissed]);

  const filteredCommands = useMemo<RpcSlashCommand[]>(() => {
    if (slashQuery === null) return [];
    const sessionCommands = activeSession?.commands ?? [];
    if (!slashQuery) return sessionCommands.slice(0, 12);
    return sessionCommands
      .filter(
        (cmd) =>
          cmd.name.toLowerCase().includes(slashQuery) ||
          (cmd.description?.toLowerCase().includes(slashQuery) ?? false),
      )
      .sort((a, b) => {
        const aStarts = a.name.toLowerCase().startsWith(slashQuery) ? 0 : 1;
        const bStarts = b.name.toLowerCase().startsWith(slashQuery) ? 0 : 1;
        return aStarts - bStarts || a.name.localeCompare(b.name);
      })
      .slice(0, 12);
  }, [activeSession?.commands, slashQuery]);

  useEffect(() => {
    setSlashIndex(0);
  }, [slashQuery, filteredCommands.length]);

  const addImageFiles = useCallback(async (files: FileList | File[]) => {
    const list = Array.from(files);
    const loaded = await Promise.all(list.map(readImageFile));
    const valid = loaded.filter((item): item is AttachedImage => item !== null);
    if (valid.length > 0) {
      setAttachments((prev) => [...prev, ...valid]);
    }
  }, []);

  const handlePaste = useCallback(
    (event: ClipboardEvent<HTMLTextAreaElement>) => {
      const items = event.clipboardData?.items;
      if (!items) return;
      const imageFiles: File[] = [];
      for (const item of items) {
        if (item.kind === "file" && ALLOWED_IMAGE_TYPES.has(item.type)) {
          const file = item.getAsFile();
          if (file) imageFiles.push(file);
        }
      }
      if (imageFiles.length > 0) {
        event.preventDefault();
        void addImageFiles(imageFiles);
      }
    },
    [addImageFiles],
  );

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (event.dataTransfer.types.includes("Files")) {
      event.preventDefault();
      setIsDragging(true);
    }
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setIsDragging(false);
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (event.dataTransfer.files?.length) {
      void addImageFiles(event.dataTransfer.files);
    }
  };

  const handleSelectSlashCommand = useCallback((cmd: RpcSlashCommand) => {
    setText(`/${cmd.name} `);
    setSlashDismissed(true);
    textareaRef.current?.focus();
  }, []);

  const handleSubmit = useCallback(
    async (overrideMode?: StreamingSendMode) => {
      if (!activeSession || connectionStatus !== "connected") return;

      const trimmed = text.trim();
      if (!trimmed && attachments.length === 0) return;

      const images: ImageContent[] | undefined =
        attachments.length > 0
          ? attachments.map((a) => ({
              type: "image",
              data: a.data,
              mimeType: a.mimeType,
            }))
          : undefined;

      // Clear immediately for tactile responsiveness
      setText("");
      setAttachments([]);
      setSlashDismissed(false);

      // Direct `!bash` mode (`!!` excludes from model context per Pi convention)
      if (trimmed.startsWith("!")) {
        const excludeFromContext = trimmed.startsWith("!!");
        const command = trimmed.replace(/^!{1,2}\s*/, "");
        if (command) {
          await runBash(command, excludeFromContext);
        }
        return;
      }

      // Built-in convenience shortcut for `/compact` when not overridden by extension
      if (trimmed === "/compact" || trimmed.startsWith("/compact ")) {
        const customInstructions = trimmed.slice("/compact".length).trim() || undefined;
        await compactSession(customInstructions);
        return;
      }

      if (isRunning) {
        const mode = overrideMode ?? streamingMode;
        if (mode === "steer") {
          setSteerCommitPulse(true);
          window.setTimeout(() => setSteerCommitPulse(false), 260);
          await sendSteer(trimmed, images);
        } else {
          await sendFollowUp(trimmed, images);
        }
        return;
      }

      await sendPrompt(trimmed, images);
    },
    [
      activeSession,
      attachments,
      compactSession,
      connectionStatus,
      isRunning,
      runBash,
      sendFollowUp,
      sendPrompt,
      sendSteer,
      streamingMode,
      text,
    ],
  );

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // Slash autocomplete keyboard navigation
    if (filteredCommands.length > 0) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setSlashIndex((i) => (i + 1) % filteredCommands.length);
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setSlashIndex((i) => (i - 1 + filteredCommands.length) % filteredCommands.length);
        return;
      }
      if (event.key === "Tab" || (event.key === "Enter" && !event.shiftKey)) {
        const chosen = filteredCommands[slashIndex];
        if (chosen) {
          event.preventDefault();
          handleSelectSlashCommand(chosen);
          return;
        }
      }
      if (event.key === "Escape") {
        event.preventDefault();
        setSlashDismissed(true);
        return;
      }
    }

    // ⇧Tab cycles thinking depth directly from composer
    if (event.key === "Tab" && event.shiftKey) {
      event.preventDefault();
      void cycleThinkingLevel();
      return;
    }

    // Esc aborts when running and textarea is empty
    if (event.key === "Escape" && isRunning && !text.trim()) {
      event.preventDefault();
      void abortRun();
      return;
    }

    // Enter sends (Shift+Enter inserts newline; Alt+Enter sends alternate streaming mode)
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      if (isRunning && event.altKey) {
        const altMode: StreamingSendMode = streamingMode === "steer" ? "follow_up" : "steer";
        void handleSubmit(altMode);
      } else {
        void handleSubmit();
      }
    }
  };

  if (!activeSession) {
    return null;
  }

  const aboveWidgets = Object.values(activeSession.widgets).filter(
    (w) => w.placement === "aboveEditor",
  );
  const belowWidgets = Object.values(activeSession.widgets).filter(
    (w) => w.placement === "belowEditor",
  );
  const statusPills = Object.values(activeSession.statusPills);
  const queuedSteers = activeSession.queued.steering;
  const queuedFollowUps = activeSession.queued.followUp;
  const totalQueued = queuedSteers.length + queuedFollowUps.length;
  const canSubmit =
    connectionStatus === "connected" && (text.trim().length > 0 || attachments.length > 0);

  const placeholder = isShellMode
    ? "Run shell command in project directory…"
    : isRunning
      ? streamingMode === "steer"
        ? "Steer Pi mid-flight (Enter to steer · ⌥Enter to queue follow-up)…"
        : "Queue a follow-up for after this run (Enter to queue · ⌥Enter to steer)…"
      : "Ask Pi, type / for commands, or ! for local shell…";

  const submitLabel = isShellMode
    ? "Run"
    : isRunning
      ? streamingMode === "steer"
        ? "Steer"
        : "Queue"
      : "Send";

  return (
    <div className="pi-composer-dock">
      <div className="pi-composer-column">
        {/* Extension Widgets Above Editor */}
        {!hideStageTelemetry && aboveWidgets.length > 0 ? (
          <div className="pi-widget-stack">
            {aboveWidgets.map((w) => (
              <div key={w.key} className="pi-widget-strip pi-mono">
                {w.lines.map((line, i) => (
                  <div key={`${w.key}-${i}`}>{line}</div>
                ))}
              </div>
            ))}
          </div>
        ) : null}

        {/* Queued Steers / Follow-ups Banner */}
        {!hideStageTelemetry && totalQueued > 0 ? (
          <div className="pi-queue-banner" aria-label="Queued messages">
            {queuedSteers.map((msg, idx) => (
              <div key={`steer-${idx}`} className="pi-queue-card pi-anim-queue-item" data-kind="steer">
                <span className="pi-queue-badge pi-mono">STEER</span>
                <span className="pi-queue-text">{msg}</span>
              </div>
            ))}
            {queuedFollowUps.map((msg, idx) => (
              <div
                key={`follow-${idx}`}
                className="pi-queue-card pi-anim-queue-item"
                data-kind="follow_up"
              >
                <span className="pi-queue-badge pi-mono">QUEUE</span>
                <span className="pi-queue-text">{msg}</span>
              </div>
            ))}
          </div>
        ) : null}

        {/* Slash Command Autocomplete Popover */}
        {filteredCommands.length > 0 ? (
          <SlashCommandMenu
            commands={filteredCommands}
            selectedIndex={slashIndex}
            onSelect={handleSelectSlashCommand}
            onHoverIndex={setSlashIndex}
          />
        ) : null}

        {/* Elevated Composer Shell */}
        <div
          className={[
            "pi-composer-shell",
            visualMode === "steer" ? "pi-steer-sweep" : "",
            steerCommitPulse ? "pi-anim-steer-commit" : "",
          ]
            .filter(Boolean)
            .join(" ")}
          data-mode={visualMode}
          data-dragging={isDragging ? "true" : "false"}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          {/* Mode Ribbon (Steer / Follow-up / Shell) */}
          {visualMode !== "normal" ? (
            <div className="pi-composer-mode-bar" data-mode={visualMode}>
              {visualMode === "shell" ? (
                <span className="pi-mode-badge pi-mono" data-mode="shell">
                  <TerminalPromptIcon size={11} />
                  <span>
                    {text.startsWith("!!")
                      ? "SHELL · excluded from context"
                      : "SHELL · local cwd"}
                  </span>
                </span>
              ) : (
                <>
                  <span className="pi-mode-badge pi-mono" data-mode={visualMode}>
                    {visualMode === "steer"
                      ? "STEER · interrupts after tool"
                      : "QUEUE · runs after turn"}
                  </span>

                  <div className="pi-mode-switch" role="tablist" aria-label="Streaming send mode">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={streamingMode === "steer"}
                      className="pi-mode-switch-btn pi-interactive"
                      data-active={streamingMode === "steer"}
                      data-kind="steer"
                      onClick={() => setStreamingMode("steer")}
                    >
                      Steer
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={streamingMode === "follow_up"}
                      className="pi-mode-switch-btn pi-interactive"
                      data-active={streamingMode === "follow_up"}
                      data-kind="follow_up"
                      onClick={() => setStreamingMode("follow_up")}
                    >
                      Follow-up
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : null}

          {/* Image Attachment Tray */}
          {attachments.length > 0 ? (
            <div className="pi-attachment-tray">
              {attachments.map((img) => (
                <div key={img.id} className="pi-attachment-chip">
                  <img
                    src={img.previewUrl}
                    alt={img.name}
                    className="pi-attachment-thumb"
                  />
                  <span className="pi-attachment-meta">
                    <span className="pi-attachment-name">{img.name}</span>
                    <span className="pi-attachment-size pi-mono pi-tabular">
                      {formatBytes(img.size)}
                    </span>
                  </span>
                  <button
                    type="button"
                    className="pi-attachment-remove pi-interactive"
                    onClick={() =>
                      setAttachments((prev) => prev.filter((item) => item.id !== img.id))
                    }
                    aria-label={`Remove ${img.name}`}
                  >
                    <CloseIcon size={11} />
                  </button>
                </div>
              ))}
            </div>
          ) : null}

          {/* Textarea Input Row */}
          <div className="pi-composer-input-row">
            {isShellMode ? (
              <span className="pi-composer-shell-glyph pi-mono" aria-hidden="true">
                ❯
              </span>
            ) : null}
            <textarea
              ref={textareaRef}
              className={`pi-composer-textarea ${isShellMode ? "pi-mono" : ""}`}
              rows={1}
              value={text}
              placeholder={placeholder}
              onChange={(e) => {
                setText(e.target.value);
                setSlashDismissed(false);
              }}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              aria-label="Pi prompt composer"
            />
          </div>

          {/* Footer Instrument Bar */}
          <div className="pi-composer-footer">
            <div className="pi-composer-footer-left">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                multiple
                hidden
                onChange={(e) => {
                  if (e.target.files?.length) {
                    void addImageFiles(e.target.files);
                    e.target.value = "";
                  }
                }}
              />

              <button
                type="button"
                className="pi-composer-tool-btn pi-interactive"
                onClick={() => fileInputRef.current?.click()}
                title="Attach image (or drag & drop / paste ⌘V)"
                aria-label="Attach image"
              >
                <PaperclipIcon size={14} />
              </button>

              <button
                type="button"
                className="pi-composer-tool-btn pi-interactive"
                data-active={text.startsWith("/")}
                onClick={() => {
                  setSlashDismissed(false);
                  setText((prev) => (prev.startsWith("/") ? prev : `/${prev}`));
                  textareaRef.current?.focus();
                }}
                title="Slash commands & skills (/)"
                aria-label="Insert slash command"
              >
                <SlashIcon size={13} />
              </button>

              <button
                type="button"
                className="pi-composer-tool-btn pi-interactive"
                data-active={isShellMode}
                onClick={() => {
                  setText((prev) => (prev.startsWith("!") ? prev.slice(1) : `!${prev}`));
                  textareaRef.current?.focus();
                }}
                title="Toggle direct !bash shell mode"
                aria-label="Toggle shell mode"
              >
                <TerminalPromptIcon size={13} />
              </button>

              <span className="pi-composer-divider" aria-hidden="true" />

              <ModelThinkingBar
                currentModel={activeSession.model}
                availableModels={activeSession.availableModels}
                thinkingLevel={activeSession.thinkingLevel}
                availableThinkingLevels={activeSession.availableThinkingLevels}
                onSelectModel={setModel}
                onSelectThinkingLevel={setThinkingLevel}
                disabled={connectionStatus !== "connected"}
              />
            </div>

            <div className="pi-composer-footer-right">
              {totalQueued > 0 ? (
                <span className="pi-composer-queued-pill pi-mono pi-tabular">
                  {totalQueued} queued
                </span>
              ) : null}

              {isRunning ? (
                <button
                  type="button"
                  className="pi-abort-btn pi-interactive"
                  onClick={() => void abortRun()}
                  title="Abort active run and restore queued text (Esc / ⌘.)"
                >
                  <StopSquareIcon size={11} />
                  <span>Abort</span>
                </button>
              ) : null}

              <button
                type="button"
                className="pi-submit-btn pi-interactive"
                data-mode={visualMode}
                disabled={!canSubmit}
                onClick={() => void handleSubmit()}
                title={`${submitLabel} (Enter)`}
              >
                <span>{submitLabel}</span>
                <SendArrowIcon size={13} />
              </button>
            </div>
          </div>
        </div>

        {/* Status Pills & Below-Editor Widgets */}
        {(!hideStageTelemetry && statusPills.length > 0) || belowWidgets.length > 0 ? (
          <div className="pi-composer-below-meta">
            {!hideStageTelemetry && statusPills.length > 0 ? (
              <div className="pi-status-pills-row">
                {statusPills.map((pill) => (
                  <span key={pill.key} className="pi-ext-status-pill pi-mono">
                    {pill.text}
                  </span>
                ))}
              </div>
            ) : null}
            {belowWidgets.map((w) => (
              <div key={w.key} className="pi-widget-strip pi-mono">
                {w.lines.map((line, i) => (
                  <div key={`${w.key}-${i}`}>{line}</div>
                ))}
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
