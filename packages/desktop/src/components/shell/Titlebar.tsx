import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import type { DesktopEditor } from "@pi-desktop/shared";
import { FolderOpen, PanelLeft, PanelRight, Settings } from "lucide-react";
import { getPathBasename } from "../../lib/format.js";
import { useDesktopSettings } from "../../state/SettingsProvider.js";
import { useDesktopToasts } from "../../state/toast-store.js";
import { usePiDesktop } from "../../state/usePiDesktop.js";
import { useWorkbenchLayout } from "../../state/useWorkbenchLayout.js";
import { useWorkspaceOps } from "../../state/useWorkspaceOps.js";
import { ContextUsagePopover, GitBranchPopover } from "./TitlebarPopovers.js";

const EDITOR_LABELS: Record<DesktopEditor, string> = {
  cursor: "Cursor",
  vscode: "VS Code",
  zed: "Zed",
  finder: "Finder",
  terminal: "Terminal",
};

export function Titlebar() {
  const {
    activeSession,
    projects,
    sidebarOpen,
    toggleSidebar,
    toggleCommandPalette,
    compactSession,
    renameSession,
  } = usePiDesktop();
  const { settings } = useDesktopSettings();
  const { inspectorOpen, toggleInspector, settingsOpen, openSettings } =
    useWorkbenchLayout();
  const workspaceOps = useWorkspaceOps();
  const { pushToast } = useDesktopToasts();

  const [isRenaming, setIsRenaming] = useState(false);
  const [renameDraft, setRenameDraft] = useState("");
  const renameInputRef = useRef<HTMLInputElement | null>(null);

  const isMacPlatform = useMemo(() => {
    if (window.piDesktop?.platform) {
      return window.piDesktop.platform === "darwin";
    }
    return /Mac|iPhone|iPad/.test(navigator.userAgent);
  }, []);

  const activeProject = useMemo(() => {
    if (!activeSession) return null;
    return projects.find((project) => project.cwd === activeSession.cwd) ?? null;
  }, [activeSession, projects]);

  const projectLabel = activeSession
    ? activeProject?.name || getPathBasename(activeSession.cwd)
    : null;

  const sessionTitle =
    activeSession?.sessionName ||
    activeSession?.windowTitle ||
    (activeSession ? "Untitled session" : "Pi Desktop");

  useEffect(() => {
    setIsRenaming(false);
  }, [activeSession?.sessionId]);

  useEffect(() => {
    if (!isRenaming) return;
    requestAnimationFrame(() => {
      renameInputRef.current?.focus();
      renameInputRef.current?.select();
    });
  }, [isRenaming]);

  const handleOpenInEditor = useCallback(() => {
    const cwd = activeSession?.cwd ?? projects[0]?.cwd;
    if (!cwd) return;
    if (window.piDesktop?.openInEditor) {
      void window.piDesktop.openInEditor(cwd, settings.defaultEditor).then((res) => {
        if (!res.ok && res.error) {
          pushToast({ message: res.error, notifyType: "warning" });
        }
      });
    } else if (window.piDesktop?.revealInFinder) {
      void window.piDesktop.revealInFinder(cwd);
    }
  }, [activeSession?.cwd, projects, pushToast, settings.defaultEditor]);

  const startTitleRename = () => {
    if (!activeSession) return;
    setRenameDraft(sessionTitle);
    setIsRenaming(true);
  };

  const commitTitleRename = () => {
    const trimmed = renameDraft.trim();
    setIsRenaming(false);
    if (!activeSession || !trimmed || trimmed === sessionTitle) return;
    void renameSession(trimmed);
    if (activeSession.sessionPath) {
      void workspaceOps.renameSession(activeSession.sessionPath, trimmed).catch(() => {
        // Active session rename already sent to Pi RPC
      });
    }
  };

  const handleRenameKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      commitTitleRename();
    } else if (event.key === "Escape") {
      event.preventDefault();
      setIsRenaming(false);
    }
  };

  const contextUsage = activeSession?.stats?.contextUsage;
  const editorLabel = EDITOR_LABELS[settings.defaultEditor] ?? "Editor";

  return (
    <header
      className="pi-titlebar pi-drag-region"
      data-platform={isMacPlatform ? "darwin" : "other"}
    >
      {/* Left: Traffic-light clearance + Sidebar toggle + Project / Branch / Title */}
      <div className="pi-titlebar-left pi-no-drag">
        <button
          type="button"
          className="pi-icon-btn pi-interactive"
          data-active={sidebarOpen}
          onClick={toggleSidebar}
          title={sidebarOpen ? "Hide sidebar (⌘B)" : "Show sidebar (⌘B)"}
          aria-label="Toggle sidebar"
          aria-pressed={sidebarOpen}
        >
          <PanelLeft size={15} strokeWidth={1.6} />
        </button>

        <div className="pi-titlebar-breadcrumb" title={activeSession?.cwd ?? "Pi Desktop"}>
          {projectLabel && activeSession ? (
            <>
              <span className="pi-titlebar-project">{projectLabel}</span>

              {activeProject?.isGitRepo || activeProject?.gitBranch ? (
                <GitBranchPopover
                  cwd={activeSession.cwd}
                  currentBranch={activeProject?.gitBranch}
                  sessionKey={activeSession.sessionId}
                />
              ) : null}

              <span className="pi-titlebar-sep" aria-hidden="true">
                /
              </span>

              {isRenaming ? (
                <input
                  ref={renameInputRef}
                  type="text"
                  className="pi-titlebar-rename-input"
                  value={renameDraft}
                  onChange={(event) => setRenameDraft(event.target.value)}
                  onKeyDown={handleRenameKeyDown}
                  onBlur={commitTitleRename}
                  aria-label="Rename active session"
                />
              ) : (
                <button
                  type="button"
                  className="pi-titlebar-session-title"
                  onDoubleClick={startTitleRename}
                  title={`${sessionTitle} — Double-click to rename`}
                >
                  {sessionTitle}
                </button>
              )}
            </>
          ) : (
            <span className="pi-titlebar-brand">Pi Desktop</span>
          )}
        </div>
      </div>

      {/* Right: Quiet Monochrome Icon Toolbar */}
      <div className="pi-titlebar-right pi-no-drag">
        {activeSession ? (
          <button
            type="button"
            className="pi-icon-btn pi-interactive"
            onClick={handleOpenInEditor}
            title={`Open workspace in ${editorLabel}`}
            aria-label={`Open workspace in ${editorLabel}`}
          >
            <FolderOpen size={14} strokeWidth={1.6} />
          </button>
        ) : null}

        {activeSession && contextUsage ? (
          <ContextUsagePopover
            contextUsage={contextUsage}
            stats={activeSession.stats}
            isCompacting={Boolean(activeSession.compaction.active)}
            sessionKey={activeSession.sessionId}
            onCompact={() => compactSession()}
          />
        ) : null}

        <button
          type="button"
          className="pi-icon-btn pi-interactive"
          data-active={inspectorOpen}
          onClick={toggleInspector}
          title={inspectorOpen ? "Hide inspector (⌘I)" : "Show inspector (⌘I)"}
          aria-label="Toggle right inspector"
          aria-pressed={inspectorOpen}
        >
          <PanelRight size={15} strokeWidth={1.6} />
        </button>

        <button
          type="button"
          className="pi-cmdk-trigger pi-interactive"
          onClick={toggleCommandPalette}
          title="Command Palette (⌘K)"
          aria-label="Open Command Palette"
        >
          <span className="pi-kbd">⌘K</span>
        </button>

        <button
          type="button"
          className="pi-icon-btn pi-interactive"
          data-active={settingsOpen}
          onClick={() => openSettings("general")}
          title="Settings (⌘,)"
          aria-label="Open Settings"
          aria-pressed={settingsOpen}
        >
          <Settings size={14} strokeWidth={1.6} />
        </button>
      </div>
    </header>
  );
}
