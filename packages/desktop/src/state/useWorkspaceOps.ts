import { useContext, useMemo, useRef } from "react";
import { useDaemonClient } from "./daemon-client-context.js";
import { DesktopToastContext } from "./toast-store.js";
import { PiDesktopContext } from "./usePiDesktop.js";
import { createWorkspaceActions, type WorkspaceOps } from "./workspace-actions.js";

/**
 * React hook returning stable, strongly-typed Phase 2 workspace, session,
 * Git timeline, Pi ecosystem, and daemon diagnostic RPC operations.
 *
 * Automatically integrates Undo toasts on `deleteSessions` and Electron
 * native Save dialogs on `exportSessionMarkdown`.
 */
export function useWorkspaceOps(): WorkspaceOps {
  const { client, rehydrateSession } = useDaemonClient();
  const piCtx = useContext(PiDesktopContext);
  const toastCtx = useContext(DesktopToastContext);

  const clientRef = useRef(client);
  clientRef.current = client;

  const activeSessionIdRef = useRef(piCtx?.activeSessionId ?? null);
  activeSessionIdRef.current = piCtx?.activeSessionId ?? null;

  const refreshWorkspaceRef = useRef(piCtx?.refreshWorkspace);
  refreshWorkspaceRef.current = piCtx?.refreshWorkspace;

  const rehydrateSessionRef = useRef(rehydrateSession);
  rehydrateSessionRef.current = rehydrateSession;

  const pushToastRef = useRef(toastCtx?.pushToast);
  pushToastRef.current = toastCtx?.pushToast;

  return useMemo(
    () =>
      createWorkspaceActions({
        getClient: () => clientRef.current,
        getActiveSessionId: () => activeSessionIdRef.current,
        refreshWorkspace: () => refreshWorkspaceRef.current?.() ?? Promise.resolve(),
        rehydrateSession: (sessionId) => rehydrateSessionRef.current(sessionId),
        pushToast: (input) => pushToastRef.current?.(input) ?? "",
      }),
    [],
  );
}
