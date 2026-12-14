import { expect, it } from 'vitest'
import { piRpcDialogPresentation } from '../../../../pi/rpc/rpc-extension-dialogs'
import { workerApprovalActions, workerApprovalOption } from './worker-approval'

it('maps a Pi confirm dialog onto the approval options orchestration approve/deny picks', () => {
  const presented = piRpcDialogPresentation({
    type: 'extension_ui_request',
    id: 'dialog-1',
    method: 'confirm',
    title: 'Run this command?',
    message: 'rm -rf build'
  })
  expect(presented?.body.kind).toBe('approval')
  if (!presented || presented.body.kind !== 'approval') {
    throw new Error('expected an approval dialog')
  }

  // Approve and deny each select exactly one offered option, never a standing rule or a guess.
  expect(workerApprovalActions(presented.body.options)).toEqual(['allow', 'deny'])
  const allow = workerApprovalOption(presented.body.options, 'allow')
  const deny = workerApprovalOption(presented.body.options, 'deny')
  expect(allow).toMatchObject({ id: 'yes', intent: 'allow_once' })
  expect(deny).toMatchObject({ id: 'no', intent: 'reject_once' })

  // The selected option round-trips into Pi's confirm reply.
  expect(presented.reply({ kind: 'option', optionId: allow!.id })).toEqual({ confirmed: true })
  expect(presented.reply({ kind: 'option', optionId: deny!.id })).toEqual({ confirmed: false })
  expect(presented.reply(null)).toEqual({ cancelled: true })
})

it('keeps Pi select and input dialogs as questions rather than orchestration approvals', () => {
  const select = piRpcDialogPresentation({
    type: 'extension_ui_request',
    id: 'dialog-2',
    method: 'select',
    title: 'Pick a target',
    options: ['staging', 'production']
  })
  const input = piRpcDialogPresentation({
    type: 'extension_ui_request',
    id: 'dialog-3',
    method: 'input',
    title: 'Branch name'
  })
  expect(select?.body.kind).toBe('question')
  expect(input?.body.kind).toBe('question')
})
