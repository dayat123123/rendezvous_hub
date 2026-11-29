export const ideaHorizonOptions = [5, 10, 20, 60, 120] as const

export const ideaListStatuses = ['active', 'resolved', 'void', 'all'] as const
export type IdeaListStatus = (typeof ideaListStatuses)[number]

export const ideaStatuses = [
  'pending',
  'open',
  'target_hit',
  'stop_hit',
  'expired',
  'closed',
  'void',
] as const
export type IdeaStatus = (typeof ideaStatuses)[number]

export const ideaVoidReasons = [
  'post_removed',
  'suspended',
  'price_gap',
  'no_data',
  'target_at_entry',
  'stop_at_entry',
  'moderator',
  'author_closed',
] as const
export type IdeaVoidReason = (typeof ideaVoidReasons)[number]

export type IdeaDirection = 'bullish' | 'bearish'

export type IdeaPostStatus = 'visible' | 'held' | 'hidden' | 'deleted'

export type IdeasConfig = {
  enabled: boolean
  max_open: number
  max_follows: number
  entry_cutoff: string
  horizons: number[]
  gap_threshold: number
  gap_review_days: number
  excluded: string[]
}

export type IdeasData = {
  latest_day: string | null
  latest_stocks: number
  latest_received_at: string | null
  ready_day: string | null
  days_30: number
  codes: number
}

export type IdeasCounts = { pending: number; open: number; resolved_30d: number; void_30d: number }

export type PriceGap = {
  code: string
  trade_date: string
  prev_close: number
  close: number
  change_pct: number
  created_at: string
  review_until: string | null
  ideas: number
}

export type IdeasOverview = {
  config: IdeasConfig
  can_configure: boolean
  data: IdeasData
  counts: IdeasCounts
  gaps: PriceGap[]
}

export type IdeaItem = {
  post_id: string
  author_id: string
  author_username: string
  author_name: string
  body: string
  post_status: IdeaPostStatus
  stock_code: string
  direction: IdeaDirection
  target_price: number | null
  stop_price: number | null
  horizon_days: number
  status: IdeaStatus
  void_reason: IdeaVoidReason | null
  entry_date: string | null
  entry_price: number | null
  last_close: number | null
  days_used: number
  resolved_date: string | null
  result_price: number | null
  change_pct: number | null
  follower_count: number
  created_at: string
}

export type IdeasPage = { items: IdeaItem[]; next_cursor: string | null }

export type IdeasFilter = { status: IdeaListStatus; stock: string | null }

export type GapDecision = 'confirmed' | 'dismissed'

export type IdeasDraft = {
  enabled: boolean
  maxOpen: string
  maxFollows: string
  entryCutoff: string
  horizons: number[]
  gapThreshold: string
  gapReviewDays: string
  excluded: string
}

export type IdeasField =
  'maxOpen' | 'maxFollows' | 'entryCutoff' | 'horizons' | 'gapThreshold' | 'gapReviewDays' | 'excluded'

export type IdeasProblem = {
  code: 'range' | 'format' | 'required' | 'tooMany' | 'invalidCodes'
  codes?: string
}

export type IdeasProblems = Partial<Record<IdeasField, IdeasProblem>>

export type DataHealth = 'ok' | 'none' | 'stale'

export const IDEAS_PAGE_SIZE = 30
export const VOID_REASON_MIN = 5
export const VOID_REASON_MAX = 300
export const EXCLUDED_MAX = 500
export const STALE_AFTER_DAYS = 3
export const MAX_OPEN_RANGE = [1, 100] as const
export const MAX_FOLLOWS_RANGE = [1, 500] as const
export const GAP_THRESHOLD_RANGE = [30, 90] as const
export const GAP_REVIEW_RANGE = [1, 30] as const
export const HORIZONS_MAX = 5
