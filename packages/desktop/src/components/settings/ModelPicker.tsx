import { useMemo, useState } from "react";
import { Check, Search, X } from "lucide-react";
import type { DesktopSettings, PiModel } from "@pi-desktop/shared";
import { MorphButton } from "../primitives/index.js";
import { filterModels, groupModelsByProvider } from "./settings-helpers.js";

export interface ModelPickerProps {
  readonly availableModels: readonly PiModel[];
  readonly selectedModel?: DesktopSettings["defaultModel"];
  readonly onSelect: (model: PiModel) => void;
  readonly onClear: () => void;
}

export function ModelPicker({
  availableModels,
  selectedModel,
  onSelect,
  onClear,
}: ModelPickerProps) {
  const [query, setQuery] = useState("");

  const filteredModels = useMemo(
    () => filterModels(availableModels, query),
    [availableModels, query],
  );
  const groupedModels = useMemo(
    () => groupModelsByProvider(filteredModels),
    [filteredModels],
  );

  return (
    <div className="pi-settings-model-picker">
      <div className="pi-settings-search-row">
        <div className="pi-settings-search">
          <Search size={13} strokeWidth={1.75} className="pi-settings-search__icon" />
          <input
            type="text"
            className="pi-settings-search__input"
            placeholder={
              availableModels.length > 0
                ? `Filter ${availableModels.length} available models…`
                : "Open a session to load available models…"
            }
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            disabled={availableModels.length === 0}
          />
          {query ? (
            <button
              type="button"
              className="pi-settings-search__clear"
              aria-label="Clear model filter"
              onClick={() => setQuery("")}
            >
              <X size={12} strokeWidth={1.75} />
            </button>
          ) : null}
        </div>

        {selectedModel ? (
          <MorphButton size="sm" variant="ghost" idleLabel="Reset" onClick={onClear} />
        ) : null}
      </div>

      {availableModels.length === 0 ? (
        <div className="pi-settings-empty-inline">
          Start or resume any Pi session to inspect live models across configured providers.
        </div>
      ) : groupedModels.length === 0 ? (
        <div className="pi-settings-empty-inline">
          No models match &ldquo;{query}&rdquo;.
        </div>
      ) : (
        <div
          className="pi-settings-model-list scrollbar-sleek"
          role="listbox"
          aria-label="Available models"
        >
          {groupedModels.map((group) => (
            <div key={group.provider} className="pi-settings-model-group">
              <div className="pi-settings-model-group__title pi-label-caps">
                {group.provider}
              </div>
              {group.models.map((model) => {
                const isSelected =
                  selectedModel?.provider === model.provider &&
                  selectedModel?.id === model.id;
                return (
                  <button
                    key={`${model.provider}:${model.id}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    data-selected={isSelected ? "true" : "false"}
                    className="pi-settings-model-item"
                    onClick={() => onSelect(model)}
                  >
                    <span className="pi-settings-model-item__name">
                      <span>{model.name}</span>
                      <span className="pi-settings-model-item__id pi-mono">
                        {model.id}
                      </span>
                    </span>
                    <span className="pi-settings-model-item__badges">
                      {model.reasoning ? (
                        <span className="pi-settings-pill">Reasoning</span>
                      ) : null}
                      {isSelected ? (
                        <Check size={14} strokeWidth={2} className="pi-settings-check" />
                      ) : null}
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
