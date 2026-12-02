import {
  englishFieldNames,
  type ContentTranslations,
  type EnglishFields,
  type EnglishProblems,
  type EnglishRules,
} from './types'

export const emptyEnglish: EnglishFields = { title: '', body: '', cta_label: '', change_summary: '' }

export function englishOf(translations: ContentTranslations | null | undefined): EnglishFields {
  const en = translations?.en
  return {
    title: en?.title ?? '',
    body: en?.body ?? '',
    cta_label: en?.cta_label ?? '',
    change_summary: en?.change_summary ?? '',
  }
}

export const hasEnglish = (translations: ContentTranslations | null | undefined) =>
  Boolean(translations?.en?.title)

export function englishEffective(fields: EnglishFields, rules: EnglishRules): EnglishFields {
  return {
    title: rules.title ? fields.title.trim() : '',
    body: rules.body ? fields.body.trim() : '',
    cta_label: rules.cta_label ? fields.cta_label.trim() : '',
    change_summary: rules.change_summary ? fields.change_summary.trim() : '',
  }
}

export const englishFilled = (fields: EnglishFields) =>
  englishFieldNames.some((name) => fields[name].trim() !== '')

export function englishChanged(current: EnglishFields, loaded: EnglishFields, rules: EnglishRules) {
  const next = englishEffective(current, rules)
  return englishFieldNames.some((name) => next[name] !== loaded[name].trim())
}

export function englishProblems(fields: EnglishFields, rules: EnglishRules): EnglishProblems {
  const effective = englishEffective(fields, rules)
  const problems: EnglishProblems = {}
  if (!englishFilled(effective)) return problems
  for (const name of englishFieldNames) {
    const range = rules[name]
    if (!range) continue
    const length = effective[name].length
    if (length === 0) {
      if (range.min > 0) problems[name] = 'required'
    } else if (length < range.min || length > range.max) problems[name] = 'length'
  }
  return problems
}

export function englishArgs(fields: EnglishFields, rules: EnglishRules) {
  const effective = englishEffective(fields, rules)
  return {
    p_title: effective.title || null,
    p_body: effective.body || null,
    p_cta_label: effective.cta_label || null,
    p_change_summary: effective.change_summary || null,
  }
}
