import type { WorkspaceFileEntry } from "@pi-desktop/shared";
import { FileText, Folder } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  resolveSpring,
  ShimmerText,
  SPRING_SNAPPY,
} from "../primitives/index.js";

export interface FileMentionMenuProps {
  readonly open: boolean;
  readonly query: string;
  readonly files: readonly WorkspaceFileEntry[];
  readonly loading: boolean;
  readonly selectedIndex: number;
  readonly onSelect: (entry: WorkspaceFileEntry) => void;
  readonly onHoverIndex: (index: number) => void;
}

function splitParentDir(relativePath: string): { fileName: string; dirPath: string } {
  const slashIdx = relativePath.lastIndexOf("/");
  if (slashIdx === -1) {
    return { fileName: relativePath, dirPath: "" };
  }
  return {
    fileName: relativePath.slice(slashIdx + 1),
    dirPath: relativePath.slice(0, slashIdx),
  };
}

export function FileMentionMenu({
  open,
  query,
  files,
  loading,
  selectedIndex,
  onSelect,
  onHoverIndex,
}: FileMentionMenuProps) {
  const reducedMotion = useReducedMotion();
  const transition = resolveSpring(SPRING_SNAPPY, reducedMotion);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="file-mention-menu"
          className="pi-composer-floating-menu pi-mention-menu"
          role="listbox"
          aria-label="Workspace files"
          initial={
            reducedMotion
              ? { opacity: 0 }
              : { opacity: 0, y: 6, scale: 0.98 }
          }
          animate={
            reducedMotion
              ? { opacity: 1 }
              : { opacity: 1, y: 0, scale: 1 }
          }
          exit={
            reducedMotion
              ? { opacity: 0 }
              : { opacity: 0, y: 6, scale: 0.98 }
          }
          transition={transition}
        >
          <div className="pi-composer-menu-head">
            <span className="pi-label-caps">
              {query ? `Files · @${query}` : "Workspace Files"}
            </span>
            <span className="pi-composer-menu-hint pi-mono">↑↓ · ⏎ / Tab</span>
          </div>

          <div className="pi-composer-menu-list scrollbar-sleek">
            {loading && files.length === 0 ? (
              <div className="pi-composer-menu-empty">
                <ShimmerText active>Searching workspace…</ShimmerText>
              </div>
            ) : files.length === 0 ? (
              <div className="pi-composer-menu-empty">No matching files</div>
            ) : (
              files.map((entry, idx) => {
                const isSelected = idx === selectedIndex;
                const { fileName, dirPath } = splitParentDir(entry.relativePath);
                return (
                  <button
                    key={entry.relativePath}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className="pi-mention-item"
                    data-selected={isSelected}
                    onMouseEnter={() => onHoverIndex(idx)}
                    onMouseDown={(event) => {
                      event.preventDefault();
                      onSelect(entry);
                    }}
                  >
                    {isSelected ? (
                      <motion.span
                        layoutId="file-mention-highlight"
                        className="pi-composer-menu-highlight"
                        transition={transition}
                      />
                    ) : null}
                    <span className="pi-mention-item__content">
                      <span className="pi-mention-item__icon" aria-hidden="true">
                        {entry.isDirectory ? (
                          <Folder size={13} strokeWidth={1.6} />
                        ) : (
                          <FileText size={13} strokeWidth={1.6} />
                        )}
                      </span>
                      <span className="pi-mention-item__name pi-mono">{fileName}</span>
                      {dirPath ? (
                        <span className="pi-mention-item__dir pi-mono">{dirPath}</span>
                      ) : null}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
