import React from 'react'
import { StatusBarSurface, type StatusBarProps } from './StatusBarSurface'

export const StatusBar = React.memo(function StatusBar(props: StatusBarProps): React.JSX.Element {
  return <StatusBarSurface {...props} />
})
