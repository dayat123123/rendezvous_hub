import { describe, expect, it } from 'vitest'

import {
  ago,
  configFromDraft,
  draftFromConfig,
  draftProblems,
  normalizeOverview,
  priceAlertsDefaults,
  sameConfig,
  toggleExpiry,
} from './logic'

describe('normalizeOverview', () => {
  it('fills missing fields with safe defaults', () => {
    const overview = normalizeOverview(null)
    expect(overview.config).toEqual(priceAlertsDefaults)
    expect(overview.can_configure).toBe(false)
    expect(overview.data).toEqual({
      last_batch_at: null,
      last_as_of: null,
      market_open: false,
      market: { state: 'closed', closes_at: null, next_open_at: null },
      stale: false,
      stocks_today: 0,
      today: { batches: 0, rows: 0, accepted: 0, invalid: 0, ignored: 0, triggered: 0, voided: 0 },
    })
    expect(overview.kinds).toEqual({ price_above: 0, price_below: 0, day_change: 0, ref_change: 0 })
    expect(overview.top_stocks).toEqual([])
  })

  it('keeps server values and sorts expiry options', () => {
    const overview = normalizeOverview({
      config: { ...priceAlertsDefaults, enabled: true, expiry_days: [90, 7, 7] },
      can_configure: true,
      data: {
        last_batch_at: '2026-12-01T03:00:00Z',
        last_as_of: '2026-12-01T02:59:55Z',
        market_open: false,
        market: { state: 'break', closes_at: null, next_open_at: '2026-12-04T07:00:00Z' },
        stale: true,
        stocks_today: 812,
        today: { batches: 4 } as never,
      },
      kinds: { price_above: 3 } as never,
      top_stocks: [{ code: 'BBCA', alerts: 5, users: 4 }],
    })
    expect(overview.config.expiry_days).toEqual([7, 90])
    expect(overview.data.stale).toBe(true)
    expect(overview.data.market).toEqual({
      state: 'break',
      closes_at: null,
      next_open_at: '2026-12-04T07:00:00Z',
    })
    expect(overview.data.today.batches).toBe(4)
    expect(overview.data.today.rows).toBe(0)
    expect(overview.kinds.price_above).toBe(3)
    expect(overview.top_stocks).toEqual([{ code: 'BBCA', alerts: 5, users: 4 }])
  })

  it('falls back to market_open when an older server sends no market state', () => {
    const overview = normalizeOverview({ data: { market_open: true } as never })
    expect(overview.data.market.state).toBe('open')
  })
})

describe('draftProblems', () => {
  it('accepts the defaults', () => {
    expect(draftProblems(draftFromConfig(priceAlertsDefaults))).toEqual({})
  })

  it('checks ranges, the active limit, expiry options, and stock codes', () => {
    const draft = {
      ...draftFromConfig(priceAlertsDefaults),
      maxActive: '10',
      maxPerStock: '12',
      maxStocks: '51',
      expiryDays: [],
      staleMinutes: '16',
      retentionDays: '29',
      excluded: 'BBCA 9XX',
    }
    expect(draftProblems(draft)).toEqual({
      maxPerStock: { code: 'aboveActive' },
      maxStocks: { code: 'range' },
      expiryDays: { code: 'required' },
      staleMinutes: { code: 'range' },
      retentionDays: { code: 'range' },
      excluded: { code: 'invalidCodes', codes: '9XX' },
    })
    expect(draftProblems({ ...draft, maxActive: '101' }).maxActive).toEqual({ code: 'range' })
  })

  it('limits excluded codes to 500', () => {
    const codes = Array.from({ length: 501 }, (_, index) => `A${index}`).join(' ')
    expect(draftProblems({ ...draftFromConfig(priceAlertsDefaults), excluded: codes }).excluded).toEqual({
      code: 'tooMany',
    })
  })
})

describe('configFromDraft', () => {
  it('normalizes numbers, expiry options, and excluded codes', () => {
    const config = configFromDraft({
      ...draftFromConfig(priceAlertsDefaults),
      maxActive: ' 30 ',
      expiryDays: [180, 7],
      excluded: '$goto, bbca\nGOTO',
    })
    expect(config).toEqual({
      ...priceAlertsDefaults,
      max_active: 30,
      expiry_days: [7, 180],
      excluded: ['BBCA', 'GOTO'],
    })
    expect(sameConfig(config, { ...config, excluded: ['GOTO', 'BBCA'], expiry_days: [180, 7] })).toBe(true)
    expect(sameConfig(config, priceAlertsDefaults)).toBe(false)
  })

  it('toggles expiry options in order', () => {
    expect(toggleExpiry([7, 90], 30, true)).toEqual([7, 30, 90])
    expect(toggleExpiry([7, 30, 90], 30, false)).toEqual([7, 90])
  })
})

describe('ago', () => {
  it('describes how long ago a batch arrived', () => {
    const now = new Date('2026-12-01T03:00:00Z')
    expect(ago('2026-12-01T02:59:40Z', now)).toEqual({ unit: 'now', count: 0 })
    expect(ago('2026-12-01T02:55:00Z', now)).toEqual({ unit: 'minutes', count: 5 })
    expect(ago('2026-12-01T00:30:00Z', now)).toEqual({ unit: 'hours', count: 2 })
    expect(ago('2026-11-28T03:00:00Z', now)).toEqual({ unit: 'days', count: 3 })
  })
})
