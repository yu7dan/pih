import { ipcMain } from 'electron'
import type { IpcHandleRegistrar } from '../lazy-ipc-handle-group'
import type {
  OrcaProfileOrgMemberMutationResult,
  OrcaProfileOrgMembersListResult
} from '../../../shared/orca-profiles/orca-profiles'

export function registerOrcaProfileOrgMemberHandlers(ipc: IpcHandleRegistrar = ipcMain): void {
  ipc.handle(
    'orcaProfiles:orgMembersList',
    async (): Promise<OrcaProfileOrgMembersListResult> => ({ status: 'unconfigured' })
  )

  ipc.handle(
    'orcaProfiles:orgMemberInvite',
    async (): Promise<OrcaProfileOrgMemberMutationResult> => ({ status: 'unconfigured' })
  )

  ipc.handle(
    'orcaProfiles:orgInviteRevoke',
    async (): Promise<OrcaProfileOrgMemberMutationResult> => ({ status: 'unconfigured' })
  )

  ipc.handle(
    'orcaProfiles:orgMemberChangeRole',
    async (): Promise<OrcaProfileOrgMemberMutationResult> => ({ status: 'unconfigured' })
  )

  ipc.handle(
    'orcaProfiles:orgMemberRemove',
    async (): Promise<OrcaProfileOrgMemberMutationResult> => ({ status: 'unconfigured' })
  )
}
