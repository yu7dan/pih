import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { SettingsGroup, SettingsRow } from "./SettingsGroup.js";
import {
  KEYBOARD_SHORTCUTS,
  filterShortcuts,
  groupShortcutsByCategory,
} from "./settings-helpers.js";

export function ShortcutsSection() {
  const [query, setQuery] = useState("");

  const groups = useMemo(() => {
    const filtered = filterShortcuts(KEYBOARD_SHORTCUTS, query);
    return groupShortcutsByCategory(filtered);
  }, [query]);

  return (
    <div className="pi-settings-stack">
      <div className="pi-settings-search">
        <Search size={13} strokeWidth={1.75} className="pi-settings-search__icon" />
        <input
          type="text"
          className="pi-settings-search__input"
          placeholder="Search keyboard shortcuts…"
          aria-label="Search keyboard shortcuts"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        {query ? (
          <button
            type="button"
            className="pi-settings-search__clear"
            aria-label="Clear shortcut search"
            onClick={() => setQuery("")}
          >
            <X size={12} strokeWidth={1.75} />
          </button>
        ) : null}
      </div>

      {groups.length === 0 ? (
        <div className="pi-settings-card">
          <div className="pi-settings-empty-card">
            No keyboard shortcuts match &ldquo;{query}&rdquo;.
          </div>
        </div>
      ) : (
        groups.map((group) => (
          <SettingsGroup key={group.category} title={group.category}>
            {group.items.map((item) => (
              <SettingsRow
                key={item.id}
                label={item.label}
                description={item.description}
              >
                <div className="pi-settings-kbd-group" aria-label={item.keys.join(" + ")}>
                  {item.keys.map((keycap, index) => (
                    <kbd key={`${item.id}-${index}`} className="pi-kbd pi-settings-kbd">
                      {keycap}
                    </kbd>
                  ))}
                </div>
              </SettingsRow>
            ))}
          </SettingsGroup>
        ))
      )}
    </div>
  );
}
