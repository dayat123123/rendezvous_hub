import { describe, expect, it } from 'vitest'

import {
  csadminConfigBlock,
  hoursValue,
  inRange,
  numberSetting,
  placeholders,
  readHours,
  readSessions,
  sessionsValue,
  validClientId,
  validCsadminAudience,
  validCsadminUrl,
  validDay,
  validSessions,
} from './logic'

describe('trading sessions', () => {
  it('reads saved sessions and treats missing days as no session', () => {
    const days = readSessions({
      '5': [
        ['09:00', '11:30'],
        ['14:00', '15:50'],
      ],
      '6': [],
      '7': 'invalid',
    })
    expect(days[5]).toEqual([
      { opens: '09:00', closes: '11:30' },
      { opens: '14:00', closes: '15:50' },
    ])
    expect(days[1]).toEqual([])
    expect(days[7]).toEqual([])
  })

  it('accepts ordered sessions and rejects bad times, overlaps, and more than three', () => {
    expect(validSessions([])).toBe(true)
    expect(
      validSessions([
        { opens: '09:00', closes: '12:00' },
        { opens: '13:30', closes: '15:50' },
      ]),
    ).toBe(true)
    expect(validSessions([{ opens: '9:00', closes: '12:00' }])).toBe(false)
    expect(validSessions([{ opens: '12:00', closes: '09:00' }])).toBe(false)
    expect(
      validSessions([
        { opens: '09:00', closes: '12:00' },
        { opens: '11:00', closes: '15:50' },
      ]),
    ).toBe(false)
    expect(
      validSessions([
        { opens: '08:00', closes: '09:00' },
        { opens: '09:00', closes: '10:00' },
        { opens: '10:00', closes: '11:00' },
        { opens: '11:00', closes: '12:00' },
      ]),
    ).toBe(false)
  })

  it('writes all seven days for the server', () => {
    const value = sessionsValue(readSessions({ '1': [[' 09:00', '12:00 ']] }))
    expect(Object.keys(value)).toEqual(['1', '2', '3', '4', '5', '6', '7'])
    expect(value['1']).toEqual([['09:00', '12:00']])
    expect(value['6']).toEqual([])
  })
})

describe('service hours', () => {
  it('reads saved hours and fills closed days with defaults', () => {
    const days = readHours({ '1': ['08:00', '17:00'], '6': null, '7': 'invalid' })
    expect(days[1]).toEqual({ open: true, opens: '08:00', closes: '17:00' })
    expect(days[6]).toEqual({ open: false, opens: '08:00', closes: '17:00' })
    expect(days[7]?.open).toBe(false)
    expect(Object.keys(readHours(null))).toHaveLength(7)
  })

  it('validates HH:MM ranges and allows closing at 24:00', () => {
    expect(validDay({ open: true, opens: '08:00', closes: '24:00' })).toBe(true)
    expect(validDay({ open: true, opens: '17:00', closes: '08:00' })).toBe(false)
    expect(validDay({ open: true, opens: '24:00', closes: '24:00' })).toBe(false)
    expect(validDay({ open: true, opens: '8:00', closes: '17:00' })).toBe(false)
    expect(validDay({ open: false, opens: 'x', closes: 'y' })).toBe(true)
  })

  it('serialises every weekday', () => {
    const days = readHours({ '1': [' 08:00 ', '17:00'] })
    expect(hoursValue(days)).toEqual({
      '1': ['08:00', '17:00'],
      '2': null,
      '3': null,
      '4': null,
      '5': null,
      '6': null,
      '7': null,
    })
  })
})

describe('placeholders', () => {
  it('lists unique variables across languages', () => {
    expect(placeholders(['Halo {nama}, tiket {nomor_tiket}', 'Hi {nama}'])).toEqual([
      '{nama}',
      '{nomor_tiket}',
    ])
    expect(placeholders(['Tanpa variabel'])).toEqual([])
  })
})

describe('csAdmin integration', () => {
  it('accepts plain http(s) addresses with an optional port and path prefix', () => {
    for (const url of [
      'http://192.168.10.10:8080',
      'https://csadmin.local/csAdmin/',
      'http://host:9001/csAdmin',
    ]) {
      expect(validCsadminUrl(url)).toBe(true)
    }
    for (const url of [
      '',
      '192.168.10.10:8080',
      'ftp://host',
      'http://admin:secret@host',
      'http://host/csAdmin?x=1',
      'http://host/#top',
      'http://ho st',
      `http://host/${'a'.repeat(200)}`,
    ]) {
      expect(validCsadminUrl(url)).toBe(false)
    }
  })

  it('accepts client ids made of letters, digits, dots, dashes, and underscores', () => {
    expect(validClientId('web-cs.prod_1')).toBe(true)
    expect(validClientId('web cs')).toBe(false)
    expect(validClientId('a'.repeat(51))).toBe(false)
    expect(validCsadminAudience('csAdminOD')).toBe(true)
    expect(validCsadminAudience('cs admin')).toBe(false)
    expect(validCsadminAudience('')).toBe(false)
  })

  it('builds the integration block for the CS Admin service config', () => {
    expect(csadminConfigBlock('web-cs', 'csAdmin', 'MCowBQYDK2VwAyEA')).toBe(
      [
        '#INTEGRATION (web CS gateway)',
        'integration {',
        '        client_id       = web-cs',
        '        audience        = csAdmin',
        '        public_key      = MCowBQYDK2VwAyEA',
        '        #DURATION IN MINUTES (1-60)',
        '        duration_token_minutes = 15',
        '}',
      ].join('\n'),
    )
  })
})

describe('number settings', () => {
  const entry = (value: unknown) => ({
    key: 'accounts.max_per_customer',
    value,
    description: null,
    version: 1,
    updated_at: null,
    updated_by: null,
  })

  it('reads whole numbers and falls back for anything else', () => {
    expect(numberSetting([entry(150)], 'accounts.max_per_customer', 200)).toBe(150)
    expect(numberSetting([entry('150')], 'accounts.max_per_customer', 200)).toBe(200)
    expect(numberSetting([], 'accounts.max_per_customer', 200)).toBe(200)
  })

  it('accepts only digits inside the range', () => {
    expect(inRange(' 200 ', 1, 200)).toBe(true)
    expect(inRange('201', 1, 200)).toBe(false)
    expect(inRange('0', 1, 200)).toBe(false)
    expect(inRange('1e2', 1, 200)).toBe(false)
  })
})
