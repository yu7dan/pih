import { translate } from '@/i18n/i18n'
import type { Translate } from '@/i18n/use-translate'

/** Pi model descriptions come from the installed catalog/listing; locale packs localize known copy only. */
export function nativeChatModelDescription(
  _value: string,
  description: string | undefined,
  _t: Translate = translate
): string | undefined {
  return description
}
