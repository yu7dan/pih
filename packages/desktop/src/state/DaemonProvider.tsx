import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  DAEMON_WS_PATH,
  DEFAULT_DAEMON_HOST,
  DEFAULT_DAEMON_PORT,
  type DaemonInfo,
  type ImageContent,
  type LiveSessionDescriptor,
  type ProjectSummary,
  type PromptDisposition,
  type QueuedInputDisposition,
  type RpcCommandPayload,
  type RpcExtensionUIResponse,
  type RpcResponse,
  type SessionSummary,
  type ThinkingLevel,
} from "@pi-desktop/shared";
import type { DesktopShortcutAction, DesktopTheme } from "../env.js";
import {
  DaemonClient,
  type DaemonConnectionStatus,
  type DaemonRequestOptions,
} from "../lib/daemon-client.js";
import {
  createInitialSessionViewState,
  sessionReducer,
} from "./session-reducer.js";
import type {
  ActiveSessionViewState,
  PiDesktopContextValue,
  RestoredQueueText,
  SessionReducerAction,
} from "./types.js";
import { DaemonClientContext, type DaemonClientBridge } from "./daemon-client-context.js";
import { PiDesktopContext } from "./usePiDesktop.js";

const THEME_STORAGE_KEY = "pi-desktop:theme";
const SIDEBAR_STORAGE_KEY = "pi-desktop:sidebar-open";

function readInitialTheme(): DesktopTheme {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "dark" || saved === "light") {
      return saved;
    }
  } catch {
    // Ignore storage errors in restricted contexts
  }
  if (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-color-scheme: light)").matches
  ) {
    return "light";
  }
  return "dark";
}

function readInitialSidebarOpen(): boolean {
  try {
    const saved = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
    if (saved === "false") return false;
  } catch {
    // Ignore
  }
  return true;
}

function applyThemeToDom(theme: DesktopTheme, animate: boolean): void {
  const root = document.documentElement;
  if (animate) {
    root.classList.add("pi-theme-transitioning");
    window.setTimeout(() => {
      root.classList.remove("pi-theme-transitioning");
    }, 240);
  }
  root.dataset.theme = theme;
  void window.piDesktop?.setWindowTheme(theme);
}

export interface DaemonProviderProps {
  children: ReactNode;
  /**
   * When true (default when composed via `<DesktopProviders>`), theme DOM sync and
   * global shortcut bindings are delegated to `<SettingsProvider>` and
   * `<WorkbenchLayoutProvider>` so there are zero duplicate listeners or DOM writes.
   */
  managedByShell?: boolean;
}

export function DaemonProvider({ children, managedByShell = false }: DaemonProviderProps) {
  const clientRef = useRef<DaemonClient | null>(null);
  const [daemonClient, setDaemonClient] = useState<DaemonClient | null>(null);
  const activeSessionIdRef = useRef<string | null>(null);
  const draftSeqRef = useRef(0);
  const bashSeqRef = useRef(0);
  const workspaceRefreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [wsUrl, setWsUrl] = useState(
    `ws://${DEFAULT_DAEMON_HOST}:${DEFAULT_DAEMON_PORT}${DAEMON_WS_PATH}`,
  );
  const [connectionStatus, setConnectionStatus] =
    useState<DaemonConnectionStatus>("connecting");
  const [daemonInfo, setDaemonInfo] = useState<DaemonInfo | null>(null);
  const [connectionError, setConnectionError] = useState<string | null>(null);

  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [liveSessions, setLiveSessions] = useState<LiveSessionDescriptor[]>([]);
  const [isLoadingWorkspace, setIsLoadingWorkspace] = useState(false);

  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [sessionsById, setSessionsById] = useState<Record<string, ActiveSessionViewState>>({});
  const [restoredDraft, setRestoredDraft] = useState<{ text: string; seq: number } | null>(null);

  const [theme, setThemeState] = useState<DesktopTheme>(() => readInitialTheme());
  const [sidebarOpen, setSidebarOpenState] = useState<boolean>(() => readInitialSidebarOpen());
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

  activeSessionIdRef.current = activeSessionId;

  const dispatchSession = useCallback(
    (
      sessionId: string,
      action: SessionReducerAction,
      fallbackCwd = "",
      descriptor: LiveSessionDescriptor | null = null,
    ) => {
      setSessionsById((prev) => {
        const existing =
          prev[sessionId] ?? createInitialSessionViewState(sessionId, fallbackCwd, descriptor);
        const next = sessionReducer(existing, action);
        if (next === existing && prev[sessionId]) {
          return prev;
        }
        return { ...prev, [sessionId]: next };
      });
    },
    [],
  );

  // Sync theme on mount & change (skipped when SettingsProvider owns DOM sync)
  useEffect(() => {
    if (managedByShell) return;
    applyThemeToDom(theme, false);
  }, [managedByShell]);

  const setTheme = useCallback(
    (next: DesktopTheme) => {
      setThemeState(next);
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore
      }
      if (!managedByShell) {
        applyThemeToDom(next, true);
      }
    },
    [managedByShell],
  );

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: DesktopTheme = prev === "dark" ? "light" : "dark";
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore
      }
      if (!managedByShell) {
        applyThemeToDom(next, true);
      }
      return next;
    });
  }, [managedByShell]);

  const setSidebarOpen = useCallback((open: boolean) => {
    setSidebarOpenState(open);
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(open));
    } catch {
      // Ignore
    }
  }, []);

  const toggleSidebar = useCallback(() => {
    setSidebarOpenState((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Ignore
      }
      return next;
    });
  }, []);

  const toggleCommandPalette = useCallback(() => {
    setCommandPaletteOpen((prev) => !prev);
  }, []);

  const sendPiCommand = useCallback(
    async (
      sessionId: string,
      command: RpcCommandPayload,
      options?: DaemonRequestOptions,
    ): Promise<RpcResponse> => {
      const client = clientRef.current;
      if (!client) {
        throw new Error("Daemon client not initialized");
      }
      const res = await client.request("pi.command", { sessionId, command }, options);
      return res.response;
    },
    [],
  );

  const refreshWorkspace = useCallback(async () => {
    const client = clientRef.current;
    if (!client || client.getStatus() !== "connected") return;

    setIsLoadingWorkspace(true);
    try {
      const [infoRes, projectsRes, sessionsRes, liveRes] = await Promise.allSettled([
        client.request("daemon.info", {}),
        client.request("projects.list", { includeSessions: true }),
        client.request("sessions.list", { limit: 200 }),
        client.request("sessions.list_live", {}),
      ]);

      if (infoRes.status === "fulfilled") {
        setDaemonInfo(infoRes.value);
      }
      if (projectsRes.status === "fulfilled") {
        setProjects(projectsRes.value.projects);
      }
      if (sessionsRes.status === "fulfilled") {
        setSessions(sessionsRes.value.sessions);
      }
      if (liveRes.status === "fulfilled") {
        setLiveSessions(liveRes.value.sessions);
        for (const descriptor of liveRes.value.sessions) {
          dispatchSession(
            descriptor.sessionId,
            { type: "UPDATE_DESCRIPTOR", descriptor },
            descriptor.cwd,
            descriptor,
          );
        }
      }
    } finally {
      setIsLoadingWorkspace(false);
    }
  }, [dispatchSession]);

  const scheduleWorkspaceRefresh = useCallback(() => {
    if (workspaceRefreshTimerRef.current !== null) {
      clearTimeout(workspaceRefreshTimerRef.current);
    }
    workspaceRefreshTimerRef.current = setTimeout(() => {
      workspaceRefreshTimerRef.current = null;
      void refreshWorkspace();
    }, 180);
  }, [refreshWorkspace]);

  const hydrateSession = useCallback(
    async (sessionId: string, cwd: string, descriptor: LiveSessionDescriptor | null = null) => {
      dispatchSession(sessionId, { type: "SET_HYDRATING", hydrating: true }, cwd, descriptor);

      const [stateRes, messagesRes, entriesRes, modelsRes, thinkingRes, commandsRes, statsRes] =
        await Promise.allSettled([
          sendPiCommand(sessionId, { type: "get_state" }),
          sendPiCommand(sessionId, { type: "get_messages" }),
          sendPiCommand(sessionId, { type: "get_entries" }),
          sendPiCommand(sessionId, { type: "get_available_models" }),
          sendPiCommand(sessionId, { type: "get_available_thinking_levels" }),
          sendPiCommand(sessionId, { type: "get_commands" }),
          sendPiCommand(sessionId, { type: "get_session_stats" }),
        ]);

      if (
        stateRes.status === "fulfilled" &&
        stateRes.value.success &&
        stateRes.value.command === "get_state"
      ) {
        dispatchSession(
          sessionId,
          { type: "HYDRATE_STATE", state: stateRes.value.data },
          cwd,
          descriptor,
        );
      }

      if (
        messagesRes.status === "fulfilled" &&
        messagesRes.value.success &&
        messagesRes.value.command === "get_messages"
      ) {
        dispatchSession(
          sessionId,
          { type: "HYDRATE_MESSAGES", messages: messagesRes.value.data.messages },
          cwd,
          descriptor,
        );
      }

      if (
        entriesRes.status === "fulfilled" &&
        entriesRes.value.success &&
        entriesRes.value.command === "get_entries"
      ) {
        dispatchSession(
          sessionId,
          { type: "HYDRATE_ENTRIES", entries: entriesRes.value.data.entries },
          cwd,
          descriptor,
        );
      }

      if (
        modelsRes.status === "fulfilled" &&
        modelsRes.value.success &&
        modelsRes.value.command === "get_available_models"
      ) {
        dispatchSession(
          sessionId,
          { type: "HYDRATE_MODELS", models: modelsRes.value.data.models },
          cwd,
          descriptor,
        );
      }

      if (
        thinkingRes.status === "fulfilled" &&
        thinkingRes.value.success &&
        thinkingRes.value.command === "get_available_thinking_levels"
      ) {
        dispatchSession(
          sessionId,
          { type: "HYDRATE_THINKING_LEVELS", levels: thinkingRes.value.data.levels },
          cwd,
          descriptor,
        );
      }

      if (
        commandsRes.status === "fulfilled" &&
        commandsRes.value.success &&
        commandsRes.value.command === "get_commands"
      ) {
        dispatchSession(
          sessionId,
          { type: "HYDRATE_COMMANDS", commands: commandsRes.value.data.commands },
          cwd,
          descriptor,
        );
      }

      if (
        statsRes.status === "fulfilled" &&
        statsRes.value.success &&
        statsRes.value.command === "get_session_stats"
      ) {
        dispatchSession(
          sessionId,
          { type: "HYDRATE_STATS", stats: statsRes.value.data },
          cwd,
          descriptor,
        );
      }

      dispatchSession(sessionId, { type: "SET_HYDRATING", hydrating: false }, cwd, descriptor);
    },
    [dispatchSession, sendPiCommand],
  );

  const refreshSessionStats = useCallback(
    async (sessionId: string) => {
      try {
        const res = await sendPiCommand(sessionId, { type: "get_session_stats" });
        if (res.success && res.command === "get_session_stats") {
          dispatchSession(sessionId, { type: "HYDRATE_STATS", stats: res.data });
        }
      } catch {
        // Non-fatal telemetry refresh failure
      }
    },
    [dispatchSession, sendPiCommand],
  );

  // Bootstrap resilient WebSocket client
  useEffect(() => {
    let active = true;
    let client: DaemonClient | null = null;

    async function init() {
      const config = await window.piDesktop?.getDaemonConfig();
      const targetUrl =
        config?.wsUrl ?? `ws://${DEFAULT_DAEMON_HOST}:${DEFAULT_DAEMON_PORT}${DAEMON_WS_PATH}`;
      if (!active) return;

      setWsUrl(targetUrl);
      client = new DaemonClient(targetUrl, {
        autoReconnect: true,
        initialReconnectDelayMs: 400,
        maxReconnectDelayMs: 8000,
      });
      clientRef.current = client;
      setDaemonClient(client);

      client.onStatusChange((next) => {
        if (!active) return;
        setConnectionStatus(next);
        if (next === "connected") {
          setConnectionError(null);
          void refreshWorkspace();
          const currentId = activeSessionIdRef.current;
          if (currentId) {
            void hydrateSession(currentId, "");
          }
        }
      });

      client.onEvent("daemon.ready", (payload) => {
        if (!active) return;
        setDaemonInfo(payload.info);
        setConnectionError(null);
      });

      client.onEvent("projects.updated", () => {
        if (!active) return;
        scheduleWorkspaceRefresh();
      });

      client.onEvent("session.lifecycle", ({ session, reason }) => {
        if (!active) return;
        setLiveSessions((prev) => {
          if (reason === "closed" || reason === "exited") {
            return prev.filter((item) => item.sessionId !== session.sessionId);
          }
          const idx = prev.findIndex((item) => item.sessionId === session.sessionId);
          if (idx >= 0) {
            const copy = [...prev];
            copy[idx] = session;
            return copy;
          }
          return [session, ...prev];
        });

        dispatchSession(
          session.sessionId,
          { type: "UPDATE_DESCRIPTOR", descriptor: session },
          session.cwd,
          session,
        );

        if (reason === "attached" || reason === "closed" || reason === "exited") {
          scheduleWorkspaceRefresh();
        }
      });

      client.onEvent("pi.event", ({ sessionId, event }) => {
        if (!active) return;
        dispatchSession(sessionId, { type: "PI_EVENT", event });
        if (event.type === "agent_settled" || event.type === "compaction_end") {
          void refreshSessionStats(sessionId);
          scheduleWorkspaceRefresh();
        }
      });

      client.onEvent("pi.extension_ui_request", ({ sessionId, request }) => {
        if (!active) return;
        dispatchSession(sessionId, { type: "EXTENSION_UI_REQUEST", request });
      });

      client.onEvent("pi.process_exit", ({ sessionId, exitCode, signal, unexpected, stderrTail }) => {
        if (!active) return;
        dispatchSession(sessionId, {
          type: "PROCESS_EXIT",
          exitCode,
          signal,
          unexpected,
          stderrTail,
        });
      });

      try {
        await client.connect();
      } catch (err) {
        if (active) {
          setConnectionError(err instanceof Error ? err.message : String(err));
        }
      }
    }

    void init();

    return () => {
      active = false;
      if (workspaceRefreshTimerRef.current !== null) {
        clearTimeout(workspaceRefreshTimerRef.current);
      }
      client?.disconnect();
      clientRef.current = null;
      setDaemonClient(null);
    };
  }, [dispatchSession, hydrateSession, refreshSessionStats, refreshWorkspace, scheduleWorkspaceRefresh]);

  const reconnectDaemon = useCallback(async () => {
    const client = clientRef.current;
    if (!client) return;
    try {
      await window.piDesktop?.ensureDaemonRunning?.();
      await client.connect();
      setConnectionError(null);
    } catch (err) {
      setConnectionError(err instanceof Error ? err.message : String(err));
    }
  }, []);

  const attachAndHydrate = useCallback(
    async (params: {
      cwd: string;
      sessionPath?: string;
      sessionId?: string;
      mode?: "new" | "resume" | "ephemeral";
      provider?: string;
      model?: string;
      name?: string;
    }): Promise<string | null> => {
      const client = clientRef.current;
      if (!client || client.getStatus() !== "connected") {
        setConnectionError("Daemon is not connected");
        return null;
      }

      const { session } = await client.request("sessions.attach", params);
      setLiveSessions((prev) => {
        const idx = prev.findIndex((item) => item.sessionId === session.sessionId);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = session;
          return copy;
        }
        return [session, ...prev];
      });

      dispatchSession(
        session.sessionId,
        { type: "UPDATE_DESCRIPTOR", descriptor: session },
        session.cwd,
        session,
      );
      setActiveSessionId(session.sessionId);

      await hydrateSession(session.sessionId, session.cwd, session);
      scheduleWorkspaceRefresh();
      return session.sessionId;
    },
    [dispatchSession, hydrateSession, scheduleWorkspaceRefresh],
  );

  const startNewSession = useCallback(
    async (
      cwd: string,
      options?: { provider?: string; model?: string; name?: string },
    ): Promise<string | null> => {
      return attachAndHydrate({
        cwd,
        mode: "new",
        provider: options?.provider,
        model: options?.model,
        name: options?.name,
      });
    },
    [attachAndHydrate],
  );

  const resumeSession = useCallback(
    async (cwd: string, sessionPath: string): Promise<string | null> => {
      // If a live session already tracks this exact sessionPath, reuse it cleanly
      const existingLive = liveSessions.find((s) => s.sessionPath === sessionPath);
      if (existingLive) {
        return attachAndHydrate({
          cwd,
          sessionId: existingLive.sessionId,
          sessionPath,
          mode: "resume",
        });
      }
      return attachAndHydrate({
        cwd,
        sessionPath,
        mode: "resume",
      });
    },
    [attachAndHydrate, liveSessions],
  );

  const selectLiveSession = useCallback(
    async (sessionId: string): Promise<void> => {
      const descriptor = liveSessions.find((s) => s.sessionId === sessionId) ?? null;
      setActiveSessionId(sessionId);
      await hydrateSession(sessionId, descriptor?.cwd ?? "", descriptor);
    },
    [hydrateSession, liveSessions],
  );

  const closeSession = useCallback(
    async (sessionId: string, force = false): Promise<void> => {
      const client = clientRef.current;
      if (!client || client.getStatus() !== "connected") return;

      await client.request("sessions.close", { sessionId, force });
      setLiveSessions((prev) => prev.filter((s) => s.sessionId !== sessionId));
      setSessionsById((prev) => {
        const next = { ...prev };
        delete next[sessionId];
        return next;
      });
      setActiveSessionId((prev) => (prev === sessionId ? null : prev));
      scheduleWorkspaceRefresh();
    },
    [scheduleWorkspaceRefresh],
  );

  const openFolderAndStartSession = useCallback(async (): Promise<string | null> => {
    const picked = await window.piDesktop?.pickDirectory();
    if (picked) {
      return startNewSession(picked);
    }
    return null;
  }, [startNewSession]);

  const deselectSession = useCallback(() => {
    setActiveSessionId(null);
  }, []);

  // Pi Command Helpers (Active Session)
  const sendPrompt = useCallback(
    async (
      message: string,
      images?: ImageContent[],
      streamingBehavior?: "steer" | "followUp",
    ): Promise<PromptDisposition | null> => {
      const sessionId = activeSessionIdRef.current;
      if (!sessionId) return null;

      try {
        const res = await sendPiCommand(sessionId, {
          type: "prompt",
          message,
          images: images && images.length > 0 ? images : undefined,
          streamingBehavior,
        });
        if (!res.success) {
          dispatchSession(sessionId, { type: "SET_ERROR", message: res.error });
          return null;
        }
        if (res.command === "prompt") {
          dispatchSession(sessionId, {
            type: "PROMPT_RESULT",
            message,
            disposition: res.data.disposition,
            streamingBehavior,
          });
          return res.data.disposition;
        }
        return null;
      } catch (err) {
        dispatchSession(sessionId, {
          type: "SET_ERROR",
          message: err instanceof Error ? err.message : String(err),
        });
        return null;
      }
    },
    [dispatchSession, sendPiCommand],
  );

  const sendSteer = useCallback(
    async (message: string, images?: ImageContent[]): Promise<QueuedInputDisposition | null> => {
      const sessionId = activeSessionIdRef.current;
      if (!sessionId) return null;

      try {
        const res = await sendPiCommand(sessionId, {
          type: "steer",
          message,
          images: images && images.length > 0 ? images : undefined,
        });
        if (!res.success) {
          dispatchSession(sessionId, { type: "SET_ERROR", message: res.error });
          return null;
        }
        if (res.command === "steer") {
          dispatchSession(sessionId, {
            type: "STEER_RESULT",
            message,
            disposition: res.data.disposition,
          });
          return res.data.disposition;
        }
        return null;
      } catch (err) {
        dispatchSession(sessionId, {
          type: "SET_ERROR",
          message: err instanceof Error ? err.message : String(err),
        });
        return null;
      }
    },
    [dispatchSession, sendPiCommand],
  );

  const sendFollowUp = useCallback(
    async (message: string, images?: ImageContent[]): Promise<QueuedInputDisposition | null> => {
      const sessionId = activeSessionIdRef.current;
      if (!sessionId) return null;

      try {
        const res = await sendPiCommand(sessionId, {
          type: "follow_up",
          message,
          images: images && images.length > 0 ? images : undefined,
        });
        if (!res.success) {
          dispatchSession(sessionId, { type: "SET_ERROR", message: res.error });
          return null;
        }
        if (res.command === "follow_up") {
          dispatchSession(sessionId, {
            type: "FOLLOW_UP_RESULT",
            message,
            disposition: res.data.disposition,
          });
          return res.data.disposition;
        }
        return null;
      } catch (err) {
        dispatchSession(sessionId, {
          type: "SET_ERROR",
          message: err instanceof Error ? err.message : String(err),
        });
        return null;
      }
    },
    [dispatchSession, sendPiCommand],
  );

  const clearQueue = useCallback(async (): Promise<RestoredQueueText> => {
    const sessionId = activeSessionIdRef.current;
    if (!sessionId) return { steering: [], followUp: [] };

    try {
      const clearRes = await sendPiCommand(sessionId, { type: "clear_queue" });
      if (clearRes.success && clearRes.command === "clear_queue") {
        const restored: RestoredQueueText = {
          steering: [...clearRes.data.steering],
          followUp: [...clearRes.data.followUp],
        };
        dispatchSession(sessionId, { type: "CLEAR_QUEUE_RESULT" });
        const combined = [...restored.steering, ...restored.followUp].filter(Boolean).join("\n");
        if (combined) {
          draftSeqRef.current += 1;
          setRestoredDraft({ text: combined, seq: draftSeqRef.current });
        }
        return restored;
      }
    } catch {
      // Non-fatal: caller may still proceed to abort
    }
    return { steering: [], followUp: [] };
  }, [dispatchSession, sendPiCommand]);

  const abortRun = useCallback(async (): Promise<RestoredQueueText> => {
    const sessionId = activeSessionIdRef.current;
    if (!sessionId) return { steering: [], followUp: [] };

    // Pi 1.7.0 Esc-to-cancel contract: clear_queue before abort & restore queued text
    const restored = await clearQueue();

    try {
      await sendPiCommand(sessionId, { type: "abort" });
    } catch (err) {
      dispatchSession(sessionId, {
        type: "SET_ERROR",
        message: err instanceof Error ? err.message : String(err),
      });
    }

    return restored;
  }, [clearQueue, dispatchSession, sendPiCommand]);

  const runBash = useCallback(
    async (command: string, excludeFromContext = false): Promise<void> => {
      const sessionId = activeSessionIdRef.current;
      if (!sessionId) return;

      bashSeqRef.current += 1;
      const localId = `bash-${bashSeqRef.current}`;
      dispatchSession(sessionId, {
        type: "BASH_STARTED",
        id: localId,
        command,
        excludeFromContext,
      });

      try {
        const res = await sendPiCommand(
          sessionId,
          { type: "bash", command, excludeFromContext },
          { timeoutMs: 0 },
        );
        if (!res.success) {
          dispatchSession(sessionId, {
            type: "BASH_FINISHED",
            id: localId,
            command,
            output: res.error,
            exitCode: 1,
            cancelled: false,
            truncated: false,
          });
          return;
        }
        if (res.command === "bash") {
          dispatchSession(sessionId, {
            type: "BASH_FINISHED",
            id: localId,
            command,
            output: res.data.output,
            exitCode: res.data.exitCode,
            cancelled: res.data.cancelled,
            truncated: res.data.truncated,
            fullOutputPath: res.data.fullOutputPath,
          });
        }
      } catch (err) {
        dispatchSession(sessionId, {
          type: "BASH_FINISHED",
          id: localId,
          command,
          output: err instanceof Error ? err.message : String(err),
          exitCode: 1,
          cancelled: false,
          truncated: false,
        });
      }
    },
    [dispatchSession, sendPiCommand],
  );

  const abortBash = useCallback(async () => {
    const sessionId = activeSessionIdRef.current;
    if (!sessionId) return;
    try {
      await sendPiCommand(sessionId, { type: "abort_bash" });
    } catch {
      // Ignore
    }
  }, [sendPiCommand]);

  const setModel = useCallback(
    async (provider: string, modelId: string): Promise<void> => {
      const sessionId = activeSessionIdRef.current;
      if (!sessionId) return;

      try {
        const res = await sendPiCommand(sessionId, { type: "set_model", provider, modelId });
        if (!res.success) {
          dispatchSession(sessionId, { type: "SET_ERROR", message: res.error });
          return;
        }
        if (res.command === "set_model") {
          dispatchSession(sessionId, { type: "SET_MODEL_OPTIMISTIC", model: res.data });
          // Refresh supported thinking levels for the newly chosen model
          const levelsRes = await sendPiCommand(sessionId, {
            type: "get_available_thinking_levels",
          });
          if (levelsRes.success && levelsRes.command === "get_available_thinking_levels") {
            dispatchSession(sessionId, {
              type: "HYDRATE_THINKING_LEVELS",
              levels: levelsRes.data.levels,
            });
          }
        }
      } catch (err) {
        dispatchSession(sessionId, {
          type: "SET_ERROR",
          message: err instanceof Error ? err.message : String(err),
        });
      }
    },
    [dispatchSession, sendPiCommand],
  );

  const setThinkingLevel = useCallback(
    async (level: ThinkingLevel): Promise<void> => {
      const sessionId = activeSessionIdRef.current;
      if (!sessionId) return;

      dispatchSession(sessionId, { type: "SET_THINKING_LEVEL_OPTIMISTIC", level });
      try {
        const res = await sendPiCommand(sessionId, { type: "set_thinking_level", level });
        if (!res.success) {
          dispatchSession(sessionId, { type: "SET_ERROR", message: res.error });
        }
      } catch (err) {
        dispatchSession(sessionId, {
          type: "SET_ERROR",
          message: err instanceof Error ? err.message : String(err),
        });
      }
    },
    [dispatchSession, sendPiCommand],
  );

  const cycleThinkingLevel = useCallback(async (): Promise<void> => {
    const sessionId = activeSessionIdRef.current;
    if (!sessionId) return;

    try {
      const res = await sendPiCommand(sessionId, { type: "cycle_thinking_level" });
      if (res.success && res.command === "cycle_thinking_level" && res.data) {
        dispatchSession(sessionId, {
          type: "SET_THINKING_LEVEL_OPTIMISTIC",
          level: res.data.level,
        });
      }
    } catch {
      // Ignore
    }
  }, [dispatchSession, sendPiCommand]);

  const compactSession = useCallback(
    async (customInstructions?: string): Promise<void> => {
      const sessionId = activeSessionIdRef.current;
      if (!sessionId) return;

      try {
        const res = await sendPiCommand(
          sessionId,
          { type: "compact", customInstructions },
          { timeoutMs: 0 },
        );
        if (!res.success) {
          dispatchSession(sessionId, { type: "SET_ERROR", message: res.error });
          return;
        }
        await refreshSessionStats(sessionId);
      } catch (err) {
        dispatchSession(sessionId, {
          type: "SET_ERROR",
          message: err instanceof Error ? err.message : String(err),
        });
      }
    },
    [dispatchSession, refreshSessionStats, sendPiCommand],
  );

  const renameSession = useCallback(
    async (name: string): Promise<void> => {
      const sessionId = activeSessionIdRef.current;
      if (!sessionId) return;
      try {
        await sendPiCommand(sessionId, { type: "set_session_name", name });
        scheduleWorkspaceRefresh();
      } catch {
        // Ignore
      }
    },
    [scheduleWorkspaceRefresh, sendPiCommand],
  );

  const respondExtensionUI = useCallback(
    async (response: RpcExtensionUIResponse): Promise<void> => {
      const sessionId = activeSessionIdRef.current;
      const client = clientRef.current;
      if (!sessionId || !client) return;

      dispatchSession(sessionId, { type: "EXTENSION_UI_RESPONDED", id: response.id });
      try {
        await client.request("pi.extension_ui_response", { sessionId, response });
      } catch (err) {
        dispatchSession(sessionId, {
          type: "SET_ERROR",
          message: err instanceof Error ? err.message : String(err),
        });
      }
    },
    [dispatchSession],
  );

  const dismissNotification = useCallback(
    (id: string) => {
      const sessionId = activeSessionIdRef.current;
      if (!sessionId) return;
      dispatchSession(sessionId, { type: "DISMISS_NOTIFICATION", id });
    },
    [dispatchSession],
  );

  const refreshActiveSessionStats = useCallback(async () => {
    const sessionId = activeSessionIdRef.current;
    if (!sessionId) return;
    await refreshSessionStats(sessionId);
  }, [refreshSessionStats]);

  // Unified Shortcut Handler (Electron native menu + Browser fallback)
  const handleShortcutAction = useCallback(
    (action: DesktopShortcutAction) => {
      switch (action) {
        case "command-palette":
          toggleCommandPalette();
          break;
        case "toggle-sidebar":
          toggleSidebar();
          break;
        case "toggle-theme":
          toggleTheme();
          break;
        case "abort-stream":
          void abortRun();
          break;
        case "new-session": {
          const current = activeSessionIdRef.current
            ? sessionsById[activeSessionIdRef.current]
            : null;
          const fallbackCwd = current?.cwd || projects[0]?.cwd;
          if (fallbackCwd) {
            void startNewSession(fallbackCwd);
          } else {
            void openFolderAndStartSession();
          }
          break;
        }
      }
    },
    [
      abortRun,
      openFolderAndStartSession,
      projects,
      sessionsById,
      startNewSession,
      toggleCommandPalette,
      toggleSidebar,
      toggleTheme,
    ],
  );

  useEffect(() => {
    if (managedByShell) return;
    const unsubElectron = window.piDesktop?.onShortcut(handleShortcutAction);

    const onKeyDown = (event: KeyboardEvent) => {
      const mod = event.metaKey || event.ctrlKey;
      if (!mod) return;

      const key = event.key.toLowerCase();
      if (key === "k" && !event.shiftKey && !event.altKey) {
        event.preventDefault();
        handleShortcutAction("command-palette");
      } else if (key === "b" && !event.shiftKey && !event.altKey) {
        event.preventDefault();
        handleShortcutAction("toggle-sidebar");
      } else if (key === "n" && !event.shiftKey && !event.altKey) {
        event.preventDefault();
        handleShortcutAction("new-session");
      } else if (key === "." && !event.shiftKey && !event.altKey) {
        event.preventDefault();
        handleShortcutAction("abort-stream");
      } else if (key === "l" && event.shiftKey && !event.altKey) {
        event.preventDefault();
        handleShortcutAction("toggle-theme");
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      unsubElectron?.();
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [handleShortcutAction, managedByShell]);

  const activeSession = activeSessionId ? (sessionsById[activeSessionId] ?? null) : null;

  // Reflect extension `setTitle` or active session title on document.title
  useEffect(() => {
    if (activeSession?.windowTitle) {
      document.title = activeSession.windowTitle;
    } else if (activeSession?.sessionName) {
      document.title = `${activeSession.sessionName} — Pi Desktop`;
    } else {
      document.title = "Pi Desktop";
    }
  }, [activeSession?.sessionName, activeSession?.windowTitle]);

  const value = useMemo<PiDesktopContextValue>(
    () => ({
      connectionStatus,
      daemonInfo,
      connectionError,
      wsUrl,
      reconnectDaemon,
      projects,
      sessions,
      liveSessions,
      isLoadingWorkspace,
      refreshWorkspace,
      activeSessionId,
      activeSession,
      sessionsById,
      startNewSession,
      resumeSession,
      selectLiveSession,
      closeSession,
      openFolderAndStartSession,
      deselectSession,
      sendPrompt,
      sendSteer,
      sendFollowUp,
      clearQueue,
      abortRun,
      runBash,
      abortBash,
      setModel,
      setThinkingLevel,
      cycleThinkingLevel,
      compactSession,
      renameSession,
      respondExtensionUI,
      dismissNotification,
      refreshActiveSessionStats,
      theme,
      setTheme,
      toggleTheme,
      sidebarOpen,
      setSidebarOpen,
      toggleSidebar,
      commandPaletteOpen,
      setCommandPaletteOpen,
      toggleCommandPalette,
      restoredDraft,
    }),
    [
      connectionStatus,
      daemonInfo,
      connectionError,
      wsUrl,
      reconnectDaemon,
      projects,
      sessions,
      liveSessions,
      isLoadingWorkspace,
      refreshWorkspace,
      activeSessionId,
      activeSession,
      sessionsById,
      startNewSession,
      resumeSession,
      selectLiveSession,
      closeSession,
      openFolderAndStartSession,
      deselectSession,
      sendPrompt,
      sendSteer,
      sendFollowUp,
      clearQueue,
      abortRun,
      runBash,
      abortBash,
      setModel,
      setThinkingLevel,
      cycleThinkingLevel,
      compactSession,
      renameSession,
      respondExtensionUI,
      dismissNotification,
      refreshActiveSessionStats,
      theme,
      setTheme,
      toggleTheme,
      sidebarOpen,
      setSidebarOpen,
      toggleSidebar,
      commandPaletteOpen,
      toggleCommandPalette,
      restoredDraft,
    ],
  );

  const rehydrateSession = useCallback(
    async (sessionId: string) => {
      const existing = sessionsById[sessionId];
      await hydrateSession(sessionId, existing?.cwd ?? "", existing?.descriptor ?? null);
    },
    [hydrateSession, sessionsById],
  );

  const clientBridge = useMemo<DaemonClientBridge>(
    () => ({
      client: daemonClient,
      connectionStatus,
      rehydrateSession,
    }),
    [connectionStatus, daemonClient, rehydrateSession],
  );

  return (
    <DaemonClientContext.Provider value={clientBridge}>
      <PiDesktopContext.Provider value={value}>{children}</PiDesktopContext.Provider>
    </DaemonClientContext.Provider>
  );
}
