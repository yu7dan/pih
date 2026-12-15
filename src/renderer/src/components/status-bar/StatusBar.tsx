import React from 'react'
import { StatusBarSurface, type StatusBarProps } from './StatusBarSurface'
import { CompanionsCorner } from '../companions/CompanionOverlay'

function StatusBarWithCompanions(props: StatusBarProps): React.JSX.Element {
  return (
    <>
      <StatusBarSurface {...props} />
      <CompanionsCorner />
    </>
  )
}

export const StatusBar = React.memo(StatusBarWithCompanions)
