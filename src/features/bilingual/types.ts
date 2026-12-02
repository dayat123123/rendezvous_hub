export type TranslationKind = 'banner' | 'campaign' | 'announcement' | 'legal'

export type EnglishVersion = {
  title?: string
  body?: string
  cta_label?: string
  change_summary?: string
  updated_at: string
  updated_by: { id: string; name: string | null } | null
}

export type ContentTranslations = { en?: EnglishVersion }

export const englishFieldNames = ['title', 'body', 'cta_label', 'change_summary'] as const
export type EnglishField = (typeof englishFieldNames)[number]

export type EnglishFields = Record<EnglishField, string>

export type EnglishRange = { min: number; max: number }

export type EnglishRules = Record<EnglishField, EnglishRange | null>

export type EnglishProblem = 'required' | 'length'
export type EnglishProblems = Partial<Record<EnglishField, EnglishProblem>>
