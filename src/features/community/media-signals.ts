import type { MediaReview, MediaSignalKind, MediaSignalMatch, MediaSignals } from './types'

export const mediaSignalKinds = [
  'text',
  'qr',
  'duplicate',
  'blocklisted',
] as const satisfies readonly MediaSignalKind[]

export const isSignalKind = (value: string): value is MediaSignalKind =>
  (mediaSignalKinds as readonly string[]).includes(value)

export const isSignalHold = (review: Pick<MediaReview, 'category'>) => isSignalKind(review.category)

const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []

const text = (value: unknown) => (typeof value === 'string' ? value : '')

const count = (value: unknown) => {
  const number = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(number) ? number : 0
}

const record = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null

export function mediaSignals(raw: unknown): MediaSignals {
  const source = record(raw)
  if (!source) return {}
  const signals: MediaSignals = {}
  const ocr = record(source.text)
  if (ocr) {
    signals.text = {
      excerpt: text(ocr.excerpt),
      action: text(ocr.action),
      categories: strings(ocr.categories),
    }
  }
  if (Array.isArray(source.qr)) {
    const codes = source.qr.flatMap((item) => {
      const code = record(item)
      return code
        ? [{ payload: text(code.payload), action: text(code.action), categories: strings(code.categories) }]
        : []
    })
    if (codes.length > 0) signals.qr = codes
  }
  const duplicate = record(source.duplicate)
  if (duplicate) signals.duplicate = { accounts: count(duplicate.accounts), hours: count(duplicate.hours) }
  const blocklist = record(source.blocklist)
  if (blocklist) {
    const id = blocklist.review_id
    signals.blocklist = { review_id: typeof id === 'number' && Number.isFinite(id) ? id : null }
  }
  return signals
}

export const qrFlagged = (code: MediaSignalMatch) =>
  (code.action !== '' && code.action !== 'allow') || code.categories.length > 0

export function signalReasons(category: string, signals: MediaSignals): MediaSignalKind[] {
  const found: MediaSignalKind[] = []
  if (signals.blocklist) found.push('blocklisted')
  if (signals.qr?.some(qrFlagged)) found.push('qr')
  if (signals.text) found.push('text')
  if (signals.duplicate) found.push('duplicate')
  if (!isSignalKind(category)) return found
  return [category, ...found.filter((kind) => kind !== category)]
}

export const hasSignals = (signals: MediaSignals) => Object.keys(signals).length > 0
