import {
  textGenerationFailure,
  type TextGenerationFailureFields
} from '../../../shared/text-generation/text-generation-failure-copy'

export function formatKimiGenerationFailure(
  declared: TextGenerationFailureFields | null,
  _stderr: string,
  code: number | null,
  _options: { includeLocalMacDnsHint?: boolean }
): TextGenerationFailureFields {
  return declared ?? textGenerationFailure(code === null ? 'kimiInterrupted' : 'kimiFailed')
}
