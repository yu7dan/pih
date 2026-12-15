import { describe, expect, it } from 'vitest'
import { resolveSidebarSectionOrder } from './sidebar-hierarchy-order'

describe('Pi-first sidebar hierarchy', () => {
  it('leads with Projects/Workspaces and keeps Assistants secondary by default', () => {
    expect(resolveSidebarSectionOrder()).toEqual(['projects', 'assistants'])
    expect(resolveSidebarSectionOrder({ assistantsAboveProjects: true })).toEqual([
      'assistants',
      'projects'
    ])
  })
})
