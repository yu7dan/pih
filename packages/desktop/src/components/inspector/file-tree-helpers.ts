import type { WorkspaceFileEntry } from "@pi-desktop/shared";

export interface FileTreeNode {
  readonly name: string;
  readonly path: string;
  readonly isDirectory: boolean;
  readonly size?: number;
  readonly extension?: string;
  readonly children: FileTreeNode[];
  readonly fileCount: number;
}

interface MutableFileTreeNode {
  name: string;
  path: string;
  isDirectory: boolean;
  size?: number;
  extension?: string;
  childrenMap: Map<string, MutableFileTreeNode>;
}

function finalizeTreeNodes(map: Map<string, MutableFileTreeNode>): FileTreeNode[] {
  const nodes: FileTreeNode[] = [];
  for (const mutable of map.values()) {
    const children = mutable.isDirectory ? finalizeTreeNodes(mutable.childrenMap) : [];
    const fileCount = mutable.isDirectory
      ? children.reduce((sum, child) => sum + child.fileCount, 0)
      : 1;
    nodes.push({
      name: mutable.name,
      path: mutable.path,
      isDirectory: mutable.isDirectory,
      ...(mutable.size !== undefined ? { size: mutable.size } : {}),
      ...(mutable.extension !== undefined ? { extension: mutable.extension } : {}),
      children,
      fileCount,
    });
  }
  nodes.sort((a, b) => {
    if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
    return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" });
  });
  return nodes;
}

/**
 * Converts a flat list of workspace file entries into a sorted directory-first tree.
 */
export function buildWorkspaceFileTree(
  files: readonly WorkspaceFileEntry[],
): FileTreeNode[] {
  const rootMap = new Map<string, MutableFileTreeNode>();

  for (const entry of files) {
    const normalized = entry.relativePath.replace(/^\/+|\/+$/g, "");
    if (!normalized) continue;
    const segments = normalized.split("/").filter(Boolean);
    if (segments.length === 0) continue;

    let currentMap = rootMap;
    let accumulatedPath = "";

    for (let i = 0; i < segments.length; i += 1) {
      const seg = segments[i]!;
      accumulatedPath = accumulatedPath ? `${accumulatedPath}/${seg}` : seg;
      const isLast = i === segments.length - 1;
      const isDirectory = isLast ? entry.isDirectory : true;

      let existing = currentMap.get(seg);
      if (!existing) {
        existing = {
          name: seg,
          path: accumulatedPath,
          isDirectory,
          ...(isLast && entry.size !== undefined ? { size: entry.size } : {}),
          ...(isLast && entry.extension !== undefined ? { extension: entry.extension } : {}),
          childrenMap: new Map(),
        };
        currentMap.set(seg, existing);
      } else if (isLast && !entry.isDirectory) {
        existing.isDirectory = false;
        if (entry.size !== undefined) existing.size = entry.size;
        if (entry.extension !== undefined) existing.extension = entry.extension;
      }

      currentMap = existing.childrenMap;
    }
  }

  return finalizeTreeNodes(rootMap);
}

/**
 * Scores and filters workspace files using case-insensitive substring and
 * subsequence matching so typing "trck" or "tracker" finds `timeline/tracker.ts`.
 */
export function filterWorkspaceFiles(
  files: readonly WorkspaceFileEntry[],
  query: string,
): WorkspaceFileEntry[] {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return [...files];

  const scored: Array<{ entry: WorkspaceFileEntry; score: number }> = [];

  for (const entry of files) {
    if (entry.isDirectory) continue;
    const pathLower = entry.relativePath.toLowerCase();
    const nameLower = entry.name.toLowerCase();

    if (nameLower === trimmed) {
      scored.push({ entry, score: 100 });
      continue;
    }
    if (nameLower.startsWith(trimmed)) {
      scored.push({ entry, score: 85 });
      continue;
    }
    if (nameLower.includes(trimmed)) {
      scored.push({ entry, score: 70 });
      continue;
    }
    if (pathLower.includes(trimmed)) {
      scored.push({ entry, score: 55 });
      continue;
    }

    let qi = 0;
    for (let pi = 0; pi < pathLower.length && qi < trimmed.length; pi += 1) {
      if (pathLower[pi] === trimmed[qi]) {
        qi += 1;
      }
    }
    if (qi === trimmed.length) {
      scored.push({ entry, score: 30 - Math.min(20, pathLower.length * 0.1) });
    }
  }

  scored.sort(
    (a, b) =>
      b.score - a.score || a.entry.relativePath.localeCompare(b.entry.relativePath),
  );
  return scored.map((item) => item.entry);
}

export function formatFileSize(bytes?: number): string {
  if (bytes === undefined || !Number.isFinite(bytes) || bytes < 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
