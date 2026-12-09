import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
  type KeyboardEvent,
  type Ref,
} from "react";
import type { ImageContent, RpcSlashCommand, WorkspaceFileEntry } from "@pi-desktop/shared";
import { AtSign, Paperclip, Slash, Terminal } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { usePiDesktop } from "../../state/usePiDesktop.js";
import { useWorkspaceOps } from "../../state/useWorkspaceOps.js";
import { resolveSpring, SPRING_SNAPPY } from "../primitives/index.js";
import {
  ALLOWED_IMAGE_TYPES,
  AttachmentStrip,
  readImageFile,
  type AttachedImage,
} from "./AttachmentStrip.js";
import {
  applyFileMentionReplacement,
  extractFileMentionTrigger,
  extractSlashTrigger,
  insertFilePathIntoDraft,
} from "./file-mention.js";
import { FileMentionMenu } from "./FileMentionMenu.js";
import { ModelThinkingBar } from "./ModelThinkingBar.js";
import {
  PrimaryActionControl,
  type PrimaryActionMode,
} from "./PrimaryActionControl.js";
import { SlashCommandMenu } from "./SlashCommandMenu.js";

type StreamingSendMode = "steer" | "follow_up";

export interface ComposerHandle {
  focus: () => void;
  insertFilePath: (relativePath: string) => void;
  setDraft: (nextText: string) => void;
}

export interface ComposerProps {
  /** Hide widgets/queue/status pills already rendered by ConversationStage's TurnStatusBar. */
  hideStageTelemetry?: boolean;
  /** Optional imperative handle for Inspector / App integration. */
  composerRef?: Ref<ComposerHandle>;
  /** Optional callback receiving a stable file-path insertion helper. */
  onRegisterInsertFilePath?: (inserter: (relativePath: string) => void) => void;
}

export function Composer({
  hideStageTelemetry = false,
  composerRef,
  onRegisterInsertFilePath,
}: ComposerProps = {}) {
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
  const workspaceOps = useWorkspaceOps();
  const reducedMotion = useReducedMotion();
  const snappyTransition = resolveSpring(SPRING_SNAPPY, reducedMotion);

  const [text, setText] = useState("");
  const [cursorIndex, setCursorIndex] = useState(0);
  const [attachments, setAttachments] = useState<AttachedImage[]>([]);
  const [isDragging, setIsDragging] = useState(false);

  const [slashIndex, setSlashIndex] = useState(0);
  const [slashDismissed, setSlashDismissed] = useState(false);

  const [mentionDismissed, setMentionDismissed] = useState(false);
  const [mentionFiles, setMentionFiles] = useState<WorkspaceFileEntry[]>([]);
  const [mentionLoading, setMentionLoading] = useState(false);
  const [mentionIndex, setMentionIndex] = useState(0);
  const mentionReqSeqRef = useRef(0);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastOverrideSeqRef = useRef<number>(0);
  const lastRestoredSeqRef = useRef<number>(0);

  const isRunning = Boolean(activeSession?.isAgentRunning || activeSession?.isStreaming);
  const isShellMode = text.startsWith("!");
  const isUntrackedShell = text.startsWith("!!");

  const insertFilePath = useCallback((relativePath: string) => {
    setText((prev) => {
      const next = insertFilePathIntoDraft(prev, relativePath);
      setCursorIndex(next.length);
      return next;
    });
    setMentionDismissed(false);
    requestAnimationFrame(() => textareaRef.current?.focus());
  }, []);

  useImperativeHandle(
    composerRef,
    () => ({
      focus: () => textareaRef.current?.focus(),
      insertFilePath,
      setDraft: (nextText: string) => {
        setText(nextText);
        setCursorIndex(nextText.length);
      },
    }),
    [insertFilePath],
  );

  useEffect(() => {
    onRegisterInsertFilePath?.(insertFilePath);
  }, [insertFilePath, onRegisterInsertFilePath]);

  useEffect(() => {
    const override = activeSession?.editorTextOverride;
    if (override && override.seq !== lastOverrideSeqRef.current) {
      lastOverrideSeqRef.current = override.seq;
      setText(override.text);
      setCursorIndex(override.text.length);
      textareaRef.current?.focus();
    }
  }, [activeSession?.editorTextOverride]);

  useEffect(() => {
    if (restoredDraft && restoredDraft.seq !== lastRestoredSeqRef.current) {
      lastRestoredSeqRef.current = restoredDraft.seq;
      setText((prev) => {
        const next = prev.trim() ? `${prev}\n${restoredDraft.text}` : restoredDraft.text;
        setCursorIndex(next.length);
        return next;
      });
      textareaRef.current?.focus();
    }
  }, [restoredDraft]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(220, Math.max(40, el.scrollHeight))}px`;
  }, [text]);

  const slashQuery = useMemo(
    () => (slashDismissed ? null : extractSlashTrigger(text)),
    [slashDismissed, text],
  );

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

  const mentionTrigger = useMemo(() => {
    if (mentionDismissed || filteredCommands.length > 0 || isShellMode) return null;
    return extractFileMentionTrigger(text, cursorIndex);
  }, [cursorIndex, filteredCommands.length, isShellMode, mentionDismissed, text]);

  const mentionOpen = mentionTrigger !== null && connectionStatus === "connected";

  useEffect(() => {
    if (!mentionOpen || !activeSession?.cwd || !mentionTrigger) {
      setMentionFiles([]);
      setMentionLoading(false);
      return;
    }

    const reqId = ++mentionReqSeqRef.current;
    setMentionLoading(true);
    const timer = window.setTimeout(() => {
      void workspaceOps
        .listWorkspaceFiles(activeSession.cwd, {
          query: mentionTrigger.query || undefined,
          maxResults: 12,
        })
        .then((res) => {
          if (mentionReqSeqRef.current !== reqId) return;
          setMentionFiles(res.files);
          setMentionIndex(0);
        })
        .catch(() => {
          if (mentionReqSeqRef.current === reqId) setMentionFiles([]);
        })
        .finally(() => {
          if (mentionReqSeqRef.current === reqId) setMentionLoading(false);
        });
    }, 110);

    return () => window.clearTimeout(timer);
  }, [activeSession?.cwd, mentionOpen, mentionTrigger?.query, workspaceOps]);

  const addImageFiles = useCallback(async (files: FileList | File[]) => {
    const loaded = await Promise.all(Array.from(files).map(readImageFile));
    const valid = loaded.filter((item): item is AttachedImage => item !== null);
    if (valid.length > 0) setAttachments((prev) => [...prev, ...valid]);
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

  const handleSelectSlashCommand = useCallback((cmd: RpcSlashCommand) => {
    const next = `/${cmd.name} `;
    setText(next);
    setCursorIndex(next.length);
    setSlashDismissed(true);
    textareaRef.current?.focus();
  }, []);

  const handleSelectMention = useCallback(
    (entry: WorkspaceFileEntry) => {
      if (!mentionTrigger) return;
      const { nextText, nextCursor } = applyFileMentionReplacement(
        text,
        mentionTrigger,
        entry.relativePath,
      );
      setText(nextText);
      setCursorIndex(nextCursor);
      setMentionDismissed(false);
      requestAnimationFrame(() => {
        const el = textareaRef.current;
        if (!el) return;
        el.focus();
        el.setSelectionRange(nextCursor, nextCursor);
      });
    },
    [mentionTrigger, text],
  );

  const handleTriggerFileMention = useCallback(() => {
    const pos = textareaRef.current?.selectionStart ?? text.length;
    const before = text.slice(0, pos);
    const after = text.slice(pos);
    const prefix = before.length > 0 && !/\s$/.test(before) ? " @" : "@";
    const nextText = `${before}${prefix}${after}`;
    const nextCursor = before.length + prefix.length;
    setText(nextText);
    setCursorIndex(nextCursor);
    setMentionDismissed(false);
    requestAnimationFrame(() => {
      const target = textareaRef.current;
      if (!target) return;
      target.focus();
      target.setSelectionRange(nextCursor, nextCursor);
    });
  }, [text]);

  const handleSubmit = useCallback(
    async (streamMode: StreamingSendMode = "steer") => {
      if (!activeSession || connectionStatus !== "connected") return;
      const trimmed = text.trim();
      if (!trimmed && attachments.length === 0) return;

      const images: ImageContent[] | undefined =
        attachments.length > 0
          ? attachments.map((img) => ({
              type: "image",
              data: img.data,
              mimeType: img.mimeType,
            }))
          : undefined;

      setText("");
      setCursorIndex(0);
      setAttachments([]);
      setSlashDismissed(false);
      setMentionDismissed(false);

      if (trimmed.startsWith("!")) {
        const command = trimmed.replace(/^!{1,2}\s*/, "");
        if (command) await runBash(command, trimmed.startsWith("!!"));
        return;
      }

      if (trimmed === "/compact" || trimmed.startsWith("/compact ")) {
        await compactSession(trimmed.slice("/compact".length).trim() || undefined);
        return;
      }

      if (isRunning) {
        if (streamMode === "follow_up") await sendFollowUp(trimmed, images);
        else await sendSteer(trimmed, images);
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
      text,
    ],
  );

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (mentionOpen && mentionFiles.length > 0) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setMentionIndex((idx) => (idx + 1) % mentionFiles.length);
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setMentionIndex((idx) => (idx - 1 + mentionFiles.length) % mentionFiles.length);
        return;
      }
      if (event.key === "Tab" || (event.key === "Enter" && !event.shiftKey)) {
        const chosen = mentionFiles[mentionIndex];
        if (chosen) {
          event.preventDefault();
          handleSelectMention(chosen);
          return;
        }
      }
      if (event.key === "Escape") {
        event.preventDefault();
        setMentionDismissed(true);
        return;
      }
    }

    if (filteredCommands.length > 0) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setSlashIndex((idx) => (idx + 1) % filteredCommands.length);
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setSlashIndex((idx) => (idx - 1 + filteredCommands.length) % filteredCommands.length);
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

    if (event.key === "Tab" && event.shiftKey) {
      event.preventDefault();
      void cycleThinkingLevel();
      return;
    }

    if (event.key === "Escape" && isRunning && !text.trim()) {
      event.preventDefault();
      void abortRun();
      return;
    }

    if (event.key === "Enter" && !event.nativeEvent.isComposing) {
      if (
        isRunning &&
        (event.altKey || (event.shiftKey && !text.includes("\n") && text.trim().length > 0))
      ) {
        event.preventDefault();
        void handleSubmit("follow_up");
        return;
      }
      if (!event.shiftKey) {
        event.preventDefault();
        void handleSubmit("steer");
      }
    }
  };

  if (!activeSession) return null;

  const aboveWidgets = Object.values(activeSession.widgets).filter(
    (w) => w.placement === "aboveEditor",
  );
  const belowWidgets = Object.values(activeSession.widgets).filter(
    (w) => w.placement === "belowEditor",
  );
  const statusPills = Object.values(activeSession.statusPills);
  const totalQueued =
    activeSession.queued.steering.length + activeSession.queued.followUp.length;
  const hasContent = text.trim().length > 0 || attachments.length > 0;
  const isConnected = connectionStatus === "connected";

  const actionMode: PrimaryActionMode = isRunning
    ? hasContent
      ? "streaming-steer"
      : "streaming-stop"
    : !hasContent
      ? "idle-empty"
      : isShellMode
        ? "shell-ready"
        : "idle-ready";

  const placeholder = isShellMode
    ? "Run shell command in workspace…"
    : isRunning
      ? "Steer mid-flight (⏎) or queue follow-up (⇧⏎)…"
      : "Ask Pi, type @ for files, / for commands, or ! for shell…";

  return (
    <div className="pi-composer-dock">
      <div className="pi-composer-column">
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

        <FileMentionMenu
          open={mentionOpen}
          query={mentionTrigger?.query ?? ""}
          files={mentionFiles}
          loading={mentionLoading}
          selectedIndex={mentionIndex}
          onSelect={handleSelectMention}
          onHoverIndex={setMentionIndex}
        />

        <SlashCommandMenu
          commands={filteredCommands}
          selectedIndex={slashIndex}
          onSelect={handleSelectSlashCommand}
          onHoverIndex={setSlashIndex}
        />

        <div
          className="pi-composer-shell"
          data-shell={isShellMode ? "true" : "false"}
          data-dragging={isDragging ? "true" : "false"}
          onDragOver={(event: DragEvent<HTMLDivElement>) => {
            if (event.dataTransfer.types.includes("Files")) {
              event.preventDefault();
              setIsDragging(true);
            }
          }}
          onDragLeave={(event: DragEvent<HTMLDivElement>) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
              setIsDragging(false);
            }
          }}
          onDrop={(event: DragEvent<HTMLDivElement>) => {
            event.preventDefault();
            setIsDragging(false);
            if (event.dataTransfer.files?.length) void addImageFiles(event.dataTransfer.files);
          }}
        >
          <AnimatePresence initial={false}>
            {isShellMode ? (
              <motion.div
                key="shell-ribbon"
                className="pi-composer-mode-bar"
                initial={reducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                animate={reducedMotion ? { opacity: 1 } : { opacity: 1, height: "auto" }}
                exit={reducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                transition={snappyTransition}
              >
                <span className="pi-composer-shell-pill pi-mono">
                  <Terminal size={11} strokeWidth={1.65} aria-hidden="true" />
                  <span>
                    {isUntrackedShell
                      ? "shell · excluded from context"
                      : "shell · workspace cwd"}
                  </span>
                </span>
                <button
                  type="button"
                  className="pi-composer-mode-exit pi-interactive"
                  onClick={() => {
                    setText((prev) => prev.replace(/^!{1,2}/, ""));
                    textareaRef.current?.focus();
                  }}
                >
                  Exit
                </button>
              </motion.div>
            ) : null}
          </AnimatePresence>

          <AttachmentStrip
            attachments={attachments}
            onRemove={(id) =>
              setAttachments((prev) => prev.filter((item) => item.id !== id))
            }
          />

          <div className="pi-composer-input-row">
            {isShellMode ? (
              <span className="pi-composer-shell-glyph pi-mono" aria-hidden="true">
                $
              </span>
            ) : null}
            <textarea
              ref={textareaRef}
              className={`pi-composer-textarea ${isShellMode ? "pi-mono" : ""}`}
              rows={1}
              value={text}
              placeholder={placeholder}
              onChange={(event) => {
                setText(event.target.value);
                setCursorIndex(event.target.selectionStart ?? event.target.value.length);
                setSlashDismissed(false);
                setMentionDismissed(false);
              }}
              onClick={(event) =>
                setCursorIndex(event.currentTarget.selectionStart ?? text.length)
              }
              onKeyUp={(event) =>
                setCursorIndex(event.currentTarget.selectionStart ?? text.length)
              }
              onSelect={(event) =>
                setCursorIndex(event.currentTarget.selectionStart ?? text.length)
              }
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              aria-label="Pi prompt composer"
            />
          </div>

          <div className="pi-composer-footer">
            <div className="pi-composer-footer-left">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                multiple
                hidden
                onChange={(event) => {
                  if (event.target.files?.length) {
                    void addImageFiles(event.target.files);
                    event.target.value = "";
                  }
                }}
              />

              <button
                type="button"
                className="pi-composer-tool-btn pi-interactive"
                onClick={() => fileInputRef.current?.click()}
                title="Attach image (drag & drop or paste ⌘V)"
                aria-label="Attach image"
              >
                <Paperclip size={14} strokeWidth={1.6} />
              </button>

              <button
                type="button"
                className="pi-composer-tool-btn pi-interactive"
                data-active={mentionOpen}
                onClick={handleTriggerFileMention}
                title="Mention workspace file (@)"
                aria-label="Insert file mention"
              >
                <AtSign size={14} strokeWidth={1.6} />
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
                <Slash size={13} strokeWidth={1.6} />
              </button>

              <button
                type="button"
                className="pi-composer-tool-btn pi-interactive"
                data-active={isShellMode}
                onClick={() => {
                  setText((prev) => (prev.startsWith("!") ? prev.slice(1) : `!${prev}`));
                  textareaRef.current?.focus();
                }}
                title="Toggle local !shell mode"
                aria-label="Toggle shell mode"
              >
                <Terminal size={13} strokeWidth={1.6} />
              </button>

              <span className="pi-composer-divider" aria-hidden="true" />

              <ModelThinkingBar
                currentModel={activeSession.model}
                availableModels={activeSession.availableModels}
                thinkingLevel={activeSession.thinkingLevel}
                availableThinkingLevels={activeSession.availableThinkingLevels}
                onSelectModel={setModel}
                onSelectThinkingLevel={setThinkingLevel}
                disabled={!isConnected}
              />
            </div>

            <PrimaryActionControl
              mode={actionMode}
              totalQueued={totalQueued}
              isConnected={isConnected}
              onSendOrSteer={() => void handleSubmit("steer")}
              onQueueFollowUp={() => void handleSubmit("follow_up")}
              onAbort={() => void abortRun()}
            />
          </div>
        </div>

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
