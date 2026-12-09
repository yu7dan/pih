import type { ProjectSummary, SessionSummary } from "@pi-desktop/shared";

export interface GroupedProject {
  readonly project: ProjectSummary;
  readonly sessions: SessionSummary[];
  readonly totalSessionCount: number;
}

export interface SidebarFilterInput {
  readonly projects: readonly ProjectSummary[];
  readonly sessions: readonly SessionSummary[];
  readonly query: string;
  readonly showArchived: boolean;
  readonly separatePinnedGroup?: boolean;
}

export interface SidebarFilterResult {
  readonly pinnedSessions: SessionSummary[];
  readonly groups: GroupedProject[];
  readonly visibleSessionPaths: string[];
  readonly totalVisibleSessions: number;
  readonly archivedCount: number;
}

export interface BatchSelectionState {
  readonly count: number;
  readonly allSelected: boolean;
  readonly someSelected: boolean;
}

function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

/**
 * Resolves the cleanest human-readable title for a session row, prioritizing
 * daemon-sanitized `cleanTitle` so raw harness/system prompts never leak into UI.
 */
export function getSessionDisplayTitle(session: SessionSummary): string {
  if (session.cleanTitle && normalizeWhitespace(session.cleanTitle)) {
    return normalizeWhitespace(session.cleanTitle);
  }
  if (session.name && normalizeWhitespace(session.name)) {
    return normalizeWhitespace(session.name);
  }
  if (session.firstUserMessage && normalizeWhitespace(session.firstUserMessage)) {
    return normalizeWhitespace(session.firstUserMessage);
  }
  return `Session ${session.sessionId.slice(0, 8)}`;
}

function parseTimestamp(iso: string | undefined): number {
  if (!iso) return 0;
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Sorts sessions with pinned items first, then most recently modified first.
 */
export function sortSessionsForSidebar(
  sessions: readonly SessionSummary[],
): SessionSummary[] {
  return [...sessions].sort((a, b) => {
    const pinDelta = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
    if (pinDelta !== 0) return pinDelta;
    return parseTimestamp(b.modifiedAt) - parseTimestamp(a.modifiedAt);
  });
}

/**
 * Case-insensitive substring/token matcher for sidebar filtering.
 * Supports multi-word queries where every whitespace-separated token must match.
 */
export function matchesSidebarQuery(haystack: string, query: string): boolean {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return true;
  const normalizedHaystack = haystack.toLowerCase();
  const tokens = normalizedQuery.split(/\s+/);
  return tokens.every((token) => normalizedHaystack.includes(token));
}

function sessionMatchesQuery(session: SessionSummary, query: string): boolean {
  const haystack = [
    getSessionDisplayTitle(session),
    session.name ?? "",
    session.sessionId,
    session.cwd,
  ].join(" ");
  return matchesSidebarQuery(haystack, query);
}

function projectMatchesQuery(project: ProjectSummary, query: string): boolean {
  const haystack = [project.name, project.cwd, project.gitBranch ?? ""].join(" ");
  return matchesSidebarQuery(haystack, query);
}

/**
 * Filters, groups, and sorts projects and sessions for the sidebar:
 * - Excludes hidden projects
 * - Excludes archived sessions unless `showArchived` is true
 * - Sorts pinned projects first, then by `lastActivityAt` descending
 * - Optionally surfaces pinned sessions in a dedicated top `Pinned` group
 *   without duplicating session keys across groups
 */
export function filterAndGroupProjects({
  projects,
  sessions,
  query,
  showArchived,
  separatePinnedGroup = true,
}: SidebarFilterInput): SidebarFilterResult {
  const trimmedQuery = query.trim();
  const sessionsByCwd = new Map<string, SessionSummary[]>();

  for (const session of sessions) {
    const list = sessionsByCwd.get(session.cwd) ?? [];
    list.push(session);
    sessionsByCwd.set(session.cwd, list);
  }

  const visibleProjects = projects
    .filter((project) => !project.hidden)
    .sort((a, b) => {
      const pinDelta = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
      if (pinDelta !== 0) return pinDelta;
      return parseTimestamp(b.lastActivityAt) - parseTimestamp(a.lastActivityAt);
    });

  const pinnedSessions: SessionSummary[] = [];
  const groups: GroupedProject[] = [];
  const visibleSessionPaths: string[] = [];
  const seenPaths = new Set<string>();
  let archivedCount = 0;

  for (const project of visibleProjects) {
    const rawProjectSessions =
      project.sessions && project.sessions.length > 0
        ? project.sessions
        : (sessionsByCwd.get(project.cwd) ?? []);

    for (const s of rawProjectSessions) {
      if (s.archived) archivedCount += 1;
    }

    const nonFilteredSessions = showArchived
      ? rawProjectSessions
      : rawProjectSessions.filter((s) => !s.archived);

    const sortedSessions = sortSessionsForSidebar(nonFilteredSessions);
    const projectMatches = trimmedQuery ? projectMatchesQuery(project, trimmedQuery) : true;

    const matchingSessions =
      !trimmedQuery || projectMatches
        ? sortedSessions
        : sortedSessions.filter((s) => sessionMatchesQuery(s, trimmedQuery));

    if (trimmedQuery && !projectMatches && matchingSessions.length === 0) {
      continue;
    }

    const groupSessions: SessionSummary[] = [];
    for (const session of matchingSessions) {
      if (separatePinnedGroup && session.pinned) {
        if (!seenPaths.has(session.sessionPath)) {
          pinnedSessions.push(session);
          seenPaths.add(session.sessionPath);
        }
      } else {
        groupSessions.push(session);
      }
    }

    groups.push({
      project,
      sessions: groupSessions,
      totalSessionCount: matchingSessions.length,
    });
  }

  pinnedSessions.sort((a, b) => parseTimestamp(b.modifiedAt) - parseTimestamp(a.modifiedAt));

  for (const session of pinnedSessions) {
    visibleSessionPaths.push(session.sessionPath);
  }
  for (const group of groups) {
    for (const session of group.sessions) {
      visibleSessionPaths.push(session.sessionPath);
    }
  }

  return {
    pinnedSessions,
    groups,
    visibleSessionPaths,
    totalVisibleSessions: visibleSessionPaths.length,
    archivedCount,
  };
}

export function toggleSelection(
  selected: ReadonlySet<string>,
  sessionPath: string,
): Set<string> {
  const next = new Set(selected);
  if (next.has(sessionPath)) {
    next.delete(sessionPath);
  } else {
    next.add(sessionPath);
  }
  return next;
}

export function selectAllVisible(visiblePaths: readonly string[]): Set<string> {
  return new Set(visiblePaths);
}

export function pruneSelection(
  selected: ReadonlySet<string>,
  visiblePaths: ReadonlySet<string>,
): Set<string> {
  const next = new Set<string>();
  for (const path of selected) {
    if (visiblePaths.has(path)) {
      next.add(path);
    }
  }
  return next;
}

export function getBatchSelectionState(
  selected: ReadonlySet<string>,
  visiblePaths: readonly string[],
): BatchSelectionState {
  const count = selected.size;
  const allSelected =
    visiblePaths.length > 0 && visiblePaths.every((path) => selected.has(path));
  return {
    count,
    allSelected,
    someSelected: count > 0,
  };
}

/**
 * Clamps a floating context menu coordinate pair inside the viewport so menus
 * opened near the bottom or right edge remain fully visible.
 */
export function clampMenuPosition(
  x: number,
  y: number,
  viewportWidth: number,
  viewportHeight: number,
  menuWidth = 212,
  menuHeight = 290,
  padding = 8,
): { x: number; y: number } {
  const maxX = Math.max(padding, viewportWidth - menuWidth - padding);
  const maxY = Math.max(padding, viewportHeight - menuHeight - padding);
  return {
    x: Math.min(Math.max(padding, x), maxX),
    y: Math.min(Math.max(padding, y), maxY),
  };
}
