import { useEffect, useMemo, useRef, useState } from "react";
import { THINKING_LEVELS, type PiModel, type ThinkingLevel } from "@pi-desktop/shared";
import { Brain, Check, ChevronDown, Cpu, Search, Sparkles } from "lucide-react";
import { formatCompactTokens } from "../../lib/format.js";
import {
  FloatingPopover,
  SegmentedControl,
  type SegmentedOption,
} from "../primitives/index.js";

export interface ModelThinkingBarProps {
  readonly currentModel: PiModel | null;
  readonly availableModels: readonly PiModel[];
  readonly thinkingLevel: ThinkingLevel;
  readonly availableThinkingLevels: readonly ThinkingLevel[];
  readonly onSelectModel: (provider: string, modelId: string) => Promise<void>;
  readonly onSelectThinkingLevel: (level: ThinkingLevel) => Promise<void>;
  readonly disabled?: boolean;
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
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (modelPopoverOpen) {
      requestAnimationFrame(() => searchInputRef.current?.focus());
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

  const compactThinkingOptions = useMemo<readonly SegmentedOption<ThinkingLevel>[] | null>(() => {
    const levels =
      availableThinkingLevels.length > 0 ? availableThinkingLevels : THINKING_LEVELS;
    if (levels.length < 2 || levels.length > 5) return null;
    return levels.map((level) => ({
      value: level,
      label: THINKING_SHORT_LABELS[level],
      title: `Thinking: ${level}`,
    }));
  }, [availableThinkingLevels]);

  const modelLabel = currentModel ? currentModel.name || currentModel.id : "Select model";

  return (
    <div className="pi-instrument-group">
      {/* Model Selector Popover */}
      <FloatingPopover
        open={modelPopoverOpen}
        onOpenChange={(nextOpen) => {
          setModelPopoverOpen(nextOpen);
          if (nextOpen) setThinkingPopoverOpen(false);
        }}
        side="top"
        align="start"
        sideOffset={8}
        ariaLabel="Choose model"
        className="pi-model-popover"
        trigger={
          <button
            type="button"
            className="pi-instrument-pill pi-interactive"
            data-open={modelPopoverOpen}
            disabled={disabled}
            onClick={() => {
              setThinkingPopoverOpen(false);
              setModelPopoverOpen((prev) => !prev);
            }}
            title={
              currentModel
                ? `${currentModel.provider} / ${currentModel.id} · ${formatCompactTokens(currentModel.contextWindow)} ctx`
                : "Choose Pi model"
            }
            aria-expanded={modelPopoverOpen}
          >
            <Cpu size={12} strokeWidth={1.6} aria-hidden="true" />
            <span className="pi-instrument-model-name">{modelLabel}</span>
            <ChevronDown size={11} strokeWidth={1.65} aria-hidden="true" />
          </button>
        }
      >
        <div className="pi-popover-search">
          <Search
            size={12}
            strokeWidth={1.6}
            className="pi-popover-search-icon"
            aria-hidden="true"
          />
          <input
            ref={searchInputRef}
            type="text"
            className="pi-popover-search-input"
            placeholder="Search models or providers…"
            value={modelFilter}
            onChange={(event) => setModelFilter(event.target.value)}
            aria-label="Search models"
          />
        </div>

        <div className="pi-popover-scroll scrollbar-sleek">
          {groupedModels.length === 0 ? (
            <div className="pi-popover-empty">
              {availableModels.length === 0
                ? "No models reported yet."
                : "No models match filter."}
            </div>
          ) : (
            groupedModels.map(([provider, models]) => (
              <div key={provider} className="pi-model-group">
                <div className="pi-model-group-head pi-label-caps">{provider}</div>
                {models.map((model) => {
                  const isCurrent =
                    currentModel?.id === model.id &&
                    currentModel?.provider === model.provider;
                  return (
                    <button
                      key={`${model.provider}/${model.id}`}
                      type="button"
                      className="pi-model-option"
                      data-selected={isCurrent}
                      onClick={() => {
                        setModelPopoverOpen(false);
                        void onSelectModel(model.provider, model.id);
                      }}
                    >
                      <span className="pi-model-option-main">
                        <span className="pi-model-option-name">
                          {model.name || model.id}
                        </span>
                        <span className="pi-model-option-id pi-mono">{model.id}</span>
                      </span>
                      <span className="pi-model-option-meta pi-mono pi-tabular">
                        {model.reasoning ? (
                          <span
                            className="pi-model-reason-dot"
                            title="Supports extended reasoning"
                          >
                            <Sparkles size={11} strokeWidth={1.6} />
                          </span>
                        ) : null}
                        <span>{formatCompactTokens(model.contextWindow)}</span>
                        {isCurrent ? <Check size={12} strokeWidth={2} /> : null}
                      </span>
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>
      </FloatingPopover>

      {/* Monochrome Thinking Depth Selector */}
      <FloatingPopover
        open={thinkingPopoverOpen}
        onOpenChange={(nextOpen) => {
          setThinkingPopoverOpen(nextOpen);
          if (nextOpen) setModelPopoverOpen(false);
        }}
        side="top"
        align="start"
        sideOffset={8}
        ariaLabel="Thinking depth"
        className={
          compactThinkingOptions
            ? "pi-thinking-popover pi-thinking-popover--segmented"
            : "pi-thinking-popover"
        }
        trigger={
          <button
            type="button"
            className="pi-instrument-pill pi-thinking-pill pi-interactive"
            data-open={thinkingPopoverOpen}
            data-active={thinkingLevel !== "off"}
            disabled={disabled}
            onClick={() => {
              setModelPopoverOpen(false);
              setThinkingPopoverOpen((prev) => !prev);
            }}
            title={`Thinking depth: ${thinkingLevel} (⇧Tab to cycle)`}
            aria-expanded={thinkingPopoverOpen}
          >
            <Brain size={12} strokeWidth={1.6} aria-hidden="true" />
            <span className="pi-mono">{THINKING_SHORT_LABELS[thinkingLevel]}</span>
          </button>
        }
      >
        <div className="pi-popover-header">
          <span className="pi-label-caps">Thinking</span>
          <span className="pi-kbd">⇧Tab</span>
        </div>

        {compactThinkingOptions ? (
          <div className="pi-thinking-segmented-wrap">
            <SegmentedControl
              options={compactThinkingOptions}
              value={thinkingLevel}
              onChange={(level) => {
                setThinkingPopoverOpen(false);
                void onSelectThinkingLevel(level);
              }}
              layoutId="composer-thinking-pill"
              size="sm"
              fullWidth
              ariaLabel="Thinking depth"
            />
          </div>
        ) : (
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
                      <Check size={12} strokeWidth={2} />
                    ) : null}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </FloatingPopover>
    </div>
  );
}
