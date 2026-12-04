import { describe, expect, it } from 'vitest'

import {
  HOLIDAY_IMPORT_MAX_ROWS,
  holidayImportPreview,
  holidaySheet,
  holidayYears,
  parseHolidayDay,
  parseHolidayKind,
} from './holiday-import'

describe('parseHolidayDay', () => {
  it('reads Excel dates and the usual text formats', () => {
    expect(parseHolidayDay(new Date(Date.UTC(2026, 11, 25)))).toBe('2026-12-25')
    expect(parseHolidayDay('2026-12-25')).toBe('2026-12-25')
    expect(parseHolidayDay('25/12/2026')).toBe('2026-12-25')
    expect(parseHolidayDay('5-1-2027')).toBe('2027-01-05')
    expect(parseHolidayDay('31.12.2026')).toBe('2026-12-31')
  })

  it('rejects impossible or unclear dates', () => {
    expect(parseHolidayDay('30/02/2027')).toBeNull()
    expect(parseHolidayDay('12/25')).toBeNull()
    expect(parseHolidayDay('besok')).toBeNull()
    expect(parseHolidayDay('')).toBeNull()
  })
})

describe('parseHolidayKind', () => {
  it('accepts Indonesian and English labels', () => {
    expect(parseHolidayKind('Libur nasional')).toBe('national')
    expect(parseHolidayKind(' cuti  bersama ')).toBe('collective_leave')
    expect(parseHolidayKind('Exchange holiday')).toBe('exchange')
    expect(parseHolidayKind('collective_leave')).toBe('collective_leave')
    expect(parseHolidayKind('libur')).toBeNull()
  })
})

describe('holidayImportPreview', () => {
  const existing = [
    { day: '2026-12-25', name: 'Natal', kind: 'national' as const },
    { day: '2026-12-31', name: 'Libur bursa akhir tahun', kind: 'exchange' as const },
  ]

  it('skips the header and marks new, updated, unchanged, duplicate, and invalid rows', () => {
    const preview = holidayImportPreview(
      [
        ['Tanggal', 'Nama hari libur', 'Jenis'],
        ['24/12/2026', 'Cuti bersama Natal', 'Cuti bersama'],
        ['25/12/2026', 'Kelahiran Yesus Kristus', 'Libur nasional'],
        ['31/12/2026', 'Libur bursa akhir tahun', 'Libur bursa'],
        ['24/12/2026', 'Cuti bersama Natal', 'Cuti bersama'],
        ['', '', ''],
        ['01/01/2027', 'Tahun Baru', 'nasional'],
        ['01/01/2027', 'Tahun Baru', 'Libur bursa'],
        ['32/01/2027', 'Salah', 'Libur nasional'],
      ],
      existing,
    )
    expect(preview.counts).toEqual({ new: 1, update: 1, same: 1, duplicate: 1, invalid: 3 })
    expect(preview.rows.find((row) => row.line === 3)?.current).toEqual(existing[0])
    expect(preview.rows.find((row) => row.line === 7)?.problem).toBe('conflict')
    expect(preview.rows.find((row) => row.line === 9)?.problem).toBe('day')
    expect(preview.payload).toEqual([
      { day: '2026-12-24', name: 'Cuti bersama Natal', kind: 'collective_leave' },
      { day: '2026-12-25', name: 'Kelahiran Yesus Kristus', kind: 'national' },
    ])
    expect(preview.tooMany).toBe(false)
  })

  it('flags files over the row limit', () => {
    const rows = Array.from({ length: HOLIDAY_IMPORT_MAX_ROWS + 1 }, (_, index) => [
      `${String((index % 28) + 1).padStart(2, '0')}/01/2027`,
      'Libur',
      'Libur bursa',
    ])
    expect(holidayImportPreview(rows, []).tooMany).toBe(true)
  })
})

describe('holiday files', () => {
  it('lists the years in a file and exports rows that import back', () => {
    expect(holidayYears([['Tanggal'], ['01/01/2027'], ['25/12/2026'], ['salah']])).toEqual([2026, 2027])
    const sheet = holidaySheet(
      [{ day: '2026-12-25', name: 'Natal', kind: 'national' }],
      ['Tanggal', 'Nama hari libur', 'Jenis'],
      () => 'Libur nasional',
    )
    expect(holidayImportPreview(sheet, []).payload).toEqual([
      { day: '2026-12-25', name: 'Natal', kind: 'national' },
    ])
  })
})
