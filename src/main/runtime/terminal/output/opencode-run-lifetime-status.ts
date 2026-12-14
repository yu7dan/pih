/** OpenCode run status is stripped; the class remains as a no-op for the runtime's terminal hooks. */
export class OpenCodeRunLifetimeStatus {
  constructor(_deps: unknown) {}

  onCommandStarted(_ptyId: string): void {}

  onCommandFinished(_ptyId: string, _exitCode: number | null): void {}

  onStopSettled(_ptyId: string, _stopped: boolean): void {}

  forgetPty(_ptyId: string): void {}
}
