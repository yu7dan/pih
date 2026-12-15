export type SidebarTopSectionId = 'projects' | 'assistants'

/** Pi-first sidebar: Projects/Workspaces lead; Assistants are an expandable secondary section. */
export function resolveSidebarSectionOrder({
  assistantsAboveProjects = false
}: {
  assistantsAboveProjects?: boolean
} = {}): readonly SidebarTopSectionId[] {
  return assistantsAboveProjects ? ['assistants', 'projects'] : ['projects', 'assistants']
}
