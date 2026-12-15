import { useState } from 'react'
import { Files, GitBranch, Search, Settings } from 'lucide-react'
import { defineFixture } from '../../../component-fixtures/component-fixture'
import { ActivityBarSideRail } from './activity-bar-side-indicator'
import { ActivityBarButton, type ActivityBarItem } from './activity-bar-buttons'

const ITEMS: ActivityBarItem[] = [
  { id: 'explorer', icon: Files, title: 'Explorer', shortcut: '', statusIndicator: 'failure' },
  { id: 'search', icon: Search, title: 'Search', shortcut: '' },
  { id: 'source-control', icon: GitBranch, title: 'Source Control', shortcut: '' },
  { id: 'settings', icon: Settings, title: 'Settings', shortcut: '', count: 3 }
]

function Rail({ initial = 'explorer' }: { initial?: string }): React.JSX.Element {
  const [active, setActive] = useState(initial)
  return (
    <div className="flex h-64 bg-app-canvas">
      <ActivityBarSideRail activeId={active} itemCount={ITEMS.length}>
        {ITEMS.map((item) => (
          <ActivityBarButton
            key={item.id}
            item={item}
            layout="side"
            active={active === item.id}
            statusIndicator={item.statusIndicator}
            onClick={() => setActive(item.id)}
          />
        ))}
      </ActivityBarSideRail>
    </div>
  )
}

export const activeExplorer = defineFixture({ width: 120, render: () => <Rail /> })
export const activeSourceControl = defineFixture({
  width: 120,
  render: () => <Rail initial="source-control" />
})
