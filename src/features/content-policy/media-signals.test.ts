import { describe, expect, it } from 'vitest'

import {
  heldEntries,
  mediaSignalsView,
  parseWhole,
  queueAge,
  queueStale,
  sameSignals,
  signalsForm,
  signalsPayload,
  signalsProblems,
  type MediaSignalsConfig,
} from './media-signals'

const config: MediaSignalsConfig = {
  enabled: true,
  ocr: true,
  qr: false,
  duplicates: true,
  blocklist: true,
  duplicate_accounts: 3,
  duplicate_hours: 24,
}

describe('mediaSignalsView', () => {
  it('fills defaults and zero counts for missing parts', () => {
    expect(mediaSignalsView({ config: { qr: false }, held_7d: { text: '4' } })).toEqual({
      config: { ...config, qr: false },
      version: null,
      updated_at: null,
      updated_by: null,
      queue: { pending: 0, oldest_pending_at: null, failed_24h: 0, done_24h: 0 },
      held_7d: { text: 4 },
      blocklist: 0,
    })
    expect(mediaSignalsView(null).config.enabled).toBe(true)
  })
})

describe('signals form', () => {
  it('accepts whole numbers inside the range only', () => {
    expect(parseWhole(' 5 ', { min: 2, max: 50 })).toBe(5)
    expect(parseWhole('1', { min: 2, max: 50 })).toBeNull()
    expect(parseWhole('51', { min: 2, max: 50 })).toBeNull()
    expect(parseWhole('2.5', { min: 2, max: 50 })).toBeNull()
    expect(parseWhole('', { min: 2, max: 50 })).toBeNull()
  })

  it('reports each field out of range and builds the payload when valid', () => {
    const form = signalsForm(config)
    expect(signalsProblems(form)).toEqual({})
    expect(signalsPayload(form)).toEqual(config)
    expect(signalsProblems({ ...form, duplicate_accounts: '1', duplicate_hours: '169' })).toEqual({
      duplicate_accounts: true,
      duplicate_hours: true,
    })
    expect(signalsPayload({ ...form, duplicate_hours: '0' })).toBeNull()
    expect(signalsPayload({ ...form, ocr: false, duplicate_hours: '168' })).toEqual({
      ...config,
      ocr: false,
      duplicate_hours: 168,
    })
  })

  it('compares every switch and number', () => {
    expect(sameSignals(config, { ...config })).toBe(true)
    expect(sameSignals(config, { ...config, blocklist: false })).toBe(false)
    expect(sameSignals(config, { ...config, duplicate_accounts: 4 })).toBe(false)
  })
})

describe('queue status', () => {
  const now = new Date('2026-11-29T03:00:00.000Z')

  it('measures the oldest pending age in minutes and flags it after ten minutes', () => {
    expect(queueAge(null, now)).toBeNull()
    expect(queueAge('not a date', now)).toBeNull()
    expect(queueAge('2026-11-29T02:55:00.000Z', now)).toBe(5)
    expect(queueStale(queueAge('2026-11-29T02:50:00.000Z', now))).toBe(false)
    expect(queueStale(queueAge('2026-11-29T02:49:00.000Z', now))).toBe(true)
    expect(queueStale(null)).toBe(false)
  })

  it('lists every known reason in order, then unknown ones', () => {
    expect(heldEntries({ duplicate: 2, legacy: 1, text: 3 })).toEqual([
      ['text', 3],
      ['qr', 0],
      ['duplicate', 2],
      ['blocklisted', 0],
      ['legacy', 1],
    ])
  })
})
