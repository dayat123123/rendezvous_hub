import { differenceInMinutes } from 'date-fns'

import { ideaCodePattern, parseExcluded } from '@/features/ideas/logic'

import {
  EXCLUDED_MAX,
  EXPIRY_MAX,
  MAX_ACTIVE_RANGE,
  MAX_PER_STOCK_RANGE,
  MAX_STOCKS_RANGE,
  RETENTION_DAYS_RANGE,
  STALE_MINUTES_RANGE,
  marketStates,
  priceAlertExpiryOptions,
  priceAlertKinds,
  type Ago,
  type MarketState,
  type PriceAlertKind,
  type PriceAlertStock,
  type PriceAlertsConfig,
  type PriceAlertsDraft,
  type PriceAlertsOverview,
  type PriceAlertsProblems,
  type PriceAlertsToday,
} from './types'

export { parseExcluded }

const num = (value: unknown, fallback = 0) => {
  const parsed = typeof value === 'string' ? Number(value) : value
  return typeof parsed === 'number' && Number.isFinite(parsed) ? parsed : fallback
}

const text = (value: unknown) => (typeof value === 'string' && value !== '' ? value : null)

const record = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}

export const priceAlertsDefaults: PriceAlertsConfig = {
  enabled: false,
  max_active: 20,
  max_per_stock: 5,
  max_stocks: 10,
  expiry_days: [7, 30, 90],
  stale_minutes: 3,
  retention_days: 90,
  excluded: [],
}

export function normalizeConfig(raw: Partial<PriceAlertsConfig> | null | undefined): PriceAlertsConfig {
  const c = raw ?? {}
  return {
    enabled: c.enabled === true,
    max_active: num(c.max_active, priceAlertsDefaults.max_active),
    max_per_stock: num(c.max_per_stock, priceAlertsDefaults.max_per_stock),
    max_stocks: num(c.max_stocks, priceAlertsDefaults.max_stocks),
    expiry_days: Array.isArray(c.expiry_days)
      ? [...new Set(c.expiry_days.map((item) => num(item)).filter((item) => item > 0))].sort((a, b) => a - b)
      : priceAlertsDefaults.expiry_days,
    stale_minutes: num(c.stale_minutes, priceAlertsDefaults.stale_minutes),
    retention_days: num(c.retention_days, priceAlertsDefaults.retention_days),
    excluded: Array.isArray(c.excluded) ? c.excluded.filter((item) => typeof item === 'string') : [],
  }
}

function normalizeStock(raw: Partial<PriceAlertStock>): PriceAlertStock {
  return { code: raw.code ?? '', alerts: num(raw.alerts), users: num(raw.users) }
}

export function normalizeOverview(raw: Partial<PriceAlertsOverview> | null): PriceAlertsOverview {
  const data = record(raw?.data)
  const market = record(data.market)
  const today = record(data.today)
  const counts = record(raw?.counts)
  const kinds = record(raw?.kinds)
  return {
    config: normalizeConfig(raw?.config),
    can_configure: raw?.can_configure === true,
    data: {
      last_batch_at: text(data.last_batch_at),
      last_as_of: text(data.last_as_of),
      market_open: data.market_open === true,
      market: {
        state: marketStates.includes(market.state as MarketState)
          ? (market.state as MarketState)
          : data.market_open === true
            ? 'open'
            : 'closed',
        closes_at: text(market.closes_at),
        next_open_at: text(market.next_open_at),
      },
      stale: data.stale === true,
      stocks_today: num(data.stocks_today),
      today: {
        batches: num(today.batches),
        rows: num(today.rows),
        accepted: num(today.accepted),
        invalid: num(today.invalid),
        ignored: num(today.ignored),
        triggered: num(today.triggered),
        voided: num(today.voided),
      } satisfies PriceAlertsToday,
    },
    counts: {
      active: num(counts.active),
      users: num(counts.users),
      stocks: num(counts.stocks),
      triggered_today: num(counts.triggered_today),
      triggered_7d: num(counts.triggered_7d),
      expired_7d: num(counts.expired_7d),
      void_7d: num(counts.void_7d),
    },
    kinds: Object.fromEntries(priceAlertKinds.map((kind) => [kind, num(kinds[kind])])) as Record<
      PriceAlertKind,
      number
    >,
    top_stocks: (Array.isArray(raw?.top_stocks) ? raw.top_stocks : []).map((item: Partial<PriceAlertStock>) =>
      normalizeStock(item),
    ),
  }
}

export function ago(value: string, now: Date = new Date()): Ago {
  const minutes = Math.max(0, differenceInMinutes(now, new Date(value)))
  if (minutes < 1) return { unit: 'now', count: 0 }
  if (minutes < 60) return { unit: 'minutes', count: minutes }
  if (minutes < 1440) return { unit: 'hours', count: Math.floor(minutes / 60) }
  return { unit: 'days', count: Math.floor(minutes / 1440) }
}

export function draftFromConfig(config: PriceAlertsConfig): PriceAlertsDraft {
  return {
    enabled: config.enabled,
    maxActive: String(config.max_active),
    maxPerStock: String(config.max_per_stock),
    maxStocks: String(config.max_stocks),
    expiryDays: [...config.expiry_days],
    staleMinutes: String(config.stale_minutes),
    retentionDays: String(config.retention_days),
    excluded: config.excluded.join(' '),
  }
}

const integer = (value: string) => (/^\d{1,6}$/.test(value.trim()) ? Number(value.trim()) : null)

const inRange = (value: number | null, [min, max]: readonly [number, number]) =>
  value !== null && value >= min && value <= max

const allowedExpiry = (days: number[]) =>
  days.filter((item) => (priceAlertExpiryOptions as readonly number[]).includes(item))

export function draftProblems(draft: PriceAlertsDraft): PriceAlertsProblems {
  const problems: PriceAlertsProblems = {}
  const maxActive = integer(draft.maxActive)
  const activeValid = inRange(maxActive, MAX_ACTIVE_RANGE)
  if (!activeValid) problems.maxActive = { code: 'range' }
  const perStock = integer(draft.maxPerStock)
  if (!inRange(perStock, MAX_PER_STOCK_RANGE)) problems.maxPerStock = { code: 'range' }
  else if (activeValid && maxActive !== null && perStock !== null && perStock > maxActive)
    problems.maxPerStock = { code: 'aboveActive' }
  const stocks = integer(draft.maxStocks)
  if (!inRange(stocks, MAX_STOCKS_RANGE)) problems.maxStocks = { code: 'range' }
  else if (activeValid && maxActive !== null && stocks !== null && stocks > maxActive)
    problems.maxStocks = { code: 'aboveActive' }
  const expiry = allowedExpiry(draft.expiryDays)
  if (expiry.length === 0) problems.expiryDays = { code: 'required' }
  else if (expiry.length > EXPIRY_MAX) problems.expiryDays = { code: 'tooMany' }
  if (!inRange(integer(draft.staleMinutes), STALE_MINUTES_RANGE)) problems.staleMinutes = { code: 'range' }
  if (!inRange(integer(draft.retentionDays), RETENTION_DAYS_RANGE)) problems.retentionDays = { code: 'range' }
  const excluded = parseExcluded(draft.excluded)
  const invalid = excluded.filter((item) => !ideaCodePattern.test(item))
  if (excluded.length > EXCLUDED_MAX) problems.excluded = { code: 'tooMany' }
  else if (invalid.length > 0)
    problems.excluded = { code: 'invalidCodes', codes: invalid.slice(0, 5).join(', ') }
  return problems
}

export function configFromDraft(draft: PriceAlertsDraft): PriceAlertsConfig {
  return {
    enabled: draft.enabled,
    max_active: integer(draft.maxActive) ?? 0,
    max_per_stock: integer(draft.maxPerStock) ?? 0,
    max_stocks: integer(draft.maxStocks) ?? 0,
    expiry_days: [...new Set(allowedExpiry(draft.expiryDays))].sort((a, b) => a - b),
    stale_minutes: integer(draft.staleMinutes) ?? 0,
    retention_days: integer(draft.retentionDays) ?? 0,
    excluded: parseExcluded(draft.excluded).sort(),
  }
}

export function sameConfig(a: PriceAlertsConfig, b: PriceAlertsConfig) {
  return (
    a.enabled === b.enabled &&
    a.max_active === b.max_active &&
    a.max_per_stock === b.max_per_stock &&
    a.max_stocks === b.max_stocks &&
    a.stale_minutes === b.stale_minutes &&
    a.retention_days === b.retention_days &&
    a.expiry_days.join(',') === [...b.expiry_days].sort((x, y) => x - y).join(',') &&
    a.excluded.join(',') === [...b.excluded].sort().join(',')
  )
}

export function toggleExpiry(days: number[], value: number, on: boolean) {
  const next = new Set(days)
  if (on) next.add(value)
  else next.delete(value)
  return [...next].sort((a, b) => a - b)
}
