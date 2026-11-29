import { describe, expect, it } from 'vitest'

import { hasSignals, isSignalHold, mediaSignals, qrFlagged, signalReasons } from './media-signals'

describe('media signals', () => {
  it('tells signal holds apart from NSFW holds', () => {
    expect(isSignalHold({ category: 'text' })).toBe(true)
    expect(isSignalHold({ category: 'blocklisted' })).toBe(true)
    expect(isSignalHold({ category: 'porn' })).toBe(false)
  })

  it('normalizes partial or malformed signals', () => {
    expect(mediaSignals(null)).toEqual({})
    expect(hasSignals(mediaSignals(null))).toBe(false)
    expect(
      mediaSignals({
        text: { excerpt: 'WA 0812', action: 'hold' },
        qr: [{ payload: 'https://bit.ly/x', action: 'hold', categories: ['shortener', 3] }, 'bad'],
        duplicate: { accounts: '4', hours: 24 },
        blocklist: { review_id: null },
      }),
    ).toEqual({
      text: { excerpt: 'WA 0812', action: 'hold', categories: [] },
      qr: [{ payload: 'https://bit.ly/x', action: 'hold', categories: ['shortener'] }],
      duplicate: { accounts: 4, hours: 24 },
      blocklist: { review_id: null },
    })
    expect(mediaSignals({ qr: [] })).toEqual({})
  })

  it('flags a QR code only when the policy matched it', () => {
    expect(qrFlagged({ action: 'allow', categories: [] })).toBe(false)
    expect(qrFlagged({ action: 'allow', categories: ['other_link'] })).toBe(true)
    expect(qrFlagged({ action: 'block', categories: [] })).toBe(true)
  })

  it('puts the hold category first and adds the other matched reasons', () => {
    const signals = mediaSignals({
      text: { excerpt: 'gabung grup vip', action: 'hold', categories: ['promotion'] },
      qr: [{ payload: 'halo', action: 'allow', categories: [] }],
      duplicate: { accounts: 3, hours: 24 },
    })
    expect(signalReasons('duplicate', signals)).toEqual(['duplicate', 'text'])
    expect(signalReasons('porn', signals)).toEqual(['text', 'duplicate'])
    expect(signalReasons('blocklisted', {})).toEqual(['blocklisted'])
  })
})
