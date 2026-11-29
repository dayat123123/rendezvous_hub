import { describe, expect, it } from 'vitest'

import { formatNumber, formatPercent, numberFormat } from './time'

describe('numberFormat', () => {
  it('reuses one formatter per locale and options', () => {
    expect(numberFormat({ maximumFractionDigits: 1 })).toBe(numberFormat({ maximumFractionDigits: 1 }))
    expect(numberFormat({ maximumFractionDigits: 1 })).not.toBe(numberFormat({ maximumFractionDigits: 2 }))
    expect(numberFormat({}, 'en-US')).not.toBe(numberFormat({}, 'id-ID'))
    expect(numberFormat({ maximumFractionDigits: undefined })).toBe(numberFormat())
  })

  it('formats like a fresh Intl.NumberFormat', () => {
    expect(formatNumber(1234.56, 1)).toBe(
      new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 }).format(1234.56),
    )
    expect(formatPercent(0.05)).toBe(
      new Intl.NumberFormat('id-ID', { style: 'percent', maximumFractionDigits: 1 }).format(0.05),
    )
  })
})
