import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { ChevronRight, Copy, CornerDownLeft, Square } from "lucide-react";
import { useActiveSession, usePiDesktop, type BashExecutionItem } from "../../state/index.js";
import {
  MorphButton,
  OdometerNumber,
  ProgressRing,
  SpringCollapse,
  type MorphButtonState,
} from "../primitives/index.js";
import {
  extractBashHistoryFromItems,
  formatShortTime,
} from "./inspector-helpers.js";

interface BashHistoryCardProps {
  readonly entry: BashExecutionItem;
  readonly defaultOpen: boolean;
}

function BashHistoryCard({ entry, defaultOpen }: BashHistoryCardProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [copyState, setCopyState] = useState<MorphButtonState>("idle");

  const handleCopy = useCallback(async () => {
    const payload = entry.output || `$ ${entry.command}`;
    try {
      await navigator.clipboard.writeText(payload);
      setCopyState("success");
    } catch {
      setCopyState("error");
    } finally {
      setTimeout(() => setCopyState("idle"), 1500);
    }
  }, [entry.command, entry.output]);

  const statusTone =
    entry.status === "running"
      ? "running"
      : entry.status === "cancelled"
        ? "warning"
        : entry.exitCode === 0
          ? "success"
          : "error";

  return (
    <div className="pi-term-card" data-open={open ? "true" : "false"}>
      <button
        type="button"
        className="pi-term-card__head"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <ChevronRight size={12} strokeWidth={1.75} className="pi-chevron pi-term-card__chev" />
        <span className="pi-term-card__cmd pi-mono" title={entry.command}>
          <span className="pi-term-card__prompt">$</span> {entry.command}
        </span>
        <span className="pi-term-card__meta">
          {entry.excludeFromContext ? (
            <span className="pi-term-badge" title="Excluded from LLM context">
              local
            </span>
          ) : null}
          {entry.status === "running" ? (
            <ProgressRing progress={0} indeterminate size={12} strokeWidth={2} />
          ) : (
            <span className="pi-term-exit pi-mono pi-tabular" data-tone={statusTone}>
              {entry.status === "cancelled" ? "stop" : `exit ${entry.exitCode ?? 0}`}
            </span>
          )}
        </span>
      </button>

      <SpringCollapse open={open}>
        <div className="pi-term-card__body">
          <div className="pi-term-card__bar">
            <span className="pi-term-card__time pi-mono">
              {formatShortTime(entry.timestamp)}
            </span>
            <MorphButton
              size="sm"
              variant="ghost"
              state={copyState}
              idleLabel="Copy output"
              successLabel="Copied"
              errorLabel="Failed"
              idleIcon={<Copy size={12} strokeWidth={1.75} />}
              onClick={() => void handleCopy()}
            />
          </div>
          <pre className="pi-term-output pi-mono scrollbar-sleek">
            <code>{entry.output || (entry.status === "running" ? "Running…" : "(no output)")}</code>
          </pre>
        </div>
      </SpringCollapse>
    </div>
  );
}

export function TerminalPanel() {
  const activeSession = useActiveSession();
  const { runBash, abortBash } = usePiDesktop();

  const [commandInput, setCommandInput] = useState("");
  const [excludeFromContext, setExcludeFromContext] = useState(true);
  const [historyCursor, setHistoryCursor] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const bashItems = useMemo(
    () => (activeSession ? extractBashHistoryFromItems(activeSession.items) : []),
    [activeSession],
  );

  const isBashRunning = useMemo(
    () => bashItems.some((item) => item.status === "running"),
    [bashItems],
  );

  const handleRunCommand = useCallback(
    async (event?: FormEvent) => {
      event?.preventDefault();
      const trimmed = commandInput.trim();
      if (!trimmed || !activeSession) return;
      setCommandInput("");
      setHistoryCursor(null);
      await runBash(trimmed, excludeFromContext);
      inputRef.current?.focus();
    },
    [activeSession, commandInput, excludeFromContext, runBash],
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (bashItems.length === 0) return;
      if (event.key === "ArrowUp") {
        event.preventDefault();
        const nextIndex =
          historyCursor === null
            ? bashItems.length - 1
            : Math.max(0, historyCursor - 1);
        setHistoryCursor(nextIndex);
        setCommandInput(bashItems[nextIndex]?.command ?? "");
      } else if (event.key === "ArrowDown" && historyCursor !== null) {
        event.preventDefault();
        const nextIndex = historyCursor + 1;
        if (nextIndex >= bashItems.length) {
          setHistoryCursor(null);
          setCommandInput("");
        } else {
          setHistoryCursor(nextIndex);
          setCommandInput(bashItems[nextIndex]?.command ?? "");
        }
      }
    },
    [bashItems, historyCursor],
  );

  if (!activeSession) {
    return (
      <div className="pi-inspector-empty">
        Open a workspace session to run shell commands and inspect bash history.
      </div>
    );
  }

  return (
    <div className="pi-terminal-panel">
      <div className="pi-inspector-subbar">
        <span className="pi-term-cwd pi-mono" title={activeSession.cwd}>
          {activeSession.cwd}
        </span>
        <span className="pi-inspector-muted-label pi-mono pi-tabular">
          <OdometerNumber
            value={bashItems.length}
            suffix={bashItems.length === 1 ? " run" : " runs"}
          />
        </span>
      </div>

      <div className="pi-inspector-scroll scrollbar-sleek">
        {bashItems.length === 0 ? (
          <div className="pi-inspector-empty">
            No shell commands run in this session yet. Type a command below to execute inside the
            workspace directory.
          </div>
        ) : (
          <div className="pi-term-list">
            {[...bashItems].reverse().map((entry, idx) => (
              <BashHistoryCard key={entry.id} entry={entry} defaultOpen={idx === 0} />
            ))}
          </div>
        )}
      </div>

      <form className="pi-term-composer" onSubmit={(e) => void handleRunCommand(e)}>
        <div className="pi-term-input-row">
          <span className="pi-term-input-prompt pi-mono" aria-hidden="true">
            $
          </span>
          <input
            ref={inputRef}
            type="text"
            className="pi-term-input pi-mono"
            placeholder="Run shell command in workspace…"
            aria-label="Workspace shell command"
            value={commandInput}
            onChange={(event) => {
              setCommandInput(event.target.value);
              setHistoryCursor(null);
            }}
            onKeyDown={handleKeyDown}
          />
          {isBashRunning ? (
            <button
              type="button"
              className="pi-term-stop-btn"
              title="Stop running command"
              aria-label="Stop running command"
              onClick={() => void abortBash()}
            >
              <Square size={11} strokeWidth={2} />
            </button>
          ) : (
            <button
              type="submit"
              className="pi-term-run-btn"
              disabled={!commandInput.trim()}
              title="Execute command (Enter)"
              aria-label="Execute command"
            >
              <CornerDownLeft size={12} strokeWidth={2} />
            </button>
          )}
        </div>

        <div className="pi-term-composer__foot">
          <button
            type="button"
            className="pi-term-context-toggle"
            data-excluded={excludeFromContext ? "true" : "false"}
            onClick={() => setExcludeFromContext((prev) => !prev)}
          >
            {excludeFromContext ? "Local only (excluded from LLM context)" : "Include output in LLM context"}
          </button>
        </div>
      </form>
    </div>
  );
}
