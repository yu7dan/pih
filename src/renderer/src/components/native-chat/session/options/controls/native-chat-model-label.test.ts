import { expect, it } from 'vitest'
import { splitNativeChatModelLabel } from './native-chat-model-label'

it('splits Provider · Model into a styled pair and leaves plain or malformed labels whole', () => {
  expect(splitNativeChatModelLabel('OpenAI · GPT-5.5')).toEqual({
    provider: 'OpenAI',
    model: 'GPT-5.5'
  })
  expect(splitNativeChatModelLabel('Google · Gemini 2.5 Pro')).toEqual({
    provider: 'Google',
    model: 'Gemini 2.5 Pro'
  })
  expect(splitNativeChatModelLabel('GPT-5.5')).toEqual({ model: 'GPT-5.5' })
  expect(splitNativeChatModelLabel(' · GPT-5.5')).toEqual({ model: '· GPT-5.5' })
  expect(splitNativeChatModelLabel('OpenAI · ')).toEqual({ model: 'OpenAI ·' })
})
