import { formatNumber, jakartaDay } from '@/lib/time'

import {
  EXCLUDED_MAX,
  GAP_REVIEW_RANGE,
  GAP_THRESHOLD_RANGE,
  HORIZONS_MAX,
  MAX_FOLLOWS_RANGE,
  MAX_OPEN_RANGE,
  STALE_AFTER_DAYS,
  ideaHorizonOptions,
  ideaStatuses,
  ideaVoidReasons,
  type DataHealth,
  type IdeaItem,
  type IdeaStatus,
  type IdeaVoidReason,
  type IdeasConfig,
  type IdeasDraft,
  type IdeasOverview,
  type IdeasPage,
  type IdeasProblems,
  type PriceGap,
} from './types'

export const ideaCodePattern = /^[A-Z][A-Z0-9]{1,11}$/

const among = <T extends string>(list: readonly T[], value: unknown): value is T =>
  typeof value === 'string' && (list as readonly string[]).includes(value)

const num = (value: unknown, fallback = 0) => {
  const parsed = typeof value === 'string' ? Number(value) : value
  return typeof parsed === 'number' && Number.isFinite(parsed) ? parsed : fallback
}

const maybe = (value: unknown) => (value === null || value === undefined ? null : num(value, Number.NaN))

const price = (value: unknown) => {
  const parsed = maybe(value)
  return parsed === null || Number.isNaN(parsed) ? null : parsed
}

const text = (value: unknown) => (typeof value === 'string' ? value : null)

export const ideasDefaults: IdeasConfig = {
  enabled: false,
  max_open: 20,
  max_follows: 100,
  entry_cutoff: '15:50',
  horizons: [5, 20, 60],
  gap_threshold: 45,
  gap_review_days: 7,
  excluded: [],
}

export function normalizeConfig(raw: Partial<IdeasConfig> | null | undefined): IdeasConfig {
  const c = raw ?? {}
  return {
    enabled: c.enabled === true,
    max_open: num(c.max_open, ideasDefaults.max_open),
    max_follows: num(c.max_follows, ideasDefaults.max_follows),
    entry_cutoff: text(c.entry_cutoff) ?? ideasDefaults.entry_cutoff,
    horizons: Array.isArray(c.horizons)
      ? [...new Set(c.horizons.map((item) => num(item)).filter((item) => item > 0))].sort((a, b) => a - b)
      : ideasDefaults.horizons,
    gap_threshold: num(c.gap_threshold, ideasDefaults.gap_threshold),
    gap_review_days: num(c.gap_review_days, ideasDefaults.gap_review_days),
    excluded: Array.isArray(c.excluded) ? c.excluded.filter((item) => typeof item === 'string') : [],
  }
}

function normalizeGap(raw: Partial<PriceGap>): PriceGap {
  return {
    code: raw.code ?? '',
    trade_date: raw.trade_date ?? '',
    prev_close: num(raw.prev_close),
    close: num(raw.close),
    change_pct: num(raw.change_pct),
    created_at: raw.created_at ?? '',
    review_until: raw.review_until ?? null,
    ideas: num(raw.ideas),
  }
}

export function normalizeOverview(raw: Partial<IdeasOverview> | null): IdeasOverview {
  const data: Partial<IdeasOverview['data']> = raw?.data ?? {}
  const counts: Partial<IdeasOverview['counts']> = raw?.counts ?? {}
  return {
    config: normalizeConfig(raw?.config),
    can_configure: raw?.can_configure === true,
    data: {
      latest_day: data.latest_day ?? null,
      latest_stocks: num(data.latest_stocks),
      latest_received_at: data.latest_received_at ?? null,
      ready_day: data.ready_day ?? null,
      days_30: num(data.days_30),
      codes: num(data.codes),
    },
    counts: {
      pending: num(counts.pending),
      open: num(counts.open),
      resolved_30d: num(counts.resolved_30d),
      void_30d: num(counts.void_30d),
    },
    gaps: (raw?.gaps ?? []).map(normalizeGap),
  }
}

export function normalizeItem(raw: Partial<IdeaItem>): IdeaItem {
  return {
    post_id: raw.post_id ?? '',
    author_id: raw.author_id ?? '',
    author_username: raw.author_username ?? '',
    author_name: raw.author_name ?? raw.author_username ?? '',
    body: raw.body ?? '',
    post_status:
      raw.post_status === 'held' || raw.post_status === 'hidden' || raw.post_status === 'deleted'
        ? raw.post_status
        : 'visible',
    stock_code: raw.stock_code ?? '',
    direction: raw.direction === 'bearish' ? 'bearish' : 'bullish',
    target_price: price(raw.target_price),
    stop_price: price(raw.stop_price),
    horizon_days: num(raw.horizon_days),
    status: among(ideaStatuses, raw.status) ? raw.status : 'pending',
    void_reason: among(ideaVoidReasons, raw.void_reason) ? raw.void_reason : null,
    entry_date: raw.entry_date ?? null,
    entry_price: price(raw.entry_price),
    last_close: price(raw.last_close),
    days_used: num(raw.days_used),
    resolved_date: raw.resolved_date ?? null,
    result_price: price(raw.result_price),
    change_pct: price(raw.change_pct),
    follower_count: num(raw.follower_count),
    created_at: raw.created_at ?? '',
  }
}

export function normalizePage(raw: Partial<IdeasPage> | null): IdeasPage {
  return {
    items: (raw?.items ?? []).map((item: Partial<IdeaItem>) => normalizeItem(item)),
    next_cursor: raw?.next_cursor ?? null,
  }
}

export const isActiveIdea = (item: Pick<IdeaItem, 'status'>) =>
  item.status === 'pending' || item.status === 'open'

export function ideaStatusKey(status: IdeaStatus) {
  return `moderation.ideas.statuses.${status}` as const
}

export function ideaReasonKey(reason: IdeaVoidReason | null) {
  return reason ? (`moderation.ideas.voidReasons.${reason}` as const) : null
}

export type IdeaTone = 'ok' | 'warn' | 'late' | 'neutral'

const tones: Record<IdeaStatus, IdeaTone> = {
  pending: 'neutral',
  open: 'ok',
  target_hit: 'ok',
  stop_hit: 'late',
  expired: 'neutral',
  closed: 'neutral',
  void: 'warn',
}

export const ideaTone = (status: IdeaStatus) => tones[status]

export function ideaChange(item: Pick<IdeaItem, 'status' | 'change_pct' | 'entry_price' | 'last_close'>) {
  if (item.change_pct !== null) return item.change_pct
  if (item.status !== 'open' || !item.entry_price || item.last_close === null) return null
  return Math.round(((item.last_close - item.entry_price) / item.entry_price) * 10_000) / 100
}

export function formatChange(value: number | null) {
  if (value === null) return '–'
  const sign = value > 0 ? '+' : value < 0 ? '−' : ''
  return `${sign}${formatNumber(Math.abs(value), 2)}%`
}

export const formatPrice = (value: number | null) => (value === null ? '–' : formatNumber(value))

export function stockFilter(value: string) {
  const code = value.trim().replace(/^\$/, '').toUpperCase()
  return code === '' ? null : code
}

export function parseExcluded(value: string) {
  return [
    ...new Set(
      value
        .split(/[\s,;]+/)
        .map((item) => item.trim().replace(/^\$/, '').toUpperCase())
        .filter(Boolean),
    ),
  ]
}

export function dayGap(from: string, to: string) {
  const start = Date.parse(`${from}T00:00:00Z`)
  const end = Date.parse(`${to}T00:00:00Z`)
  if (Number.isNaN(start) || Number.isNaN(end)) return 0
  return Math.round((end - start) / 86_400_000)
}

export function dataHealth(data: IdeasOverview['data'], now: Date = new Date()): DataHealth {
  if (!data.latest_day) return 'none'
  return dayGap(data.latest_day, jakartaDay(now)) > STALE_AFTER_DAYS ? 'stale' : 'ok'
}

export function draftFromConfig(config: IdeasConfig): IdeasDraft {
  return {
    enabled: config.enabled,
    maxOpen: String(config.max_open),
    maxFollows: String(config.max_follows),
    entryCutoff: config.entry_cutoff,
    horizons: [...config.horizons],
    gapThreshold: String(config.gap_threshold),
    gapReviewDays: String(config.gap_review_days),
    excluded: config.excluded.join(' '),
  }
}

const integer = (value: string) => (/^\d{1,6}$/.test(value.trim()) ? Number(value.trim()) : null)

const decimal = (value: string) => {
  const clean = value.trim().replace(',', '.')
  return /^\d{1,3}(\.\d{1,2})?$/.test(clean) ? Number(clean) : null
}

const inRange = (value: number | null, [min, max]: readonly [number, number]) =>
  value !== null && value >= min && value <= max

export function draftProblems(draft: IdeasDraft): IdeasProblems {
  const problems: IdeasProblems = {}
  if (!inRange(integer(draft.maxOpen), MAX_OPEN_RANGE)) problems.maxOpen = { code: 'range' }
  if (!inRange(integer(draft.maxFollows), MAX_FOLLOWS_RANGE)) problems.maxFollows = { code: 'range' }
  if (!/^(1[4-6]):[0-5][0-9]$/.test(draft.entryCutoff.trim())) problems.entryCutoff = { code: 'format' }
  const horizons = draft.horizons.filter((item) => (ideaHorizonOptions as readonly number[]).includes(item))
  if (horizons.length === 0) problems.horizons = { code: 'required' }
  else if (horizons.length > HORIZONS_MAX) problems.horizons = { code: 'tooMany' }
  if (!inRange(decimal(draft.gapThreshold), GAP_THRESHOLD_RANGE)) problems.gapThreshold = { code: 'range' }
  if (!inRange(integer(draft.gapReviewDays), GAP_REVIEW_RANGE)) problems.gapReviewDays = { code: 'range' }
  const excluded = parseExcluded(draft.excluded)
  const invalid = excluded.filter((item) => !ideaCodePattern.test(item))
  if (excluded.length > EXCLUDED_MAX) problems.excluded = { code: 'tooMany' }
  else if (invalid.length > 0)
    problems.excluded = { code: 'invalidCodes', codes: invalid.slice(0, 5).join(', ') }
  return problems
}

export function configFromDraft(draft: IdeasDraft): IdeasConfig {
  return {
    enabled: draft.enabled,
    max_open: integer(draft.maxOpen) ?? 0,
    max_follows: integer(draft.maxFollows) ?? 0,
    entry_cutoff: draft.entryCutoff.trim(),
    horizons: [...new Set(draft.horizons)].sort((a, b) => a - b),
    gap_threshold: decimal(draft.gapThreshold) ?? 0,
    gap_review_days: integer(draft.gapReviewDays) ?? 0,
    excluded: parseExcluded(draft.excluded).sort(),
  }
}

export function sameConfig(a: IdeasConfig, b: IdeasConfig) {
  return (
    a.enabled === b.enabled &&
    a.max_open === b.max_open &&
    a.max_follows === b.max_follows &&
    a.entry_cutoff === b.entry_cutoff &&
    a.gap_threshold === b.gap_threshold &&
    a.gap_review_days === b.gap_review_days &&
    a.horizons.join(',') === [...b.horizons].sort((x, y) => x - y).join(',') &&
    a.excluded.join(',') === [...b.excluded].sort().join(',')
  )
}

export function toggleHorizon(horizons: number[], value: number, on: boolean) {
  const next = new Set(horizons)
  if (on) next.add(value)
  else next.delete(value)
  return [...next].sort((a, b) => a - b)
}
