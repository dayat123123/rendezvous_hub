import i18n from '@/i18n'
import { toApiError } from '@/lib/errors'

const englishCodes = [
  'invalid_title',
  'invalid_body',
  'invalid_cta',
  'invalid_change_summary',
  'invalid_translation',
] as const

type EnglishCode = (typeof englishCodes)[number]

const isEnglishCode = (code: string): code is EnglishCode =>
  (englishCodes as readonly string[]).includes(code)

export function englishErrorText(error: unknown, fallback: (error: unknown) => string) {
  const { code } = toApiError(error)
  const reason = isEnglishCode(code) ? i18n.t(`bilingual.errors.${code}`) : fallback(error)
  return i18n.t('bilingual.saveFailed', { reason })
}
