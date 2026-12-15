import * as React from 'react'

import { Collapse } from '@/components/ui/collapse'

type SpringCollapseProps = React.ComponentProps<typeof Collapse>

/** Spring-eased disclosure built on the shared Collapse lifecycle (motion-reduce:transition-none). */
function SpringCollapse(props: SpringCollapseProps): React.JSX.Element {
  return <Collapse {...props} data-motion="spring-collapse" />
}

export { SpringCollapse }
export type { SpringCollapseProps }
