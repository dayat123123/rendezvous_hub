import { describe, expect, it } from 'vitest'

import {
  emptyEnglish,
  englishArgs,
  englishChanged,
  englishEffective,
  englishFilled,
  englishOf,
  englishProblems,
  hasEnglish,
} from './logic'
import type { EnglishRules } from './types'

const rules: EnglishRules = {
  title: { min: 3, max: 20 },
  body: { min: 3, max: 50 },
  cta_label: null,
  change_summary: { min: 0, max: 10 },
}

const fields = (patch: Partial<typeof emptyEnglish> = {}) => ({ ...emptyEnglish, ...patch })

describe('englishOf', () => {
  it('reads the English version and treats a missing one as empty', () => {
    expect(englishOf(undefined)).toEqual(emptyEnglish)
    expect(englishOf({})).toEqual(emptyEnglish)
    expect(
      englishOf({
        en: {
          title: 'Weekly research',
          body: 'Out now',
          updated_at: '2026-12-01T02:00:00.000Z',
          updated_by: null,
        },
      }),
    ).toEqual(fields({ title: 'Weekly research', body: 'Out now' }))
  })

  it('knows when an English version exists', () => {
    expect(hasEnglish(undefined)).toBe(false)
    expect(hasEnglish({})).toBe(false)
    expect(
      hasEnglish({ en: { title: 'Hi', updated_at: '2026-12-01T02:00:00.000Z', updated_by: null } }),
    ).toBe(true)
  })
})

describe('englishEffective', () => {
  it('trims every field and drops the ones the content kind does not use', () => {
    expect(
      englishEffective(fields({ title: '  Hello ', cta_label: 'Open', change_summary: ' x ' }), rules),
    ).toEqual(fields({ title: 'Hello', change_summary: 'x' }))
  })

  it('treats whitespace-only input as empty', () => {
    expect(englishFilled(fields({ title: '   ' }))).toBe(false)
    expect(englishFilled(fields({ body: 'a' }))).toBe(true)
  })
})

describe('englishChanged', () => {
  const loaded = fields({ title: 'Weekly research', body: 'Out now' })

  it('ignores untouched fields and surrounding spaces', () => {
    expect(englishChanged(loaded, loaded, rules)).toBe(false)
    expect(englishChanged(fields({ title: ' Weekly research ', body: 'Out now\n' }), loaded, rules)).toBe(
      false,
    )
  })

  it('sees edits and clearing as changes', () => {
    expect(englishChanged(fields({ title: 'Weekly notes', body: 'Out now' }), loaded, rules)).toBe(true)
    expect(englishChanged(emptyEnglish, loaded, rules)).toBe(true)
    expect(englishChanged(emptyEnglish, emptyEnglish, rules)).toBe(false)
  })

  it('sends again when a stored field no longer applies', () => {
    const stored = fields({ title: 'Promo', cta_label: 'Open' })
    expect(englishChanged(stored, stored, rules)).toBe(true)
  })
})

describe('englishProblems', () => {
  it('accepts an empty English version', () => {
    expect(englishProblems(emptyEnglish, rules)).toEqual({})
  })

  it('requires every field with a minimum once any field is filled', () => {
    expect(englishProblems(fields({ title: 'Weekly' }), rules)).toEqual({ body: 'required' })
    expect(englishProblems(fields({ change_summary: 'Fixes' }), rules)).toEqual({
      title: 'required',
      body: 'required',
    })
  })

  it('checks the trimmed length against the limits', () => {
    expect(englishProblems(fields({ title: 'Hi ', body: 'x'.repeat(51) }), rules)).toEqual({
      title: 'length',
      body: 'length',
    })
    expect(
      englishProblems(fields({ title: 'Hey', body: 'abc', change_summary: 'x'.repeat(11) }), rules),
    ).toEqual({
      change_summary: 'length',
    })
    expect(
      englishProblems(fields({ title: 'Hey', body: 'abc', change_summary: 'x'.repeat(10) }), rules),
    ).toEqual({})
  })

  it('ignores fields the content kind does not use', () => {
    expect(englishProblems(fields({ cta_label: 'x'.repeat(99) }), rules)).toEqual({})
  })
})

describe('englishArgs', () => {
  it('sends trimmed values and null for empty or unused fields', () => {
    expect(
      englishArgs(fields({ title: ' Weekly ', body: '', cta_label: 'Open', change_summary: 'Fix' }), rules),
    ).toEqual({
      p_title: 'Weekly',
      p_body: null,
      p_cta_label: null,
      p_change_summary: 'Fix',
    })
  })

  it('sends only nulls to remove the English version', () => {
    expect(englishArgs(emptyEnglish, rules)).toEqual({
      p_title: null,
      p_body: null,
      p_cta_label: null,
      p_change_summary: null,
    })
  })
})
