import type { Translated } from '../id'
import type { bilingual as source } from './id'

export const bilingual: Translated<typeof source> = {
  section: 'English version (optional)',
  hint: 'The English-language app shows this version; when it is empty, the Indonesian version is shown.',
  heading: 'English version',
  fields: {
    title: 'English title',
    body: 'English body',
    cta_label: 'English button label',
    change_summary: 'English change summary',
  },
  problems: {
    required: 'Required when the English version is used.',
    range: 'Must be {{min}}–{{max}} characters.',
    max: 'At most {{max}} characters.',
  },
  badge: 'EN',
  badgeLabel: 'Has an English version',
  language: 'Language',
  languages: { id: 'Indonesian', en: 'English' },
  updated: 'Changed by {{name}}, {{time}}',
  saveFailed: 'The English version was not saved. {{reason}} Save again to retry.',
  errors: {
    invalid_title: 'The English title is outside the length limit.',
    invalid_body: 'The English body is empty or outside the length limit.',
    invalid_cta: 'The English button label is required when a button label is set, at most 24 characters.',
    invalid_change_summary: 'The English change summary is at most 2,000 characters.',
    invalid_translation: 'This part cannot be translated for this kind of content.',
  },
}
