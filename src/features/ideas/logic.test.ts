import { describe, expect, it } from 'vitest'

import i18n from '@/i18n'

import {
  configFromDraft,
  dataHealth,
  draftFromConfig,
  draftProblems,
  formatChange,
  ideaChange,
  ideaReasonKey,
  ideaStatusKey,
  ideasDefaults,
  normalizeItem,
  normalizeOverview,
  parseExcluded,
  sameConfig,
  stockFilter,
  toggleHorizon,
} from './logic'
import { ideaStatuses, ideaVoidReasons, type IdeasDraft } from './types'

const draft = (overrides: Partial<IdeasDraft> = {}): IdeasDraft => ({
  ...draftFromConfig(ideasDefaults),
  ...overrides,
})

describe('idea status labels', () => {
  it('has an Indonesian label for every status and void reason', () => {
    expect(i18n.t(ideaStatusKey('pending'))).toBe('Menunggu harga acuan')
    expect(i18n.t(ideaStatusKey('target_hit'))).toBe('Target tercapai')
    expect(i18n.t(ideaStatusKey('stop_hit'))).toBe('Menyentuh harga batas')
    expect(i18n.t(ideaStatusKey('void'))).toBe('Tidak dinilai')
    const reason = ideaReasonKey('price_gap')
    expect(reason && i18n.t(reason)).toBe('Aksi korporasi atau lonjakan harga')
    expect(ideaReasonKey(null)).toBeNull()
    for (const status of ideaStatuses) expect(i18n.exists(ideaStatusKey(status))).toBe(true)
    for (const item of ideaVoidReasons) expect(i18n.exists(ideaReasonKey(item) ?? '')).toBe(true)
  })

  it('reads unknown statuses and reasons safely', () => {
    const item = normalizeItem({ status: 'weird' as never, void_reason: 'odd' as never, target_price: null })
    expect(item.status).toBe('pending')
    expect(item.void_reason).toBeNull()
    expect(item.direction).toBe('bullish')
    expect(item.post_status).toBe('visible')
  })
})

describe('idea change', () => {
  it('uses the final change or the live change of an open idea', () => {
    expect(ideaChange({ status: 'target_hit', change_pct: 12.5, entry_price: 1000, last_close: 1100 })).toBe(
      12.5,
    )
    expect(ideaChange({ status: 'open', change_pct: null, entry_price: 1000, last_close: 1055 })).toBe(5.5)
    expect(
      ideaChange({ status: 'pending', change_pct: null, entry_price: null, last_close: null }),
    ).toBeNull()
    expect(formatChange(5.5)).toBe('+5,5%')
    expect(formatChange(-3.25)).toBe('−3,25%')
    expect(formatChange(null)).toBe('–')
  })
})

describe('price data health', () => {
  const data = normalizeOverview(null).data
  const now = new Date('2026-11-30T03:00:00Z')

  it('flags missing and stale price data', () => {
    expect(dataHealth(data, now)).toBe('none')
    expect(dataHealth({ ...data, latest_day: '2026-11-27' }, now)).toBe('ok')
    expect(dataHealth({ ...data, latest_day: '2026-11-26' }, now)).toBe('stale')
  })
})

describe('excluded stock codes', () => {
  it('splits on spaces, commas, and new lines, uppercases, and drops duplicates', () => {
    expect(parseExcluded(' bbca, $GOTO\nbbca;tlkm  ')).toEqual(['BBCA', 'GOTO', 'TLKM'])
    expect(parseExcluded('')).toEqual([])
    expect(stockFilter(' $bbri ')).toBe('BBRI')
    expect(stockFilter('  ')).toBeNull()
  })
})

describe('settings draft', () => {
  it('round-trips the server config', () => {
    const config = { ...ideasDefaults, enabled: true, excluded: ['GOTO', 'BBCA'] }
    const next = configFromDraft(draftFromConfig(config))
    expect(next).toEqual({ ...config, excluded: ['BBCA', 'GOTO'] })
    expect(sameConfig(next, config)).toBe(true)
    expect(sameConfig({ ...next, max_open: 21 }, config)).toBe(false)
  })

  it('mirrors the server ranges', () => {
    expect(draftProblems(draft())).toEqual({})
    expect(
      draftProblems(
        draft({
          maxOpen: '0',
          maxFollows: '501',
          entryCutoff: '13:59',
          horizons: [],
          gapThreshold: '91',
          gapReviewDays: '1.5',
          excluded: 'BBCA 1ABC',
        }),
      ),
    ).toEqual({
      maxOpen: { code: 'range' },
      maxFollows: { code: 'range' },
      entryCutoff: { code: 'format' },
      horizons: { code: 'required' },
      gapThreshold: { code: 'range' },
      gapReviewDays: { code: 'range' },
      excluded: { code: 'invalidCodes', codes: '1ABC' },
    })
    expect(draftProblems(draft({ maxOpen: '100', maxFollows: '1', entryCutoff: '16:59' }))).toEqual({})
    expect(draftProblems(draft({ gapThreshold: '30,5', gapReviewDays: '30' }))).toEqual({})
    expect(draftProblems(draft({ entryCutoff: '17:00' })).entryCutoff).toEqual({ code: 'format' })
    expect(
      draftProblems(draft({ excluded: Array.from({ length: 501 }, (_, i) => `AB${i}`).join(' ') })).excluded,
    ).toEqual({ code: 'tooMany' })
  })

  it('keeps horizons sorted and unique', () => {
    expect(toggleHorizon([5, 60], 20, true)).toEqual([5, 20, 60])
    expect(toggleHorizon([5, 20, 60], 20, false)).toEqual([5, 60])
    expect(configFromDraft(draft({ gapThreshold: '45,5', horizons: [60, 5, 5] }))).toMatchObject({
      gap_threshold: 45.5,
      horizons: [5, 60],
    })
  })
})
