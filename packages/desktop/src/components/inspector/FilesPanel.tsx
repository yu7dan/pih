import { useCallback, useEffect, useMemo, useState } from "react";
import { FileCode2, RefreshCw, Search, X } from "lucide-react";
import type { WorkspaceFileEntry } from "@pi-desktop/shared";
import {
  useActiveSession,
  useDesktopSettings,
  useDesktopToasts,
  useWorkbenchLayout,
  useWorkspaceOps,
} from "../../state/index.js";
import { OdometerNumber, ProgressRing } from "../primitives/index.js";
import { FilePreviewPane, type FilePreviewData } from "./FilePreviewPane.js";
import { FileTreeBranch } from "./FileTreeBranch.js";
import { buildWorkspaceFileTree, filterWorkspaceFiles } from "./inspector-helpers.js";

export interface FilesPanelProps {
  readonly onInsertFilePath?: (path: string) => void;
}

function joinWorkspacePath(cwd: string, relativePath: string): string {
  return `${cwd.replace(/\/+$/, "")}/${relativePath.replace(/^\/+/, "")}`;
}

export function FilesPanel({ onInsertFilePath }: FilesPanelProps) {
  const activeSession = useActiveSession();
  const { settings } = useDesktopSettings();
  const { previewFilePath, clearFilePreview } = useWorkbenchLayout();
  const { pushToast } = useDesktopToasts();
  const { listWorkspaceFiles, readWorkspaceFile } = useWorkspaceOps();

  const [files, setFiles] = useState<WorkspaceFileEntry[]>([]);
  const [truncatedList, setTruncatedList] = useState(false);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [expandedDirs, setExpandedDirs] = useState<Set<string>>(new Set());

  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [preview, setPreview] = useState<FilePreviewData | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const cwd = activeSession?.cwd ?? null;

  const loadFiles = useCallback(async () => {
    if (!cwd) return;
    setLoadingList(true);
    setListError(null);
    try {
      const res = await listWorkspaceFiles(cwd, { maxResults: 500 });
      setFiles(res.files);
      setTruncatedList(res.truncated);
      const topDirs = new Set<string>();
      for (const entry of res.files) {
        const first = entry.relativePath.split("/")[0];
        if (first && entry.relativePath.includes("/")) {
          topDirs.add(first);
          if (topDirs.size >= 4) break;
        }
      }
      setExpandedDirs((prev) => (prev.size > 0 ? prev : topDirs));
    } catch (err) {
      setListError(err instanceof Error ? err.message : "Failed to list workspace files");
    } finally {
      setLoadingList(false);
    }
  }, [cwd, listWorkspaceFiles]);

  useEffect(() => {
    setFiles([]);
    setSelectedPath(null);
    setPreview(null);
    setExpandedDirs(new Set());
    if (cwd) void loadFiles();
  }, [cwd, loadFiles]);

  const openFile = useCallback(
    async (relativePath: string) => {
      if (!cwd) return;
      setSelectedPath(relativePath);
      setLoadingPreview(true);
      setPreviewError(null);

      const parts = relativePath.split("/");
      if (parts.length > 1) {
        setExpandedDirs((prev) => {
          const next = new Set(prev);
          let acc = "";
          for (let i = 0; i < parts.length - 1; i += 1) {
            acc = acc ? `${acc}/${parts[i]}` : parts[i]!;
            next.add(acc);
          }
          return next;
        });
      }

      try {
        const res = await readWorkspaceFile(cwd, relativePath, { maxBytes: 120_000 });
        setPreview(res);
      } catch (err) {
        setPreview(null);
        setPreviewError(err instanceof Error ? err.message : "Could not read file");
      } finally {
        setLoadingPreview(false);
      }
    },
    [cwd, readWorkspaceFile],
  );

  useEffect(() => {
    if (previewFilePath && cwd) {
      void openFile(previewFilePath);
    }
  }, [cwd, openFile, previewFilePath]);

  const treeNodes = useMemo(() => buildWorkspaceFileTree(files), [files]);
  const filteredFlat = useMemo(
    () => (query.trim() ? filterWorkspaceFiles(files, query) : []),
    [files, query],
  );

  const handleToggleDir = useCallback((path: string) => {
    setExpandedDirs((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }, []);

  const handleOpenInEditor = useCallback(
    (relativePath: string) => {
      if (!cwd) return;
      void window.piDesktop
        ?.openInEditor?.(joinWorkspacePath(cwd, relativePath), settings.defaultEditor)
        .then((res) => {
          if (res && !res.ok) {
            pushToast({ message: res.error ?? "Failed to open file", notifyType: "error" });
          }
        });
    },
    [cwd, pushToast, settings.defaultEditor],
  );

  const handleRevealInFinder = useCallback(
    (relativePath: string) => {
      if (!cwd) return;
      void window.piDesktop?.revealInFinder?.(joinWorkspacePath(cwd, relativePath));
    },
    [cwd],
  );

  if (!activeSession) {
    return (
      <div className="pi-inspector-empty">
        Open a workspace session to browse project files and preview code.
      </div>
    );
  }

  return (
    <div className="pi-files-panel">
      <div className="pi-inspector-subbar">
        <div className="pi-inspector-search">
          <Search size={12} strokeWidth={1.75} className="pi-inspector-search__icon" />
          <input
            type="text"
            className="pi-inspector-search__input"
            placeholder="Filter workspace files…"
            aria-label="Filter workspace files"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          {query ? (
            <button
              type="button"
              className="pi-inspector-search__clear"
              aria-label="Clear file filter"
              onClick={() => setQuery("")}
            >
              <X size={11} strokeWidth={1.75} />
            </button>
          ) : null}
        </div>
        <button
          type="button"
          className="pi-inspector-icon-btn"
          title="Refresh file list"
          aria-label="Refresh file list"
          onClick={() => void loadFiles()}
        >
          <RefreshCw size={13} strokeWidth={1.75} className={loadingList ? "pi-spin" : ""} />
        </button>
      </div>

      {listError ? <div className="pi-inspector-inline-error">{listError}</div> : null}

      <div className="pi-files-tree-wrap scrollbar-sleek">
        {loadingList && files.length === 0 ? (
          <div className="pi-inspector-loading">
            <ProgressRing progress={0} indeterminate size={16} strokeWidth={2} />
            <span>Indexing workspace files…</span>
          </div>
        ) : query.trim() ? (
          filteredFlat.length === 0 ? (
            <div className="pi-inspector-empty">No files matching &ldquo;{query}&rdquo;.</div>
          ) : (
            <div className="pi-files-flat-list">
              {filteredFlat.slice(0, 120).map((entry) => (
                <button
                  key={entry.relativePath}
                  type="button"
                  className="pi-files-flat-item"
                  data-selected={selectedPath === entry.relativePath ? "true" : "false"}
                  onClick={() => void openFile(entry.relativePath)}
                >
                  <FileCode2 size={13} strokeWidth={1.65} className="pi-files-icon" />
                  <span className="pi-files-flat-item__text">
                    <span className="pi-files-row__name">{entry.name}</span>
                    <span className="pi-files-flat-item__path pi-mono">
                      {entry.relativePath}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )
        ) : treeNodes.length === 0 ? (
          <div className="pi-inspector-empty">Workspace directory is empty.</div>
        ) : (
          <>
            <FileTreeBranch
              nodes={treeNodes}
              depth={0}
              expandedDirs={expandedDirs}
              selectedPath={selectedPath}
              onToggleDir={handleToggleDir}
              onSelectFile={(path) => void openFile(path)}
            />
            {truncatedList ? (
              <div className="pi-files-truncated pi-mono">
                Showing first <OdometerNumber value={files.length} /> indexed files — use filter to
                narrow.
              </div>
            ) : null}
          </>
        )}
      </div>

      {selectedPath ? (
        <FilePreviewPane
          selectedPath={selectedPath}
          preview={preview}
          loading={loadingPreview}
          error={previewError}
          defaultEditorLabel={settings.defaultEditor}
          onInsertFilePath={onInsertFilePath}
          onOpenInEditor={handleOpenInEditor}
          onRevealInFinder={handleRevealInFinder}
          onClose={() => {
            setSelectedPath(null);
            setPreview(null);
            clearFilePreview();
          }}
        />
      ) : null}
    </div>
  );
}
