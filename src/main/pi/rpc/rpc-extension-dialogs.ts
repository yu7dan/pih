import { z } from 'zod'
import type { AgentSessionPromptResponse } from '../../../shared/agent-session/requests/prompts/agent-session-question-answer'
import type { ProviderTimelineRequestBody } from '../../native-chat/agent-session-timeline/provider-timeline-event'
import { lazyZodSchema } from '../../../shared/schema/lazy-zod-schema'

const piRpcExtensionIdSchema = z.union([z.string(), z.number()])

export const piRpcModalDialogSchema = lazyZodSchema(() =>
  z.discriminatedUnion('method', [
    z.object({
      id: piRpcExtensionIdSchema,
      method: z.literal('confirm'),
      title: z.string(),
      message: z.string().optional()
    }),
    z.object({
      id: piRpcExtensionIdSchema,
      method: z.literal('select'),
      title: z.string(),
      message: z.string().optional(),
      options: z.array(z.string()).min(1).max(64)
    }),
    z.object({
      id: piRpcExtensionIdSchema,
      method: z.enum(['input', 'editor']),
      title: z.string(),
      message: z.string().optional(),
      placeholder: z.string().optional(),
      prefill: z.string().optional()
    })
  ])
)
export type PiRpcModalDialog = z.infer<typeof piRpcModalDialogSchema>

export const piRpcFireAndForgetUiSchema = lazyZodSchema(() =>
  z.discriminatedUnion('method', [
    z.object({
      id: piRpcExtensionIdSchema.optional(),
      method: z.literal('notify'),
      message: z.string(),
      notifyType: z.enum(['info', 'warning', 'error']).optional()
    }),
    z.object({
      id: piRpcExtensionIdSchema.optional(),
      method: z.literal('setStatus'),
      statusKey: z.string(),
      statusText: z.string().nullish()
    }),
    z.object({
      id: piRpcExtensionIdSchema.optional(),
      method: z.literal('setWidget'),
      widgetKey: z.string(),
      widgetLines: z.array(z.string()).nullish(),
      widgetPlacement: z.enum(['aboveEditor', 'belowEditor']).optional()
    }),
    z.object({
      id: piRpcExtensionIdSchema.optional(),
      method: z.literal('setTitle'),
      title: z.string()
    }),
    z.object({
      id: piRpcExtensionIdSchema.optional(),
      method: z.enum(['setEditorText', 'set_editor_text']),
      text: z.string()
    })
  ])
)
export type PiRpcFireAndForgetUi = z.infer<typeof piRpcFireAndForgetUiSchema>

export const piRpcExtensionUiRequestSchema = lazyZodSchema(() =>
  z.union([piRpcModalDialogSchema, piRpcFireAndForgetUiSchema])
)
export const piRpcDialogSchema = piRpcExtensionUiRequestSchema
export type PiRpcDialog = z.infer<typeof piRpcDialogSchema>

const pendingResolution = {
  state: 'pending',
  selectedOptionId: null,
  resolvedBy: null,
  resolvedAt: null
} as const

export type PiRpcDialogPresentation = {
  id: string | number
  body: ProviderTimelineRequestBody
  reply: (response: AgentSessionPromptResponse | null) => Record<string, unknown>
}

export type PiRpcExtensionUiEvent =
  | {
      type: 'notify'
      id?: string | number
      message: string
      notifyType: 'info' | 'warning' | 'error'
    }
  | { type: 'status'; id?: string | number; key: string; text: string | null }
  | {
      type: 'widget'
      id?: string | number
      key: string
      lines: readonly string[] | null
      placement: 'aboveEditor' | 'belowEditor'
    }
  | { type: 'title'; id?: string | number; title: string }
  | { type: 'prefill'; id?: string | number; text: string }

export const PI_RPC_FIRE_AND_FORGET_METHODS: ReadonlySet<string> = new Set([
  'notify',
  'setStatus',
  'setWidget',
  'setTitle',
  'setEditorText',
  'set_editor_text'
])

/** Fire-and-forget extension UI frames become typed UI events, never dialog requests. */
export function piRpcExtensionUiEvent(value: unknown): PiRpcExtensionUiEvent | null {
  const parsed = piRpcFireAndForgetUiSchema.safeParse(value)
  if (!parsed.success) {
    return null
  }
  const frame = parsed.data
  const id = frame.id !== undefined ? { id: frame.id } : {}
  switch (frame.method) {
    case 'notify':
      return {
        type: 'notify',
        ...id,
        message: frame.message,
        notifyType: frame.notifyType ?? 'info'
      }
    case 'setStatus':
      return {
        type: 'status',
        ...id,
        key: frame.statusKey,
        text: frame.statusText ? frame.statusText : null
      }
    case 'setWidget':
      return {
        type: 'widget',
        ...id,
        key: frame.widgetKey,
        lines: frame.widgetLines ?? null,
        placement: frame.widgetPlacement ?? 'aboveEditor'
      }
    case 'setTitle':
      return { type: 'title', ...id, title: frame.title }
    case 'setEditorText':
    case 'set_editor_text':
      return { type: 'prefill', ...id, text: frame.text }
  }
}

/** Modal dialogs only; non-modal extension UI frames are forwarded as typed events. */
export function piRpcDialogPresentation(value: unknown): PiRpcDialogPresentation | null {
  const parsed = piRpcModalDialogSchema.safeParse(value)
  if (!parsed.success) {
    return null
  }
  const dialog: PiRpcModalDialog = parsed.data
  if (dialog.method === 'confirm') {
    return {
      id: dialog.id,
      body: {
        kind: 'approval',
        title: dialog.title,
        detail: dialog.message ?? null,
        options: [
          { id: 'yes', label: 'Yes', intent: 'allow_once' },
          { id: 'no', label: 'No', intent: 'reject_once' }
        ],
        resolution: pendingResolution
      },
      reply: (response) => {
        if (response === null) {
          return { cancelled: true }
        }
        if (response.kind !== 'option' || !['yes', 'no'].includes(response.optionId)) {
          throw new Error('Confirmation must select an offered option')
        }
        return { confirmed: response.optionId === 'yes' }
      }
    }
  }
  const questionId = String(dialog.id)
  const options =
    dialog.method === 'select'
      ? dialog.options.map((label, index) => ({
          id: `option-${index}`,
          label: label || 'Empty value'
        }))
      : []
  return {
    id: dialog.id,
    body: {
      kind: 'question',
      question: [dialog.title, dialog.message].filter((text) => text !== undefined).join('\n\n'),
      options,
      resolution: pendingResolution,
      ...(dialog.method === 'select'
        ? {}
        : {
            freeTextQuestionId: questionId,
            freeTextInput: {
              allowEmpty: true,
              ...(dialog.method === 'editor'
                ? { multiline: true, initialValue: dialog.prefill ?? '' }
                : {}),
              // Pi sends "" for no hint; drop it so the card shows its default.
              ...(dialog.placeholder ? { placeholder: dialog.placeholder } : {})
            }
          })
    },
    reply: (response) => {
      if (response === null) {
        return { cancelled: true }
      }
      if (response.kind !== 'answers' || response.answers.length !== 1) {
        throw new Error('Dialog requires one answer')
      }
      const answer = response.answers[0]
      if (dialog.method === 'select') {
        const selected = options.findIndex((option) => option.id === answer.optionIds[0])
        if (answer.optionIds.length !== 1 || answer.other !== undefined || selected === -1) {
          throw new Error('Selection must choose an offered option')
        }
        return { value: dialog.options[selected] }
      }
      if (
        answer.questionId !== questionId ||
        answer.optionIds.length !== 0 ||
        answer.other === undefined
      ) {
        throw new Error('Dialog requires a text answer')
      }
      return { value: answer.other }
    }
  }
}
