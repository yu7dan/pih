import { ChevronRight, FileCode2, Folder, FolderOpen } from "lucide-react";
import { SpringCollapse } from "../primitives/index.js";
import { formatFileSize, type FileTreeNode } from "./inspector-helpers.js";

export interface FileTreeBranchProps {
  readonly nodes: readonly FileTreeNode[];
  readonly depth: number;
  readonly expandedDirs: ReadonlySet<string>;
  readonly selectedPath: string | null;
  readonly onToggleDir: (path: string) => void;
  readonly onSelectFile: (path: string) => void;
}

export function FileTreeBranch({
  nodes,
  depth,
  expandedDirs,
  selectedPath,
  onToggleDir,
  onSelectFile,
}: FileTreeBranchProps) {
  return (
    <div className="pi-files-branch">
      {nodes.map((node) => {
        if (node.isDirectory) {
          const isOpen = expandedDirs.has(node.path);
          return (
            <div key={node.path} className="pi-files-dir">
              <button
                type="button"
                className="pi-files-row"
                aria-expanded={isOpen}
                style={{ paddingLeft: `${8 + depth * 14}px` }}
                onClick={() => onToggleDir(node.path)}
              >
                <ChevronRight size={12} strokeWidth={1.75} className="pi-chevron pi-files-chev" />
                {isOpen ? (
                  <FolderOpen size={13} strokeWidth={1.65} className="pi-files-icon" />
                ) : (
                  <Folder size={13} strokeWidth={1.65} className="pi-files-icon" />
                )}
                <span className="pi-files-row__name">{node.name}</span>
                <span className="pi-files-row__count pi-mono pi-tabular">
                  {node.fileCount}
                </span>
              </button>
              <SpringCollapse open={isOpen} blur={false}>
                <FileTreeBranch
                  nodes={node.children}
                  depth={depth + 1}
                  expandedDirs={expandedDirs}
                  selectedPath={selectedPath}
                  onToggleDir={onToggleDir}
                  onSelectFile={onSelectFile}
                />
              </SpringCollapse>
            </div>
          );
        }

        const isSelected = selectedPath === node.path;
        return (
          <button
            key={node.path}
            type="button"
            className="pi-files-row pi-files-row--file"
            data-selected={isSelected ? "true" : "false"}
            style={{ paddingLeft: `${24 + depth * 14}px` }}
            title={node.path}
            onClick={() => onSelectFile(node.path)}
          >
            <FileCode2 size={13} strokeWidth={1.65} className="pi-files-icon" />
            <span className="pi-files-row__name">{node.name}</span>
            {node.size !== undefined ? (
              <span className="pi-files-row__size pi-mono pi-tabular">
                {formatFileSize(node.size)}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
