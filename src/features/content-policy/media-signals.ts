export const signalReasonKinds = ['text', 'qr', 'duplicate', 'blocklisted'] as const
export type SignalReasonKind = (typeof signalReasonKinds)[number]

export const signalSwitches = ['enabled', 'ocr', 'qr', 'duplicates', 'blocklist'] as const
export type SignalSwitch = (typeof signalSwitches)[number]

export type MediaSignalsConfig = Record<SignalSwitch, boolean> & {
  duplicate_accounts: number
  duplicate_hours: number
}

export type MediaSignalsQueue = {
  pending: number
  oldest_pending_at: string | null
  failed_24h: number
  done_24h: number
}

export type MediaSignalsView = {
  config: MediaSignalsConfig
  version: number | null
  updated_at: string | null
  updated_by: string | null
  queue: MediaSignalsQueue
  held_7d: Record<string, number>
  blocklist: number
}

export const DUPLICATE_ACCOUNTS = { min: 2, max: 50 } as const
export const DUPLICATE_HOURS = { min: 1, max: 168 } as const
export const SIGNAL_NOTE_MAX = 500
export const SIGNAL_QUEUE_STALE_MINUTES = 10

const defaults: MediaSignalsConfig = {
  enabled: true,
  ocr: true,
  qr: true,
  duplicates: true,
  blocklist: true,
  duplicate_accounts: 3,
  duplicate_hours: 24,
}

const count = (value: unknown) => {
  const number = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(number) ? number : 0
}

const record = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}

const textOrNull = (value: unknown) => (typeof value === 'string' && value !== '' ? value : null)

export function mediaSignalsView(raw: unknown): MediaSignalsView {
  const source = record(raw)
  const config = record(source.config)
  const queue = record(source.queue)
  const held = record(source.held_7d)
  return {
    config: {
      enabled: typeof config.enabled === 'boolean' ? config.enabled : defaults.enabled,
      ocr: typeof config.ocr === 'boolean' ? config.ocr : defaults.ocr,
      qr: typeof config.qr === 'boolean' ? config.qr : defaults.qr,
      duplicates: typeof config.duplicates === 'boolean' ? config.duplicates : defaults.duplicates,
      blocklist: typeof config.blocklist === 'boolean' ? config.blocklist : defaults.blocklist,
      duplicate_accounts:
        config.duplicate_accounts == null ? defaults.duplicate_accounts : count(config.duplicate_accounts),
      duplicate_hours:
        config.duplicate_hours == null ? defaults.duplicate_hours : count(config.duplicate_hours),
    },
    version: source.version == null ? null : count(source.version),
    updated_at: textOrNull(source.updated_at),
    updated_by: textOrNull(source.updated_by),
    queue: {
      pending: count(queue.pending),
      oldest_pending_at: textOrNull(queue.oldest_pending_at),
      failed_24h: count(queue.failed_24h),
      done_24h: count(queue.done_24h),
    },
    held_7d: Object.fromEntries(Object.entries(held).map(([reason, value]) => [reason, count(value)])),
    blocklist: count(source.blocklist),
  }
}

export type SignalsForm = Record<SignalSwitch, boolean> & {
  duplicate_accounts: string
  duplicate_hours: string
}

export type SignalsField = 'duplicate_accounts' | 'duplicate_hours'

export type SignalsProblems = Partial<Record<SignalsField, true>>

export const signalsForm = (config: MediaSignalsConfig): SignalsForm => ({
  ...config,
  duplicate_accounts: String(config.duplicate_accounts),
  duplicate_hours: String(config.duplicate_hours),
})

export function parseWhole(text: string, range: { min: number; max: number }): number | null {
  const value = text.trim()
  if (!/^\d+$/.test(value)) return null
  const number = Number(value)
  return number >= range.min && number <= range.max ? number : null
}

export function signalsProblems(form: SignalsForm): SignalsProblems {
  const problems: SignalsProblems = {}
  if (parseWhole(form.duplicate_accounts, DUPLICATE_ACCOUNTS) === null) problems.duplicate_accounts = true
  if (parseWhole(form.duplicate_hours, DUPLICATE_HOURS) === null) problems.duplicate_hours = true
  return problems
}

export function signalsPayload(form: SignalsForm): MediaSignalsConfig | null {
  const accounts = parseWhole(form.duplicate_accounts, DUPLICATE_ACCOUNTS)
  const hours = parseWhole(form.duplicate_hours, DUPLICATE_HOURS)
  if (accounts === null || hours === null) return null
  return {
    enabled: form.enabled,
    ocr: form.ocr,
    qr: form.qr,
    duplicates: form.duplicates,
    blocklist: form.blocklist,
    duplicate_accounts: accounts,
    duplicate_hours: hours,
  }
}

export const sameSignals = (a: MediaSignalsConfig, b: MediaSignalsConfig) =>
  signalSwitches.every((key) => a[key] === b[key]) &&
  a.duplicate_accounts === b.duplicate_accounts &&
  a.duplicate_hours === b.duplicate_hours

export function queueAge(oldest: string | null, now: Date = new Date()): number | null {
  if (!oldest) return null
  const time = Date.parse(oldest)
  return Number.isFinite(time) ? Math.max(0, (now.getTime() - time) / 60_000) : null
}

export const queueStale = (age: number | null) => age !== null && age > SIGNAL_QUEUE_STALE_MINUTES

export function heldEntries(held: Record<string, number>): [string, number][] {
  const known = signalReasonKinds.map((kind): [string, number] => [kind, held[kind] ?? 0])
  const other = Object.entries(held).filter(
    ([reason]) => !(signalReasonKinds as readonly string[]).includes(reason),
  )
  return [...known, ...other]
}
