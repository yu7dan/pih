import type {
  DaemonLogEntry,
  DaemonMethod,
  DaemonMethodMap,
  FileDiffDetail,
  GitBranchInfo,
  GitRevertResult,
  GitRevertTarget,
  GitWorkingTreeStatus,
  PiResourcesSnapshot,
  ProjectSummary,
  SessionTimelineSummary,
  SessionTree,
  WorkspaceFileEntry,
} from "@pi-desktop/shared";
import type { PiDesktopExportMarkdownResult } from "../env.js";
import type { DaemonRequestOptions } from "../lib/daemon-client.js";
import type { PushToastInput } from "./toast-store.js";

export interface DaemonRequester {
  request<TMethod extends DaemonMethod>(
    method: TMethod,
    params: DaemonMethodMap[TMethod]["params"],
    options?: DaemonRequestOptions,
  ): Promise<DaemonMethodMap[TMethod]["result"]>;
}

export interface SessionMetaPatch {
  pinned?: boolean;
  archived?: boolean;
  customTitle?: string | null;
}

export interface ProjectMetaPatch {
  pinned?: boolean;
  hidden?: boolean;
}

export interface ListWorkspaceFilesOptions {
  query?: string;
  maxResults?: number;
  includeDirectories?: boolean;
}

export interface ReadWorkspaceFileOptions {
  maxBytes?: number;
}

export interface GetFileDiffOptions {
  includeRawUnifiedDiff?: boolean;
}

export interface ExportSessionMarkdownResult {
  filename: string;
  markdown: string;
  saved: boolean;
  filePath?: string;
  canceled?: boolean;
  error?: string;
}

export interface ForkEntryResult {
  text?: string;
  cancelled: boolean;
}

export interface WorkspaceOps {
  renameSession: (
    sessionPath: string,
    name: string,
  ) => Promise<{ sessionPath: string; name: string }>;
  deleteSessions: (
    sessionPaths: string[],
  ) => Promise<{ deletedPaths: string[]; trashToken: string; count: number }>;
  restoreSessions: (
    trashToken: string,
  ) => Promise<{ restoredPaths: string[]; count: number }>;
  updateSessionMeta: (
    sessionPath: string,
    patch: SessionMetaPatch,
  ) => Promise<{ sessionPath: string; pinned: boolean; archived: boolean; customTitle?: string }>;
  exportSessionMarkdown: (sessionPath: string) => Promise<ExportSessionMarkdownResult>;
  addProject: (cwd: string) => Promise<ProjectSummary>;
  removeProject: (cwd: string) => Promise<{ cwd: string; removed: boolean }>;
  updateProjectMeta: (
    cwd: string,
    patch: ProjectMetaPatch,
  ) => Promise<{ cwd: string; pinned: boolean; hidden: boolean }>;
  listWorkspaceFiles: (
    cwd: string,
    opts?: ListWorkspaceFilesOptions,
  ) => Promise<{ cwd: string; files: WorkspaceFileEntry[]; truncated: boolean }>;
  readWorkspaceFile: (
    cwd: string,
    relativePath: string,
    opts?: ReadWorkspaceFileOptions,
  ) => Promise<{
    relativePath: string;
    content: string;
    truncated: boolean;
    binary: boolean;
    size: number;
  }>;
  getGitBranches: (
    cwd: string,
  ) => Promise<{ isGitRepo: boolean; currentBranch?: string; branches: GitBranchInfo[] }>;
  checkoutGitBranch: (
    cwd: string,
    branch: string,
    filePaths?: string[],
  ) => Promise<{ success: boolean; checkedOutRef: string; restoredFiles: string[] }>;
  getSessionTree: (sessionPath: string, sessionId?: string) => Promise<SessionTree>;
  forkFromEntry: (entryId: string, sessionId?: string) => Promise<ForkEntryResult>;
  getTurnDiffs: (sessionId: string) => Promise<SessionTimelineSummary>;
  getFileDiff: (
    sessionId: string,
    turnNumber: number | string | undefined,
    filePath: string,
    opts?: GetFileDiffOptions,
  ) => Promise<FileDiffDetail>;
  getGitStatus: (cwd: string) => Promise<GitWorkingTreeStatus>;
  revertGit: (target: GitRevertTarget) => Promise<GitRevertResult>;
  getPiResources: (cwd?: string) => Promise<PiResourcesSnapshot>;
  getDaemonLogs: (limit?: number) => Promise<DaemonLogEntry[]>;
}

export interface WorkspaceActionDeps {
  getClient: () => DaemonRequester | null;
  getActiveSessionId: () => string | null;
  refreshWorkspace?: () => Promise<void>;
  rehydrateSession?: (sessionId: string) => Promise<void>;
  pushToast?: (toast: PushToastInput) => string;
  exportMarkdownFile?: (
    defaultFilename: string,
    content: string,
  ) => Promise<PiDesktopExportMarkdownResult>;
}

function requireClient(getClient: () => DaemonRequester | null): DaemonRequester {
  const client = getClient();
  if (!client) {
    throw new Error("Pi Desktop daemon client is not connected");
  }
  return client;
}

function normalizeTurnId(turnNumber: number | string | undefined): string | undefined {
  if (turnNumber === undefined) return undefined;
  return typeof turnNumber === "number" ? `turn-${turnNumber}` : turnNumber;
}

/**
 * Pure factory producing all typed Phase 2 daemon RPC helpers with automatic
 * Undo toast wiring on `deleteSessions` and Electron file export integration.
 */
export function createWorkspaceActions(deps: WorkspaceActionDeps): WorkspaceOps {
  const refresh = () => {
    void deps.refreshWorkspace?.();
  };

  const restoreSessions: WorkspaceOps["restoreSessions"] = async (trashToken) => {
    const client = requireClient(deps.getClient);
    const res = await client.request("sessions.restore", { trashToken });
    refresh();
    if (res.count > 0) {
      deps.pushToast?.({
        message: res.count === 1 ? "Session restored" : `${res.count} sessions restored`,
        notifyType: "info",
      });
    }
    return res;
  };

  const deleteSessions: WorkspaceOps["deleteSessions"] = async (sessionPaths) => {
    const client = requireClient(deps.getClient);
    const res = await client.request("sessions.delete", { sessionPaths });
    refresh();
    if (res.count > 0 && res.trashToken) {
      deps.pushToast?.({
        message:
          res.count === 1 ? "Session moved to trash" : `${res.count} sessions moved to trash`,
        notifyType: "info",
        durationMs: 7000,
        action: {
          label: "Undo",
          onClick: async () => {
            await restoreSessions(res.trashToken);
          },
        },
      });
    }
    return res;
  };

  return {
    renameSession: async (sessionPath, name) => {
      const client = requireClient(deps.getClient);
      const res = await client.request("sessions.rename", { sessionPath, name });
      refresh();
      return res;
    },

    deleteSessions,
    restoreSessions,

    updateSessionMeta: async (sessionPath, patch) => {
      const client = requireClient(deps.getClient);
      const res = await client.request("sessions.update_meta", {
        sessionPath,
        ...patch,
      });
      refresh();
      return res;
    },

    exportSessionMarkdown: async (sessionPath) => {
      const client = requireClient(deps.getClient);
      const { filename, markdown } = await client.request("sessions.export_markdown", {
        sessionPath,
      });
      const exporter =
        deps.exportMarkdownFile ??
        (typeof window !== "undefined" ? window.piDesktop?.exportMarkdownFile : undefined);
      if (!exporter) {
        return { filename, markdown, saved: false };
      }
      const saveResult = await exporter(filename, markdown);
      return {
        filename,
        markdown,
        saved: saveResult.saved,
        filePath: saveResult.filePath,
        canceled: saveResult.canceled,
        error: saveResult.error,
      };
    },

    addProject: async (cwd) => {
      const client = requireClient(deps.getClient);
      const res = await client.request("projects.add", { cwd });
      refresh();
      return res.project;
    },

    removeProject: async (cwd) => {
      const client = requireClient(deps.getClient);
      const res = await client.request("projects.remove", { cwd });
      refresh();
      return res;
    },

    updateProjectMeta: async (cwd, patch) => {
      const client = requireClient(deps.getClient);
      const res = await client.request("projects.update_meta", { cwd, ...patch });
      refresh();
      return res;
    },

    listWorkspaceFiles: async (cwd, opts = {}) => {
      const client = requireClient(deps.getClient);
      return client.request("workspace.list_files", { cwd, ...opts });
    },

    readWorkspaceFile: async (cwd, relativePath, opts = {}) => {
      const client = requireClient(deps.getClient);
      return client.request("workspace.read_file", { cwd, relativePath, ...opts });
    },

    getGitBranches: async (cwd) => {
      const client = requireClient(deps.getClient);
      return client.request("workspace.git_branches", { cwd });
    },

    checkoutGitBranch: async (cwd, branch, filePaths) => {
      const client = requireClient(deps.getClient);
      const res = await client.request("git.checkout", {
        cwd,
        ref: branch,
        ...(filePaths ? { filePaths } : {}),
      });
      refresh();
      return res;
    },

    getSessionTree: async (sessionPath, sessionId) => {
      const client = requireClient(deps.getClient);
      const res = await client.request("sessions.get_tree", {
        sessionPath,
        ...(sessionId ? { sessionId } : {}),
      });
      return res.tree;
    },

    forkFromEntry: async (entryId, sessionId) => {
      const client = requireClient(deps.getClient);
      const targetSessionId = sessionId ?? deps.getActiveSessionId();
      if (!targetSessionId) {
        throw new Error("Cannot fork entry: no active session selected");
      }
      const { response } = await client.request("pi.command", {
        sessionId: targetSessionId,
        command: { type: "fork", entryId },
      });
      if (!response.success) {
        throw new Error(response.error);
      }
      if (response.command !== "fork") {
        throw new Error(`Unexpected Pi RPC response command '${response.command}' for fork`);
      }
      if (!response.data.cancelled) {
        void deps.rehydrateSession?.(targetSessionId);
        refresh();
      }
      return response.data;
    },

    getTurnDiffs: async (sessionId) => {
      const client = requireClient(deps.getClient);
      const res = await client.request("timeline.get_turns", { sessionId });
      return res.timeline;
    },

    getFileDiff: async (sessionId, turnNumber, filePath, opts = {}) => {
      const client = requireClient(deps.getClient);
      const turnId = normalizeTurnId(turnNumber);
      const res = await client.request("timeline.get_file_diff", {
        sessionId,
        ...(turnId ? { turnId } : {}),
        filePath,
        ...(opts.includeRawUnifiedDiff !== undefined
          ? { includeRawUnifiedDiff: opts.includeRawUnifiedDiff }
          : {}),
      });
      return res.diff;
    },

    getGitStatus: async (cwd) => {
      const client = requireClient(deps.getClient);
      const res = await client.request("timeline.get_git_status", { cwd });
      return res.status;
    },

    revertGit: async (target) => {
      const client = requireClient(deps.getClient);
      return client.request("git.revert", { target });
    },

    getPiResources: async (cwd) => {
      const client = requireClient(deps.getClient);
      return client.request("pi.resources", cwd ? { cwd } : {});
    },

    getDaemonLogs: async (limit) => {
      const client = requireClient(deps.getClient);
      const res = await client.request(
        "daemon.logs",
        limit !== undefined ? { limit } : {},
      );
      return res.entries;
    },
  };
}
