import * as React from 'react'

import { Collapse } from '@/components/ui/collapse'
import { cn } from '@/lib/class-names'

type SpringCollapseProps = React.ComponentProps<typeof Collapse>

/** Spring-eased disclosure built on the shared Collapse lifecycle. */
function SpringCollapse({ className, ...props }: SpringCollapseProps): React.JSX.Element {
  return (
    <Collapse
      {...props}
      data-motion="spring-collapse"
      className={cn('motion-reduce:transition-none', className)}
    />
  )
}

export { SpringCollapse }
export type { SpringCollapseProps }
