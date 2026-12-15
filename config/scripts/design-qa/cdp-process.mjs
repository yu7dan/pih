// Best-effort process teardown for the hidden Electron CDP driver.
import { execFileSync } from 'node:child_process'

export function killGroup(pid, signal) {
  if (!pid) {
    return
  }
  if (process.platform === 'win32') {
    try {
      execFileSync('taskkill', ['/pid', String(pid), '/t', '/f'], { stdio: 'ignore' })
    } catch {}
    return
  }
  try {
    process.kill(-pid, signal)
  } catch {}
  try {
    process.kill(pid, signal)
  } catch {}
}

export function killListenersOnPort(port) {
  if (!port || process.platform === 'win32') {
    return
  }
  try {
    const pids = execFileSync('lsof', ['-ti', `tcp:${port}`], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 5_000
    })
      .split('\n')
      .map((line) => Number(line.trim()))
      .filter((pid) => Number.isInteger(pid) && pid > 1)
    for (const pid of pids) {
      try {
        process.kill(pid, 'SIGKILL')
      } catch {}
    }
  } catch {
    // lsof missing or no listener; nothing to clean up.
  }
}

export function killProcessesMatching(marker) {
  if (!marker || process.platform === 'win32') {
    return
  }
  try {
    const table = execFileSync('ps', ['-axo', 'pid=,command='], {
      encoding: 'utf8',
      timeout: 5_000
    })
    for (const row of table.split('\n')) {
      const match = row.match(/^\s*(\d+)\s+(.+)$/)
      if (!match) {
        continue
      }
      const pid = Number(match[1])
      if (!Number.isSafeInteger(pid) || pid <= 1 || pid === process.pid) {
        continue
      }
      if (!match[2].includes(marker)) {
        continue
      }
      try {
        process.kill(pid, 'SIGTERM')
      } catch {}
    }
  } catch {
    // Best-effort teardown when ps is unavailable.
  }
}
