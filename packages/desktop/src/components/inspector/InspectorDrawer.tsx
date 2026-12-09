import { useMemo, useState } from "react";
import { FileDiff, FolderTree, GitBranch, Terminal, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  useDesktopSettings,
  useWorkbenchLayout,
  type InspectorTab,
} from "../../state/index.js";
import {
  OdometerNumber,
  SegmentedControl,
  resolveSpring,
  SPRING_SMOOTH,
  SPRING_SNAPPY,
  TACTILE_TAP,
  type SegmentedOption,
} from "../primitives/index.js";
import { ChangesPanel } from "./ChangesPanel.js";
import { FilesPanel } from "./FilesPanel.js";
import { TerminalPanel } from "./TerminalPanel.js";
import { TreePanel } from "./TreePanel.js";

export interface InspectorDrawerProps {
  /** Called when the user clicks "Insert @path" in Files or Changes to drop a file ref into Composer. */
  readonly onInsertFilePath?: (path: string) => void;
  readonly className?: string;
}

export function InspectorDrawer({
  onInsertFilePath,
  className,
}: InspectorDrawerProps = {}) {
  const { inspectorOpen, setInspectorOpen, inspectorTab, setInspectorTab } =
    useWorkbenchLayout();
  const { settings } = useDesktopSettings();
  const reducedMotion = useReducedMotion();

  const [changedFileCount, setChangedFileCount] = useState(0);

  const springSmooth = resolveSpring(SPRING_SMOOTH, reducedMotion);
  const springSnappy = resolveSpring(SPRING_SNAPPY, reducedMotion);
  const drawerWidth = settings.inspectorWidth || 340;

  const tabOptions = useMemo<readonly SegmentedOption<InspectorTab>[]>(
    () => [
      {
        value: "changes",
        label: (
          <span className="pi-inspector-tab-label">
            <span>Changes</span>
            {changedFileCount > 0 ? (
              <span className="pi-inspector-tab-count">
                <OdometerNumber value={changedFileCount} />
              </span>
            ) : null}
          </span>
        ),
        icon: <FileDiff size={13} strokeWidth={1.75} />,
        title: "Turn diffs & working tree changes",
      },
      {
        value: "tree",
        label: "Tree",
        icon: <GitBranch size={13} strokeWidth={1.75} />,
        title: "Pi v3 session branch tree",
      },
      {
        value: "files",
        label: "Files",
        icon: <FolderTree size={13} strokeWidth={1.75} />,
        title: "Workspace file explorer & preview",
      },
      {
        value: "terminal",
        label: "Terminal",
        icon: <Terminal size={13} strokeWidth={1.75} />,
        title: "Quick workspace shell runner",
      },
    ],
    [changedFileCount],
  );

  return (
    <AnimatePresence initial={false}>
      {inspectorOpen ? (
        <motion.aside
          key="pi-inspector-drawer"
          className={["pi-inspector-drawer", className ?? ""].filter(Boolean).join(" ")}
          aria-label="Workspace Inspector Studio"
          initial={{ width: 0, opacity: 0 }}
          animate={{ width: drawerWidth, opacity: 1 }}
          exit={{ width: 0, opacity: 0 }}
          transition={springSmooth}
        >
          <div className="pi-inspector-inner" style={{ width: `${drawerWidth}px` }}>
            <header className="pi-inspector-header">
              <SegmentedControl<InspectorTab>
                options={tabOptions}
                value={inspectorTab}
                onChange={setInspectorTab}
                layoutId="inspector-tab-pill"
                size="sm"
                fullWidth
                ariaLabel="Inspector panel tabs"
                className="pi-inspector-tabs"
              />
              <motion.button
                type="button"
                className="pi-inspector-close"
                aria-label="Close inspector"
                title="Close inspector (⌘I)"
                whileTap={reducedMotion ? undefined : TACTILE_TAP}
                onClick={() => setInspectorOpen(false)}
              >
                <X size={14} strokeWidth={1.75} />
              </motion.button>
            </header>

            <div className="pi-inspector-body">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={inspectorTab}
                  className="pi-inspector-panel-slot"
                  initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 4 }}
                  animate={reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                  exit={
                    reducedMotion
                      ? { opacity: 0, transition: { duration: 0.05 } }
                      : { opacity: 0, y: -2, transition: { duration: 0.075 } }
                  }
                  transition={springSnappy}
                >
                  {inspectorTab === "changes" ? (
                    <ChangesPanel
                      onInsertFilePath={onInsertFilePath}
                      onFileCountChange={setChangedFileCount}
                    />
                  ) : inspectorTab === "tree" ? (
                    <TreePanel />
                  ) : inspectorTab === "files" ? (
                    <FilesPanel onInsertFilePath={onInsertFilePath} />
                  ) : (
                    <TerminalPanel />
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </motion.aside>
      ) : null}
    </AnimatePresence>
  );
}
