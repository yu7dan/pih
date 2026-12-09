import { useCallback, useMemo, useRef } from "react";
import { Composer, type ComposerHandle } from "./components/composer/Composer.js";
import { InspectorDrawer } from "./components/inspector/index.js";
import { CommandPalette, ExtensionUIHost } from "./components/overlays/index.js";
import { SettingsModal } from "./components/settings/index.js";
import { FolioRail } from "./components/shell/FolioRail.js";
import { Titlebar } from "./components/shell/Titlebar.js";
import { WelcomeFolio } from "./components/shell/WelcomeFolio.js";
import { ConversationStage } from "./components/stage/index.js";
import {
  DesktopProviders,
  buildDesktopPaletteItems,
  getStageWorkspaceMeta,
  mapNotificationsToToasts,
  mapSessionToLiveStatus,
  mapSessionToStageMessages,
  useDesktopSettings,
  useDesktopToasts,
  usePiDesktop,
  useWorkbenchLayout,
  useWorkspaceOps,
} from "./state/index.js";

function toWorkspaceRelativePath(filePath: string, cwd?: string): string {
  if (!cwd) return filePath;
  const normalizedCwd = cwd.endsWith("/") ? cwd : `${cwd}/`;
  return filePath.startsWith(normalizedCwd) ? filePath.slice(normalizedCwd.length) : filePath;
}

function DesktopShell() {
  const ctx = usePiDesktop();
  const layout = useWorkbenchLayout();
  const settings = useDesktopSettings();
  const workspaceOps = useWorkspaceOps();
  const { toasts: desktopToasts, pushToast, dismissToast } = useDesktopToasts();
  const composerRef = useRef<ComposerHandle | null>(null);

  const {
    activeSession,
    projects,
    commandPaletteOpen,
    setCommandPaletteOpen,
    sendPrompt,
    sendSteer,
    clearQueue,
    abortRun,
    respondExtensionUI,
    dismissNotification,
  } = ctx;

  const stageMessages = useMemo(
    () => (activeSession ? mapSessionToStageMessages(activeSession) : []),
    [activeSession],
  );

  const liveStatus = useMemo(
    () => (activeSession ? mapSessionToLiveStatus(activeSession) : null),
    [activeSession],
  );

  const workspaceMeta = useMemo(
    () => (activeSession ? getStageWorkspaceMeta(activeSession, projects) : null),
    [activeSession, projects],
  );

  const toasts = useMemo(
    () => mapNotificationsToToasts([...desktopToasts, ...(activeSession?.notifications ?? [])]),
    [activeSession?.notifications, desktopToasts],
  );

  const paletteItems = useMemo(
    () => buildDesktopPaletteItems({ ctx, layout, settings, workspaceOps, pushToast }),
    [ctx, layout, pushToast, settings, workspaceOps],
  );

  const paletteContextLabel = useMemo(() => {
    if (!activeSession || !workspaceMeta) {
      return `${projects.length} indexed project${projects.length === 1 ? "" : "s"}`;
    }
    return [workspaceMeta.workspaceName, workspaceMeta.gitBranch, workspaceMeta.activeModelName]
      .filter(Boolean)
      .join(" · ");
  }, [activeSession, projects.length, workspaceMeta]);

  const handleDismissToast = useCallback(
    (id: string) => {
      dismissToast(id);
      dismissNotification(id);
    },
    [dismissNotification, dismissToast],
  );

  const handleOpenExternal = useCallback((url: string) => {
    if (window.piDesktop?.openExternal) {
      void window.piDesktop.openExternal(url);
    } else {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  }, []);

  const handleOpenFile = useCallback(
    (filePath: string) => {
      layout.openFilePreview(toWorkspaceRelativePath(filePath, activeSession?.cwd));
    },
    [activeSession?.cwd, layout],
  );

  const handleInsertFilePath = useCallback((relativePath: string) => {
    composerRef.current?.insertFilePath(relativePath);
  }, []);

  const handleForkFromEntry = useCallback(
    (entryId: string) => {
      void workspaceOps
        .forkFromEntry(entryId)
        .then((res) => {
          if (!res.cancelled) {
            pushToast({ message: "Forked conversation from selected turn", notifyType: "info" });
          }
        })
        .catch((err) => {
          pushToast({
            message: err instanceof Error ? err.message : "Failed to fork conversation",
            notifyType: "error",
          });
        });
    },
    [pushToast, workspaceOps],
  );

  const handleSteerDiffLine = useCallback(
    (filePath: string, lineNumber: number, lineText: string) => {
      const trimmed = lineText.trim();
      const note = trimmed
        ? `Regarding ${filePath}:${lineNumber} (\`${trimmed}\`): please review this change.`
        : `Regarding ${filePath}:${lineNumber}: please review this change.`;
      if (activeSession?.isAgentRunning) {
        void sendSteer(note);
      } else {
        void sendPrompt(note);
      }
    },
    [activeSession?.isAgentRunning, sendPrompt, sendSteer],
  );

  const activeDialog = activeSession?.pendingDialogs[0]?.request ?? null;

  return (
    <div className="pi-shell">
      <Titlebar />
      <div className="pi-workspace">
        <FolioRail />
        <div className="pi-workspace-frame">
          <main className="pi-workspace-main">
            {activeSession && liveStatus && workspaceMeta ? (
              <>
                <ConversationStage
                  messages={stageMessages}
                  liveStatus={liveStatus}
                  workspaceName={workspaceMeta.workspaceName}
                  gitBranch={workspaceMeta.gitBranch}
                  activeModelName={workspaceMeta.activeModelName}
                  bottomInsetPx={32}
                  onOpenExternal={handleOpenExternal}
                  onOpenFile={handleOpenFile}
                  onSteerDiffLine={handleSteerDiffLine}
                  onForkFromEntry={handleForkFromEntry}
                  onInspectTurnDiff={layout.openTurnDiff}
                  onClearQueue={() => void clearQueue()}
                  onAbort={() => void abortRun()}
                  onSelectStarterPrompt={(prompt) => void sendPrompt(prompt)}
                />
                <Composer hideStageTelemetry composerRef={composerRef} />
              </>
            ) : (
              <WelcomeFolio />
            )}
          </main>
          <InspectorDrawer onInsertFilePath={handleInsertFilePath} />
        </div>
      </div>

      <SettingsModal />

      <ExtensionUIHost
        activeRequest={activeDialog}
        pendingCount={activeSession?.pendingDialogs.length ?? 0}
        onRespond={(response) => void respondExtensionUI(response)}
        toasts={toasts}
        onDismissToast={handleDismissToast}
      />

      <CommandPalette
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        items={paletteItems}
        contextLabel={paletteContextLabel}
      />
    </div>
  );
}

export function App() {
  return (
    <DesktopProviders>
      <DesktopShell />
    </DesktopProviders>
  );
}
