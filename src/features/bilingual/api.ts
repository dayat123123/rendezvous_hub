import { rpc } from '@/lib/supabase'

import { englishArgs } from './logic'
import type { EnglishFields, EnglishRules, TranslationKind } from './types'

export function saveTranslation<T>(
  kind: TranslationKind,
  id: string,
  fields: EnglishFields,
  rules: EnglishRules,
) {
  return rpc<T>('save_content_translation', { p_kind: kind, p_ref_id: id, ...englishArgs(fields, rules) })
}
