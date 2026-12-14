import { writeFileSync } from 'node:fs'
import { PIH_DAEMON_PROCESS_NAME } from '../../shared/pih-identity'

export { PIH_DAEMON_PROCESS_NAME }

export function setDaemonProcessName(): void {
  if (process.platform !== 'linux') {
    return
  }
  try {
    // process.title overwrites argv, which daemon adoption and recovery use as identity evidence.
    writeFileSync('/proc/self/comm', PIH_DAEMON_PROCESS_NAME)
  } catch {
    // Naming must not prevent terminals starting when procfs is unavailable or read-only.
  }
}
