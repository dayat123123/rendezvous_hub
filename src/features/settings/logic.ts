import {
  noticeLanguages,
  type HolidayNoticeConfig,
  type HolidayNoticeVars,
  type NoticeLanguage,
  type SettingEntry,
} from './types'

export type DayHours = { open: boolean; opens: string; closes: string }

export const weekdays = [1, 2, 3, 4, 5, 6, 7] as const

const opensPattern = /^([01]\d|2[0-3]):[0-5]\d$/
const closesPattern = /^(([01]\d|2[0-3]):[0-5]\d|24:00)$/

function readDay(value: unknown): DayHours {
  if (
    Array.isArray(value) &&
    value.length === 2 &&
    typeof value[0] === 'string' &&
    typeof value[1] === 'string'
  ) {
    return { open: true, opens: value[0], closes: value[1] }
  }
  return { open: false, opens: '08:00', closes: '17:00' }
}

export function readHours(value: unknown): Record<number, DayHours> {
  const source = typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {}
  return Object.fromEntries(weekdays.map((day) => [day, readDay(source[String(day)])]))
}

export function validDay(day: DayHours) {
  if (!day.open) return true
  const opens = day.opens.trim()
  const closes = day.closes.trim()
  return opensPattern.test(opens) && closesPattern.test(closes) && opens < closes
}

export function hoursValue(days: Record<number, DayHours>): Record<string, [string, string] | null> {
  return Object.fromEntries(
    weekdays.map((day) => {
      const hours = days[day]
      return [String(day), hours?.open ? [hours.opens.trim(), hours.closes.trim()] : null]
    }),
  )
}

export type TradingSession = { opens: string; closes: string }

export const MAX_SESSIONS_PER_DAY = 3

const sessionTimePattern = /^([01]\d|2[0-3]):[0-5]\d$/

function readSession(value: unknown): TradingSession | null {
  return Array.isArray(value) &&
    value.length === 2 &&
    typeof value[0] === 'string' &&
    typeof value[1] === 'string'
    ? { opens: value[0], closes: value[1] }
    : null
}

export function readSessions(value: unknown): Record<number, TradingSession[]> {
  const source = typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {}
  return Object.fromEntries(
    weekdays.map((day) => {
      const list = source[String(day)]
      const sessions = Array.isArray(list)
        ? list.map(readSession).filter((item): item is TradingSession => item !== null)
        : []
      return [day, sessions]
    }),
  )
}

export function validSessions(sessions: TradingSession[]) {
  if (sessions.length > MAX_SESSIONS_PER_DAY) return false
  return sessions.every((session, index) => {
    const opens = session.opens.trim()
    const closes = session.closes.trim()
    if (!sessionTimePattern.test(opens) || !sessionTimePattern.test(closes) || opens >= closes) return false
    const previous = sessions[index - 1]
    return previous === undefined || opens >= previous.closes.trim()
  })
}

export function sessionsValue(days: Record<number, TradingSession[]>): Record<string, [string, string][]> {
  return Object.fromEntries(
    weekdays.map((day) => [
      String(day),
      (days[day] ?? []).map((session): [string, string] => [session.opens.trim(), session.closes.trim()]),
    ]),
  )
}

export const holidayNoticeDefaults: HolidayNoticeConfig = {
  enabled: true,
  push_time: '16:30',
  title: { id: 'Bursa libur {tanggal}', en: 'Market closed {tanggal}' },
  body: { id: '{libur}. Perdagangan dibuka kembali {buka}.', en: '{libur}. Trading resumes {buka}.' },
}

export const holidayNoticePlaceholders = ['{libur}', '{tanggal}', '{buka}'] as const

const textOf = (value: unknown, fallback: string) => (typeof value === 'string' ? value : fallback)

export function readHolidayNotice(value: unknown): HolidayNoticeConfig {
  const source = typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {}
  const title = (source.title ?? {}) as Record<string, unknown>
  const body = (source.body ?? {}) as Record<string, unknown>
  return {
    enabled: typeof source.enabled === 'boolean' ? source.enabled : holidayNoticeDefaults.enabled,
    push_time: textOf(source.push_time, holidayNoticeDefaults.push_time),
    title: {
      id: textOf(title.id, holidayNoticeDefaults.title.id),
      en: textOf(title.en, holidayNoticeDefaults.title.en),
    },
    body: {
      id: textOf(body.id, holidayNoticeDefaults.body.id),
      en: textOf(body.en, holidayNoticeDefaults.body.en),
    },
  }
}

export type HolidayNoticeField = 'push_time' | `${'title' | 'body'}.${NoticeLanguage}`
export type HolidayNoticeProblem = 'time' | 'length' | 'placeholder'

const unknownPlaceholder = (text: string) =>
  (text.match(/\{[^}]*\}/g) ?? []).some(
    (item) => !(holidayNoticePlaceholders as readonly string[]).includes(item),
  )

export function holidayNoticeProblems(config: HolidayNoticeConfig) {
  const problems: Partial<Record<HolidayNoticeField, HolidayNoticeProblem>> = {}
  if (!sessionTimePattern.test(config.push_time.trim())) problems.push_time = 'time'
  for (const language of noticeLanguages) {
    const title = config.title[language].trim()
    const body = config.body[language].trim()
    if (title.length < 3 || title.length > 60) problems[`title.${language}`] = 'length'
    else if (unknownPlaceholder(title)) problems[`title.${language}`] = 'placeholder'
    if (body.length < 1 || body.length > 200) problems[`body.${language}`] = 'length'
    else if (unknownPlaceholder(body)) problems[`body.${language}`] = 'placeholder'
  }
  return problems
}

export function holidayNoticeValue(config: HolidayNoticeConfig): HolidayNoticeConfig {
  return {
    enabled: config.enabled,
    push_time: config.push_time.trim(),
    title: { id: config.title.id.trim(), en: config.title.en.trim() },
    body: { id: config.body.id.trim(), en: config.body.en.trim() },
  }
}

export function renderHolidayNotice(template: string, vars: HolidayNoticeVars) {
  return template
    .replaceAll('{libur}', vars.libur)
    .replaceAll('{tanggal}', vars.tanggal)
    .replaceAll('{buka}', vars.buka)
    .trim()
}

export function placeholders(texts: string[]) {
  return [...new Set(texts.flatMap((text) => text.match(/\{[a-z_]+\}/g) ?? []))]
}

const csadminUrlPattern =
  /^https?:\/\/[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?(:\d{1,5})?(\/[A-Za-z0-9._~-]+)*\/?$/
const clientIdPattern = /^[A-Za-z0-9._-]{1,50}$/

export const validCsadminUrl = (url: string) => url.length <= 200 && csadminUrlPattern.test(url)

export const validClientId = (clientId: string) => clientIdPattern.test(clientId)

export const defaultCsadminAudience = 'csAdmin'

export const validCsadminAudience = (audience: string) => clientIdPattern.test(audience)

export function csadminConfigBlock(clientId: string, audience: string, publicKey: string) {
  return [
    '#INTEGRATION (web CS gateway)',
    'integration {',
    `        client_id       = ${clientId}`,
    `        audience        = ${audience}`,
    `        public_key      = ${publicKey}`,
    '        #DURATION IN MINUTES (1-60)',
    '        duration_token_minutes = 15',
    '}',
  ].join('\n')
}

export function numberSetting(items: SettingEntry[], key: string, fallback: number) {
  const value = items.find((item) => item.key === key)?.value
  return typeof value === 'number' && Number.isFinite(value) ? Math.trunc(value) : fallback
}

export function inRange(value: string, min: number, max: number) {
  if (!/^\d{1,4}$/.test(value.trim())) return false
  const number = Number(value.trim())
  return number >= min && number <= max
}
