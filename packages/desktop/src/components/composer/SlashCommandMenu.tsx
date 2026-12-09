import type { RpcSlashCommand } from "@pi-desktop/shared";

export interface SlashCommandMenuProps {
  commands: RpcSlashCommand[];
  selectedIndex: number;
  onSelect: (command: RpcSlashCommand) => void;
  onHoverIndex: (index: number) => void;
}

export function SlashCommandMenu({
  commands,
  selectedIndex,
  onSelect,
  onHoverIndex,
}: SlashCommandMenuProps) {
  if (commands.length === 0) {
    return null;
  }

  return (
    <div
      className="pi-slash-menu pi-surface-3 pi-anim-popover"
      role="listbox"
      aria-label="Pi slash commands"
    >
      <div className="pi-slash-menu-head">
        <span className="pi-label-caps">Commands &amp; Skills</span>
        <span className="pi-slash-menu-hint pi-mono">↑↓ · ⏎ / Tab</span>
      </div>
      <div className="pi-slash-menu-list">
        {commands.map((cmd, idx) => {
          const isSelected = idx === selectedIndex;
          return (
            <button
              key={`${cmd.source}:${cmd.name}`}
              type="button"
              role="option"
              aria-selected={isSelected}
              className="pi-slash-item"
              data-selected={isSelected}
              onMouseEnter={() => onHoverIndex(idx)}
              onMouseDown={(e) => {
                // Prevent textarea blur before selection
                e.preventDefault();
                onSelect(cmd);
              }}
            >
              <div className="pi-slash-item-top">
                <span className="pi-slash-name pi-mono">/{cmd.name}</span>
                <span className="pi-slash-source pi-mono" data-source={cmd.source}>
                  {cmd.source}
                </span>
              </div>
              {cmd.description ? (
                <span className="pi-slash-desc">{cmd.description}</span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
