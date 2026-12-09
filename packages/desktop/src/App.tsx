import { useCallback, useMemo } from "react";
import { Composer } from "./components/composer/Composer.js";
import { CommandPalette, ExtensionUIHost } from "./components/overlays/index.js";
import { FolioRail } from "./components/shell/FolioRail.js";
import { Titlebar } from "./components/shell/Titlebar.js";
import { WelcomeFolio } from "./components/shell/WelcomeFolio.js";
import { ConversationStage } from "./components/stage/index.js";
import {
  DesktopProviders,
  buildCommandPaletteItems,
  getStageWorkspaceMeta,
  mapNotificationsToToasts,
  mapSessionToLiveStatus,
  mapSessionToStageMessages,
  useDesktopToasts,
  usePiDesktop,
  useWorkbenchLayout,
  useWorkspaceOps,
} from "./state/index.js";

function DesktopShell() {
  const ctx = usePiDesktop();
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
  const { toasts: desktopToasts, dismissToast } = useDesktopToasts();
  const { openTurnDiff, openFilePreview } = useWorkbenchLayout();
  const workspaceOps = useWorkspaceOps();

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

  const toasts = useMemo(() => {
    const sessionNotifications = activeSession?.notifications ?? [];
    return mapNotificationsToToasts([...desktopToasts, ...sessionNotifications]);
  }, [activeSession?.notifications, desktopToasts]);

  const handleDismissToast = useCallback(
    (id: string) => {
      dismissToast(id);
      dismissNotification(id);
    },
    [dismissNotification, dismissToast],
  );

  const paletteItems = useMemo(() => buildCommandPaletteItems(ctx), [ctx]);

  const paletteContextLabel = useMemo(() => {
    if (!activeSession || !workspaceMeta) {
      return `${projects.length} indexed project${projects.length === 1 ? "" : "s"}`;
    }
    const parts = [workspaceMeta.workspaceName];
    if (workspaceMeta.gitBranch) parts.push(workspaceMeta.gitBranch);
    if (workspaceMeta.activeModelName) parts.push(workspaceMeta.activeModelName);
    return parts.join(" · ");
  }, [activeSession, projects.length, workspaceMeta]);

  const handleOpenExternal = useCallback((url: string) => {
    if (window.piDesktop?.openExternal) {
      void window.piDesktop.openExternal(url);
    } else {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  }, []);

  const handleSelectStarterPrompt = useCallback(
    (prompt: string) => {
      void sendPrompt(prompt);
    },
    [sendPrompt],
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

  const handleForkFromEntry = useCallback(
    (entryId: string) => {
      void workspaceOps.forkFromEntry(entryId);
    },
    [workspaceOps],
  );

  const handleOpenFile = useCallback(
    (filePath: string) => {
      openFilePreview(filePath);
    },
    [openFilePreview],
  );

  const handleClearQueue = useCallback(() => {
    void clearQueue();
  }, [clearQueue]);

  const handleAbort = useCallback(() => {
    void abortRun();
  }, [abortRun]);

  const activeDialog = activeSession?.pendingDialogs[0]?.request ?? null;

  return (
    <div className="pi-shell">
      <Titlebar />
      <div className="pi-workspace">
        <FolioRail />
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
                onInspectTurnDiff={openTurnDiff}
                onClearQueue={handleClearQueue}
                onAbort={handleAbort}
                onSelectStarterPrompt={handleSelectStarterPrompt}
              />
              <Composer hideStageTelemetry />
            </>
          ) : (
            <WelcomeFolio />
          )}
        </main>
      </div>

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
