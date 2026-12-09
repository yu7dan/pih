import { useEffect, useMemo, useRef, useState } from "react";
import { THINKING_LEVELS, type PiModel, type ThinkingLevel } from "@pi-desktop/shared";
import { formatCompactTokens } from "../../lib/format.js";
import { CheckIcon, SearchIcon, SparkReasonIcon } from "../shell/Icons.js";

export interface ModelThinkingBarProps {
  currentModel: PiModel | null;
  availableModels: PiModel[];
  thinkingLevel: ThinkingLevel;
  availableThinkingLevels: ThinkingLevel[];
  onSelectModel: (provider: string, modelId: string) => Promise<void>;
  onSelectThinkingLevel: (level: ThinkingLevel) => Promise<void>;
  disabled?: boolean;
}

const THINKING_SHORT_LABELS: Record<ThinkingLevel, string> = {
  off: "off",
  minimal: "min",
  low: "low",
  medium: "med",
  high: "high",
  xhigh: "xhigh",
  max: "max",
};

export function ModelThinkingBar({
  currentModel,
  availableModels,
  thinkingLevel,
  availableThinkingLevels,
  onSelectModel,
  onSelectThinkingLevel,
  disabled = false,
}: ModelThinkingBarProps) {
  const [modelPopoverOpen, setModelPopoverOpen] = useState(false);
  const [thinkingPopoverOpen, setThinkingPopoverOpen] = useState(false);
  const [modelFilter, setModelFilter] = useState("");

  const containerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!modelPopoverOpen && !thinkingPopoverOpen) return;

    const onDocClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setModelPopoverOpen(false);
        setThinkingPopoverOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setModelPopoverOpen(false);
        setThinkingPopoverOpen(false);
      }
    };

    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [modelPopoverOpen, thinkingPopoverOpen]);

  useEffect(() => {
    if (modelPopoverOpen) {
      window.setTimeout(() => searchInputRef.current?.focus(), 20);
    } else {
      setModelFilter("");
    }
  }, [modelPopoverOpen]);

  const groupedModels = useMemo(() => {
    const q = modelFilter.trim().toLowerCase();
    const groups = new Map<string, PiModel[]>();

    for (const model of availableModels) {
      if (
        q &&
        !model.id.toLowerCase().includes(q) &&
        !model.name.toLowerCase().includes(q) &&
        !model.provider.toLowerCase().includes(q)
      ) {
        continue;
      }
      const bucket = groups.get(model.provider) ?? [];
      bucket.push(model);
      groups.set(model.provider, bucket);
    }

    return Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [availableModels, modelFilter]);

  const supportedSet = useMemo(
    () => new Set<ThinkingLevel>(availableThinkingLevels),
    [availableThinkingLevels],
  );

  const modelLabel = currentModel ? currentModel.name || currentModel.id : "Select model";

  return (
    <div className="pi-instrument-group" ref={containerRef}>
      {/* Model Selector Trigger */}
      <div className="pi-popover-anchor">
        <button
          type="button"
          className="pi-instrument-pill pi-interactive"
          data-open={modelPopoverOpen}
          disabled={disabled}
          onClick={() => {
            setThinkingPopoverOpen(false);
            setModelPopoverOpen((v) => !v);
          }}
          title={
            currentModel
              ? `${currentModel.provider} / ${currentModel.id} · ${formatCompactTokens(currentModel.contextWindow)} ctx`
              : "Choose Pi model"
          }
        >
          <span className="pi-instrument-model-name">{modelLabel}</span>
        </button>

        {modelPopoverOpen ? (
          <div className="pi-popover pi-model-popover pi-surface-3 pi-anim-popover">
            <div className="pi-popover-search">
              <SearchIcon size={13} className="pi-folio-search-icon" />
              <input
                ref={searchInputRef}
                type="text"
                className="pi-popover-search-input"
                placeholder="Search models or providers…"
                value={modelFilter}
                onChange={(e) => setModelFilter(e.target.value)}
              />
            </div>

            <div className="pi-popover-scroll">
              {groupedModels.length === 0 ? (
                <div className="pi-popover-empty">
                  {availableModels.length === 0
                    ? "No models reported by Pi yet."
                    : "No models match filter."}
                </div>
              ) : (
                groupedModels.map(([provider, models]) => (
                  <div key={provider} className="pi-model-group">
                    <div className="pi-model-group-head pi-label-caps">{provider}</div>
                    {models.map((m) => {
                      const isCurrent =
                        currentModel?.id === m.id && currentModel?.provider === m.provider;
                      return (
                        <button
                          key={`${m.provider}/${m.id}`}
                          type="button"
                          className="pi-model-option"
                          data-selected={isCurrent}
                          onClick={() => {
                            setModelPopoverOpen(false);
                            void onSelectModel(m.provider, m.id);
                          }}
                        >
                          <span className="pi-model-option-main">
                            <span className="pi-model-option-name">{m.name || m.id}</span>
                            <span className="pi-model-option-id pi-mono">{m.id}</span>
                          </span>
                          <span className="pi-model-option-meta pi-mono pi-tabular">
                            {m.reasoning ? (
                              <span
                                className="pi-model-reason-dot"
                                title="Supports extended reasoning"
                              >
                                <SparkReasonIcon size={11} />
                              </span>
                            ) : null}
                            <span>{formatCompactTokens(m.contextWindow)}</span>
                            {isCurrent ? <CheckIcon size={12} /> : null}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ))
              )}
            </div>
          </div>
        ) : null}
      </div>

      {/* 7-Level Thinking Depth Selector */}
      <div className="pi-popover-anchor">
        <button
          type="button"
          className="pi-instrument-pill pi-thinking-pill pi-interactive"
          data-open={thinkingPopoverOpen}
          data-active={thinkingLevel !== "off"}
          disabled={disabled}
          onClick={() => {
            setModelPopoverOpen(false);
            setThinkingPopoverOpen((v) => !v);
          }}
          title={`Thinking depth: ${thinkingLevel} (⇧Tab to cycle)`}
        >
          <span className="pi-thinking-dot" data-level={thinkingLevel} />
          <span className="pi-mono">{THINKING_SHORT_LABELS[thinkingLevel]}</span>
        </button>

        {thinkingPopoverOpen ? (
          <div className="pi-popover pi-thinking-popover pi-surface-3 pi-anim-popover">
            <div className="pi-popover-head">
              <span className="pi-label-caps">Thinking Depth</span>
              <span className="pi-kbd">⇧Tab</span>
            </div>
            <div className="pi-thinking-levels">
              {THINKING_LEVELS.map((level) => {
                const isSelected = level === thinkingLevel;
                const isSupported =
                  availableThinkingLevels.length === 0 || supportedSet.has(level);
                return (
                  <button
                    key={level}
                    type="button"
                    className="pi-thinking-option"
                    data-selected={isSelected}
                    disabled={!isSupported}
                    onClick={() => {
                      setThinkingPopoverOpen(false);
                      void onSelectThinkingLevel(level);
                    }}
                  >
                    <span className="pi-thinking-option-left">
                      <span className="pi-thinking-dot" data-level={level} />
                      <span className="pi-mono">{level}</span>
                    </span>
                    <span className="pi-thinking-option-right">
                      {!isSupported ? (
                        <span className="pi-thinking-unsupported">n/a</span>
                      ) : isSelected ? (
                        <CheckIcon size={12} />
                      ) : null}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
