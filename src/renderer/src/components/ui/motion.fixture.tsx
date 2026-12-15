import * as React from 'react'
import { Archive, Trash2 } from 'lucide-react'

import { defineFixture } from '../../component-fixtures/component-fixture'
import { Button } from './button'
import { Tabs, TabsList, TabsTrigger } from './tabs'
import { ToggleGroup, ToggleGroupItem } from './toggle-group'
import {
  Pressable,
  RollingCount,
  SelectionBar,
  SelectionBarAction,
  Skeleton,
  SlidingIndicator,
  SpringCollapse
} from './motion'

function CustomIndicatorRail(): React.JSX.Element {
  const trackRef = React.useRef<HTMLDivElement>(null)
  return (
    <div
      ref={trackRef}
      className="relative inline-flex w-fit items-center gap-1 rounded-full bg-muted p-1"
    >
      <SlidingIndicator containerRef={trackRef} variant="rail" />
      <span
        className="relative z-10 rounded-full px-3 py-1 text-xs font-medium text-foreground"
        data-sliding-active="true"
      >
        Custom
      </span>
      <span className="relative z-10 rounded-full px-3 py-1 text-xs font-medium text-muted-foreground">
        Track
      </span>
    </div>
  )
}

export const slidingIndicator = defineFixture({
  width: 420,
  render: () => (
    <div className="flex flex-col gap-5">
      <Tabs defaultValue="general">
        <TabsList className="w-full">
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="appearance">Appearance</TabsTrigger>
          <TabsTrigger value="shortcuts">Shortcuts</TabsTrigger>
        </TabsList>
      </Tabs>
      <Tabs defaultValue="compact">
        <TabsList size="segmented">
          <TabsTrigger value="compact">Compact</TabsTrigger>
          <TabsTrigger value="comfortable">Comfortable</TabsTrigger>
        </TabsList>
      </Tabs>
      <ToggleGroup type="single" defaultValue="all" variant="segmented-pill">
        <ToggleGroupItem value="all">All</ToggleGroupItem>
        <ToggleGroupItem value="unread">Unread</ToggleGroupItem>
        <ToggleGroupItem value="read">Read</ToggleGroupItem>
      </ToggleGroup>
      <CustomIndicatorRail />
    </div>
  )
})

export const pressable = defineFixture({
  width: 420,
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      <Button>Create workspace</Button>
      <Button variant="outline">Cancel</Button>
      <Button variant="destructive">Delete</Button>
      <Pressable asChild>
        <Button variant="outline">Pressable</Button>
      </Pressable>
    </div>
  )
})

export const rollingCount = defineFixture({
  width: 360,
  render: () => (
    <div className="flex items-center gap-8 text-sm text-foreground">
      <span className="text-muted-foreground">
        Selected{' '}
        <span className="font-medium text-foreground">
          <RollingCount value={42} />
        </span>
      </span>
      <span className="text-muted-foreground">
        Queued{' '}
        <span className="font-medium text-foreground">
          <RollingCount value={128} />
        </span>
      </span>
      <span className="text-muted-foreground">
        Total{' '}
        <span className="font-medium text-foreground">
          <RollingCount value={1024} />
        </span>
      </span>
    </div>
  )
})

export const skeleton = defineFixture({
  width: 360,
  render: () => (
    <div className="flex flex-col gap-3">
      <Skeleton className="h-4 w-1/2" />
      <Skeleton className="h-3 w-full" />
      <Skeleton className="h-3 w-4/5" />
      <div className="flex items-center gap-3">
        <Skeleton className="size-10" />
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="h-3 w-2/3" />
          <Skeleton className="h-3 w-1/3" />
        </div>
      </div>
    </div>
  )
})

export const selectionBar = defineFixture({
  width: 420,
  render: () => (
    <div className="flex flex-col items-start gap-4">
      <SelectionBar count={3} onClear={() => undefined}>
        <SelectionBarAction tone="destructive">
          <Trash2 className="size-3" />
          Delete
        </SelectionBarAction>
      </SelectionBar>
      <SelectionBar count={128} label="items selected" onClear={() => undefined}>
        <SelectionBarAction>
          <Archive className="size-3" />
          Archive
        </SelectionBarAction>
      </SelectionBar>
    </div>
  )
})

export const springCollapse = defineFixture({
  width: 320,
  render: () => (
    <div className="flex flex-col gap-3">
      <div className="rounded-lg border border-border">
        <SpringCollapse open>
          <div className="p-3 text-xs text-muted-foreground">Expanded spring content</div>
        </SpringCollapse>
      </div>
      <div className="rounded-lg border border-border">
        <SpringCollapse open={false}>
          <div className="p-3 text-xs text-muted-foreground">Collapsed content</div>
        </SpringCollapse>
      </div>
    </div>
  )
})
