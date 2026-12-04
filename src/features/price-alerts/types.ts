export const priceAlertExpiryOptions = [7, 30, 90, 180] as const

export const priceAlertKinds = ['price_above', 'price_below', 'day_change', 'ref_change'] as const
export type PriceAlertKind = (typeof priceAlertKinds)[number]

export const priceAlertTodayMetrics = ['batches', 'rows', 'invalid', 'ignored', 'triggered'] as const
export type PriceAlertTodayMetric = (typeof priceAlertTodayMetrics)[number]

export type PriceAlertsConfig = {
  enabled: boolean
  max_active: number
  max_per_stock: number
  max_stocks: number
  expiry_days: number[]
  stale_minutes: number
  retention_days: number
  excluded: string[]
}

export type PriceAlertsToday = Record<PriceAlertTodayMetric | 'accepted' | 'voided', number>

export const marketStates = ['open', 'break', 'closed'] as const
export type MarketState = (typeof marketStates)[number]

export type MarketStatus = {
  state: MarketState
  closes_at: string | null
  next_open_at: string | null
}

export type PriceAlertsData = {
  last_batch_at: string | null
  last_as_of: string | null
  market_open: boolean
  market: MarketStatus
  stale: boolean
  stocks_today: number
  today: PriceAlertsToday
}

export type PriceAlertsCounts = {
  active: number
  users: number
  stocks: number
  triggered_today: number
  triggered_7d: number
  expired_7d: number
  void_7d: number
}

export type PriceAlertStock = { code: string; alerts: number; users: number }

export type PriceAlertsOverview = {
  config: PriceAlertsConfig
  can_configure: boolean
  data: PriceAlertsData
  counts: PriceAlertsCounts
  kinds: Record<PriceAlertKind, number>
  top_stocks: PriceAlertStock[]
}

export type PriceAlertsDraft = {
  enabled: boolean
  maxActive: string
  maxPerStock: string
  maxStocks: string
  expiryDays: number[]
  staleMinutes: string
  retentionDays: string
  excluded: string
}

export type PriceAlertsField =
  'maxActive' | 'maxPerStock' | 'maxStocks' | 'expiryDays' | 'staleMinutes' | 'retentionDays' | 'excluded'

export type PriceAlertsProblem = {
  code: 'range' | 'aboveActive' | 'required' | 'tooMany' | 'invalidCodes'
  codes?: string
}

export type PriceAlertsProblems = Partial<Record<PriceAlertsField, PriceAlertsProblem>>

export type Ago = { unit: 'now' | 'minutes' | 'hours' | 'days'; count: number }

export const EXCLUDED_MAX = 500
export const EXPIRY_MAX = 4
export const MAX_ACTIVE_RANGE = [1, 100] as const
export const MAX_PER_STOCK_RANGE = [1, 20] as const
export const MAX_STOCKS_RANGE = [1, 50] as const
export const STALE_MINUTES_RANGE = [1, 15] as const
export const RETENTION_DAYS_RANGE = [30, 365] as const
