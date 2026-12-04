import { describe, expect, it } from 'vitest'

import {
  holidayNoticeDefaults,
  holidayNoticeProblems,
  holidayNoticeValue,
  readHolidayNotice,
  renderHolidayNotice,
} from './logic'

describe('holiday notice', () => {
  it('reads the saved config and falls back to defaults for missing parts', () => {
    expect(readHolidayNotice(null)).toEqual(holidayNoticeDefaults)
    const config = readHolidayNotice({ enabled: false, push_time: '15:15', title: { id: 'Libur {tanggal}' } })
    expect(config.enabled).toBe(false)
    expect(config.push_time).toBe('15:15')
    expect(config.title).toEqual({ id: 'Libur {tanggal}', en: holidayNoticeDefaults.title.en })
  })

  it('accepts the defaults and flags bad time, length, and unknown placeholders', () => {
    expect(holidayNoticeProblems(holidayNoticeDefaults)).toEqual({})
    expect(
      holidayNoticeProblems({
        ...holidayNoticeDefaults,
        push_time: '25:00',
        title: { id: 'Li', en: 'Holiday {nama}' },
        body: { id: '', en: '{libur}' },
      }),
    ).toEqual({ push_time: 'time', 'title.id': 'length', 'title.en': 'placeholder', 'body.id': 'length' })
  })

  it('renders placeholders and trims the saved value', () => {
    const vars = { libur: 'Natal', tanggal: 'Jumat, 25 Desember 2026', buka: 'Senin, 28 Desember 2026' }
    expect(renderHolidayNotice(holidayNoticeDefaults.title.id, vars)).toBe(
      'Bursa libur Jumat, 25 Desember 2026',
    )
    expect(renderHolidayNotice(holidayNoticeDefaults.body.id, vars)).toBe(
      'Natal. Perdagangan dibuka kembali Senin, 28 Desember 2026.',
    )
    expect(holidayNoticeValue({ ...holidayNoticeDefaults, push_time: ' 16:30 ' }).push_time).toBe('16:30')
  })
})
