import { addDays, parseISO } from 'date-fns'

import { isoDay } from '@/lib/time'

import {
  KEY_NAME_MAX,
  KEY_NAME_MIN,
  MAX_CIDRS,
  DEFAULT_RATE_LIMIT,
  RATE_LIMIT_MAX,
  type DailyIntegration,
  type KeyDailyRow,
  keyScopes,
  type ApiOperation,
  type ApiTagGroup,
  type IntegrationBroadcast,
  type IntegrationKey,
  type KeyDraft,
  type KeyScope,
  type LocalizedText,
  type StatusCodes,
  type TextPart,
} from './types'

export type KeyField = 'name' | 'scopes' | 'official' | 'rate' | 'cidrs'
export type KeyProblem = 'required' | 'length' | 'range' | 'invalid' | 'tooMany'
export type KeyProblems = Partial<Record<KeyField, KeyProblem>>

const ipv4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/
const ipv6 = /^[0-9a-f:]+$/i

function validIpv6(value: string) {
  if (!ipv6.test(value) || !value.includes(':')) return false
  const halves = value.split('::')
  if (halves.length > 2) return false
  const groups = halves.flatMap((half) => (half === '' ? [] : half.split(':')))
  if (groups.some((group) => group.length === 0 || group.length > 4)) return false
  return halves.length === 2 ? groups.length < 8 : groups.length === 8
}

export function validCidr(value: string) {
  const [address = '', prefix, extra] = value.split('/')
  if (extra !== undefined) return false
  const v4 = ipv4.test(address)
  if (!v4 && !validIpv6(address)) return false
  if (prefix === undefined) return true
  if (!/^\d{1,3}$/.test(prefix)) return false
  return Number(prefix) <= (v4 ? 32 : 128)
}

export function parseCidrs(text: string) {
  return [
    ...new Set(
      text
        .split(/[\s,;]+/)
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  ]
}

export function keyProblems(draft: KeyDraft): KeyProblems {
  const problems: KeyProblems = {}
  const name = draft.name.trim()
  if (name === '') problems.name = 'required'
  else if (name.length < KEY_NAME_MIN || name.length > KEY_NAME_MAX) problems.name = 'length'
  if (draft.scopes.length === 0) problems.scopes = 'required'
  else if (draft.scopes.includes('notify_broadcast') && !draft.scopes.includes('notify'))
    problems.scopes = 'invalid'
  if (draft.scopes.includes('bot_post') && !draft.official_account_id) problems.official = 'required'
  if (
    !Number.isInteger(draft.rate_limit_per_minute) ||
    draft.rate_limit_per_minute < 1 ||
    draft.rate_limit_per_minute > RATE_LIMIT_MAX
  )
    problems.rate = 'range'
  if (draft.allowed_cidrs.length > MAX_CIDRS) problems.cidrs = 'tooMany'
  else if (draft.allowed_cidrs.some((item) => !validCidr(item))) problems.cidrs = 'invalid'
  return problems
}

export function invalidCidrs(cidrs: string[]) {
  return cidrs.filter((item) => !validCidr(item))
}

export function draftFrom(key: IntegrationKey | null): KeyDraft {
  if (!key) {
    return {
      name: '',
      scopes: ['notify'],
      official_account_id: null,
      allowed_cidrs: [],
      rate_limit_per_minute: DEFAULT_RATE_LIMIT,
      enabled: true,
    }
  }
  return {
    name: key.name,
    scopes: key.scopes,
    official_account_id: key.official_account?.id ?? null,
    allowed_cidrs: key.allowed_cidrs,
    rate_limit_per_minute: key.rate_limit_per_minute,
    enabled: key.status === 'active',
  }
}

const scopeNeeds: Partial<Record<KeyScope, KeyScope>> = { notify_broadcast: 'notify' }

export function toggleScope(scopes: KeyScope[], scope: KeyScope, on: boolean): KeyScope[] {
  const next = new Set(scopes)
  if (on) next.add(scope)
  else next.delete(scope)
  for (const item of keyScopes) {
    const needed = scopeNeeds[item]
    if (!needed || !next.has(item) || next.has(needed)) continue
    if (on) next.add(needed)
    else next.delete(item)
  }
  return keyScopes.filter((item) => next.has(item))
}

export function broadcastTitle(title: LocalizedText | null, language: 'id' | 'en') {
  if (title === null) return ''
  const text = typeof title === 'string' ? title : (title[language] ?? title[language === 'id' ? 'en' : 'id'])
  return text?.trim() ?? ''
}

export function hasActiveBroadcast(broadcasts: IntegrationBroadcast[]) {
  return broadcasts.some((item) => item.status === 'queued' || item.status === 'sending')
}

export function dailySeries(daily: DailyIntegration[], from: string, days: number): DailyIntegration[] {
  const byDay = new Map(daily.map((row) => [row.day, row]))
  const start = parseISO(from)
  return Array.from({ length: days }, (_, index) => {
    const day = isoDay(addDays(start, index))
    return byDay.get(day) ?? { day, received: 0, queued: 0, no_recipient: 0, posts: 0 }
  })
}

export function keyDailySeries(rows: KeyDailyRow[], from: string, days: number) {
  return dailySeries(
    rows.map((row) => ({
      day: row.day,
      received: row.received,
      queued: row.queued,
      no_recipient: row.no_recipient,
      posts: row.posts,
    })),
    from,
    days,
  )
}

export function deliveryRatio(sent: number, failed: number) {
  const total = sent + failed
  return total === 0 ? null : sent / total
}

export const healthEndpoints = (baseUrl: string) => ({
  health: `${baseUrl}/integration/v1/system/health`,
  nodes: `${baseUrl}/integration/v1/system/nodes`,
})

export function healthExamples(baseUrl: string, secret = '<API_KEY>') {
  const args = `"${healthEndpoints(baseUrl).health}" -H "Authorization: Bearer ${secret}"`
  return { shell: `curl -sS ${args}`, powershell: `curl.exe -sS ${args}` }
}

export const researchEndpoints = (baseUrl: string) => ({
  submit: `${baseUrl}/integration/v1/research`,
  status: `${baseUrl}/integration/v1/research/{id}`,
})

export function researchExamples(baseUrl: string, secret = '<API_KEY>') {
  const args = `-sS -X POST "${researchEndpoints(baseUrl).submit}" -H "Authorization: Bearer ${secret}" -H "Content-Type: application/zip"`
  return {
    shell: `curl ${args} --data-binary @instance.zip`,
    powershell: `curl.exe ${args} --data-binary "@instance.zip"`,
  }
}

export const marketEndpoints = (baseUrl: string) => ({
  prices: `${baseUrl}/integration/v1/market/daily-prices`,
})

const marketSample = {
  prices: [
    {
      code: 'BBCA',
      date: '2026-11-27',
      open: 9950,
      high: 10050,
      low: 9900,
      close: 10000,
      volume: 12345600,
      suspended: false,
      special_board: false,
    },
  ],
}

export function marketExamples(baseUrl: string, secret = '<API_KEY>') {
  const args = `-sS -X POST "${marketEndpoints(baseUrl).prices}" -H "Authorization: Bearer ${secret}" -H "Content-Type: application/json"`
  return {
    shell: `curl ${args} -d '${JSON.stringify(marketSample)}'`,
    powershell: `curl.exe ${args} --data-binary "@prices.json"`,
    body: JSON.stringify(marketSample, null, 2),
  }
}

export function joinUrl(baseUrl: string, path: string) {
  return `${baseUrl.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`
}

export function groupByTag(operations: readonly ApiOperation[]): ApiTagGroup[] {
  const groups = new Map<string, ApiOperation[]>()
  for (const operation of operations) {
    const list = groups.get(operation.tag)
    if (list) list.push(operation)
    else groups.set(operation.tag, [operation])
  }
  return [...groups].map(([tag, items]) => ({ tag, operations: items }))
}

export const isKeyScope = (scope: string): scope is KeyScope =>
  (keyScopes as readonly string[]).includes(scope)

export const isJsonType = (type: string | null) =>
  type !== null && /^application\/(?:[\w.+-]+\+)?json$/.test(type)

const sampleFiles: Record<string, string> = {
  'application/zip': 'instance.zip',
  'application/pdf': 'dokumen.pdf',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'dokumen.xlsx',
}

export const sampleFile = (type: string) => sampleFiles[type] ?? 'file.bin'

const shellQuote = (text: string) => `'${text.replace(/'/g, `'\\''`)}'`

const shellPath = (path: string) =>
  path.replace(/\{([^}]+)\}/g, (_, name: string) => `$${name.toUpperCase().replace(/\W/g, '_')}`)

export function operationCurl(baseUrl: string, operation: ApiOperation) {
  const method = operation.method.toUpperCase()
  const url = joinUrl(baseUrl, shellPath(operation.path))
  const lines = [
    method === 'GET' ? `curl -sS "${url}"` : `curl -sS -X ${method} "${url}"`,
    '  -H "Authorization: Bearer $INTEGRATION_KEY"',
  ]
  const type = operation.request_type
  if (type !== null) {
    lines.push(`  -H "Content-Type: ${type}"`)
    if (isJsonType(type)) {
      lines.push(`  -d ${shellQuote(JSON.stringify(operation.request_example ?? {}))}`)
    } else {
      lines.push(`  --data-binary @${sampleFile(type)}`)
    }
  }
  return lines.join(' \\\n')
}

export const prettyJson = (value: unknown) => JSON.stringify(value, null, 2)

export function textParagraphs(text: string) {
  return text
    .split(/\r?\n\s*\r?\n/)
    .map((part) => part.trim())
    .filter(Boolean)
}

export function inlineCode(text: string): TextPart[] {
  const parts: TextPart[] = []
  let last = 0
  for (const match of text.matchAll(/`([^`\n]+)`/g)) {
    if (match.index > last) parts.push({ code: false, text: text.slice(last, match.index) })
    parts.push({ code: true, text: match[1] ?? '' })
    last = match.index + match[0].length
  }
  if (last < text.length) parts.push({ code: false, text: text.slice(last) })
  return parts
}

const isErrorStatus = (status: string) => Number(status) >= 400

export const errorRows = (errors: StatusCodes) =>
  Object.entries(errors)
    .filter(([status]) => isErrorStatus(status))
    .map(([status, codes]) => ({ status, codes: codes ?? [] }))
    .sort((a, b) => Number(a.status) - Number(b.status))

export const otherStatuses = (errors: StatusCodes) =>
  Object.keys(errors)
    .filter((status) => !isErrorStatus(status))
    .sort((a, b) => Number(a) - Number(b))

export const showsBroadcasts = (scopes: readonly string[]) => scopes.includes('notify')

export const curlExample = (baseUrl: string) =>
  [
    `curl -sS -X POST "${baseUrl}/integration/v1/notify/messages" \\`,
    '  -H "Authorization: Bearer $INTEGRATION_KEY" \\',
    '  -H "Content-Type: application/json" \\',
    '  -H "X-Request-Id: batch-000123" \\',
    `  -d '{"messages":[{"id":"event-20261103-000123","cust_id":"W137","title":"Dana masuk","body":"Dana Rp1.000.000 masuk ke rekening Anda","ttl_seconds":3600}]}'`,
  ].join('\n')
