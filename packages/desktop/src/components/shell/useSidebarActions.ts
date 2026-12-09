import { useCallback } from "react";
import type { ProjectSummary, SessionSummary } from "@pi-desktop/shared";
import { getPathBasename } from "../../lib/format.js";
import { useDesktopSettings } from "../../state/SettingsProvider.js";
import { useDesktopToasts } from "../../state/toast-store.js";
import { usePiDesktop } from "../../state/usePiDesktop.js";
import { useWorkbenchLayout } from "../../state/useWorkbenchLayout.js";
import { useWorkspaceOps } from "../../state/useWorkspaceOps.js";

/**
 * Encapsulates all sidebar session & project RPC mutations with uniform toast
 * feedback so `FolioRail` remains a focused layout orchestrator.
 */
export function useSidebarActions() {
  const {
    activeSession,
    projects,
    startNewSession,
    resumeSession,
    openFolderAndStartSession,
  } = usePiDesktop();
  const { settings } = useDesktopSettings();
  const { setInspectorOpen, setInspectorTab } = useWorkbenchLayout();
  const workspaceOps = useWorkspaceOps();
  const { pushToast } = useDesktopToasts();

  const reportError = useCallback(
    (err: unknown, fallback: string) => {
      pushToast({
        message: err instanceof Error ? err.message : fallback,
        notifyType: "error",
      });
    },
    [pushToast],
  );

  const startPrimarySession = useCallback(() => {
    const targetCwd = activeSession?.cwd || projects[0]?.cwd;
    if (targetCwd) {
      void startNewSession(targetCwd);
    } else {
      void openFolderAndStartSession();
    }
  }, [activeSession?.cwd, openFolderAndStartSession, projects, startNewSession]);

  const addProjectFolder = useCallback(async () => {
    if (window.piDesktop?.pickDirectory) {
      const picked = await window.piDesktop.pickDirectory();
      if (!picked) return;
      try {
        await workspaceOps.addProject(picked);
        pushToast({
          message: `Added ${getPathBasename(picked)} to workspace`,
          notifyType: "info",
        });
      } catch (err: unknown) {
        reportError(err, "Failed to add project");
      }
      return;
    }
    await openFolderAndStartSession();
  }, [openFolderAndStartSession, pushToast, reportError, workspaceOps]);

  const openSession = useCallback(
    (session: SessionSummary) => {
      void resumeSession(session.cwd, session.sessionPath);
    },
    [resumeSession],
  );

  const renameSession = useCallback(
    async (sessionPath: string, name: string) => {
      try {
        await workspaceOps.renameSession(sessionPath, name);
      } catch (err: unknown) {
        reportError(err, "Failed to rename session");
      }
    },
    [reportError, workspaceOps],
  );

  const togglePinSession = useCallback(
    async (session: SessionSummary) => {
      try {
        await workspaceOps.updateSessionMeta(session.sessionPath, {
          pinned: !session.pinned,
        });
      } catch (err: unknown) {
        reportError(err, "Failed to update pin");
      }
    },
    [reportError, workspaceOps],
  );

  const toggleArchiveSession = useCallback(
    async (session: SessionSummary) => {
      try {
        await workspaceOps.updateSessionMeta(session.sessionPath, {
          archived: !session.archived,
        });
        pushToast({
          message: session.archived ? "Session unarchived" : "Session archived",
          notifyType: "info",
        });
      } catch (err: unknown) {
        reportError(err, "Failed to update archive state");
      }
    },
    [pushToast, reportError, workspaceOps],
  );

  const forkSession = useCallback(
    async (session: SessionSummary) => {
      try {
        const sessionId = await resumeSession(session.cwd, session.sessionPath);
        if (!sessionId) return;
        const tree = await workspaceOps.getSessionTree(session.sessionPath, sessionId);
        if (tree.activeLeafId) {
          await workspaceOps.forkFromEntry(tree.activeLeafId, sessionId);
          pushToast({ message: "Forked session from latest turn", notifyType: "info" });
        } else {
          setInspectorTab("tree");
          setInspectorOpen(true);
        }
      } catch (err: unknown) {
        reportError(err, "Failed to fork session");
      }
    },
    [pushToast, reportError, resumeSession, setInspectorOpen, setInspectorTab, workspaceOps],
  );

  const exportSessionMarkdown = useCallback(
    async (session: SessionSummary) => {
      try {
        const res = await workspaceOps.exportSessionMarkdown(session.sessionPath);
        if (res.saved) {
          pushToast({ message: `Exported ${res.filename}`, notifyType: "info" });
        } else if (res.error) {
          pushToast({ message: res.error, notifyType: "error" });
        }
      } catch (err: unknown) {
        reportError(err, "Failed to export markdown");
      }
    },
    [pushToast, reportError, workspaceOps],
  );

  const revealSessionInFinder = useCallback((session: SessionSummary) => {
    void window.piDesktop?.revealInFinder?.(session.sessionPath);
  }, []);

  const deleteSessions = useCallback(
    async (sessionPaths: string[]) => {
      try {
        await workspaceOps.deleteSessions(sessionPaths);
        return true;
      } catch (err: unknown) {
        reportError(err, "Failed to delete sessions");
        return false;
      }
    },
    [reportError, workspaceOps],
  );

  const openProjectInEditor = useCallback(
    (cwd: string) => {
      if (window.piDesktop?.openInEditor) {
        void window.piDesktop.openInEditor(cwd, settings.defaultEditor);
      } else {
        void window.piDesktop?.revealInFinder?.(cwd);
      }
    },
    [settings.defaultEditor],
  );

  const revealProjectInFinder = useCallback((cwd: string) => {
    void window.piDesktop?.revealInFinder?.(cwd);
  }, []);

  const togglePinProject = useCallback(
    (project: ProjectSummary) => {
      void workspaceOps
        .updateProjectMeta(project.cwd, { pinned: !project.pinned })
        .catch((err: unknown) => reportError(err, "Failed to update project"));
    },
    [reportError, workspaceOps],
  );

  const removeProject = useCallback(
    (cwd: string) => {
      void workspaceOps
        .removeProject(cwd)
        .then(() => {
          pushToast({
            message: `Removed ${getPathBasename(cwd)} from sidebar`,
            notifyType: "info",
          });
        })
        .catch((err: unknown) => reportError(err, "Failed to remove project"));
    },
    [pushToast, reportError, workspaceOps],
  );

  return {
    startPrimarySession,
    addProjectFolder,
    openSession,
    renameSession,
    togglePinSession,
    toggleArchiveSession,
    forkSession,
    exportSessionMarkdown,
    revealSessionInFinder,
    deleteSessions,
    openProjectInEditor,
    revealProjectInFinder,
    togglePinProject,
    removeProject,
  };
}
