import { describe, expect, it } from 'vitest'

import {
  broadcastTitle,
  dailySeries,
  deliveryRatio,
  errorRows,
  otherStatuses,
  groupByTag,
  inlineCode,
  isJsonType,
  isKeyScope,
  joinUrl,
  operationCurl,
  researchEndpoints,
  researchExamples,
  hasActiveBroadcast,
  keyDailySeries,
  keyProblems,
  marketEndpoints,
  marketExamples,
  parseCidrs,
  textParagraphs,
  toggleScope,
  validCidr,
} from './logic'
import type { ApiOperation, IntegrationBroadcast, KeyDraft } from './types'

const draft = (overrides: Partial<KeyDraft> = {}): KeyDraft => ({
  name: 'Sistem notifikasi produksi',
  scopes: ['notify'],
  official_account_id: null,
  allowed_cidrs: [],
  rate_limit_per_minute: 600,
  enabled: true,
  ...overrides,
})

describe('validCidr', () => {
  it('accepts IPv4 and IPv6 addresses with or without a prefix', () => {
    expect(validCidr('203.0.113.7')).toBe(true)
    expect(validCidr('10.20.0.0/16')).toBe(true)
    expect(validCidr('2001:db8::/32')).toBe(true)
    expect(validCidr('::1')).toBe(true)
  })

  it('rejects malformed addresses and prefixes', () => {
    expect(validCidr('10.20.0.256')).toBe(false)
    expect(validCidr('10.20.0.0/33')).toBe(false)
    expect(validCidr('10.20/16')).toBe(false)
    expect(validCidr('2001:db8::1::2')).toBe(false)
    expect(validCidr('server.local')).toBe(false)
    expect(validCidr('10.0.0.0/8/1')).toBe(false)
  })
})

describe('parseCidrs', () => {
  it('splits on lines, commas and spaces and drops duplicates', () => {
    expect(parseCidrs('10.20.0.0/16\n203.0.113.7, 203.0.113.7  \n\n')).toEqual([
      '10.20.0.0/16',
      '203.0.113.7',
    ])
  })
})

describe('keyProblems', () => {
  it('accepts a complete notify key', () => {
    expect(keyProblems(draft())).toEqual({})
  })

  it('flags each invalid field', () => {
    expect(
      keyProblems(
        draft({
          name: 'ab',
          scopes: [],
          rate_limit_per_minute: 0,
          allowed_cidrs: ['10.0.0.0/40'],
        }),
      ),
    ).toEqual({ name: 'length', scopes: 'required', rate: 'range', cidrs: 'invalid' })
    expect(keyProblems(draft({ name: '   ' })).name).toBe('required')
    expect(keyProblems(draft({ rate_limit_per_minute: 1.5 })).rate).toBe('range')
    expect(keyProblems(draft({ rate_limit_per_minute: 100_001 })).rate).toBe('range')
  })

  it('requires an official account for bot posts and caps the address list', () => {
    expect(keyProblems(draft({ scopes: ['bot_post'] })).official).toBe('required')
    expect(keyProblems(draft({ scopes: ['bot_post'], official_account_id: 'acc-1' }))).toEqual({})
    const many = Array.from({ length: 21 }, (_, i) => `10.0.0.${i}`)
    expect(keyProblems(draft({ allowed_cidrs: many })).cidrs).toBe('tooMany')
  })

  it('rejects mass notifications without the notify scope', () => {
    expect(keyProblems(draft({ scopes: ['notify_broadcast'] })).scopes).toBe('invalid')
    expect(keyProblems(draft({ scopes: ['notify', 'notify_broadcast'] }))).toEqual({})
  })
})

describe('toggleScope', () => {
  it('keeps scopes ordered and unique', () => {
    expect(toggleScope(['bot_post'], 'notify', true)).toEqual(['notify', 'bot_post'])
    expect(toggleScope(['notify', 'bot_post'], 'notify', false)).toEqual(['bot_post'])
    expect(toggleScope(['notify'], 'notify', true)).toEqual(['notify'])
  })

  it('turns on notify together with mass notifications', () => {
    expect(toggleScope([], 'notify_broadcast', true)).toEqual(['notify', 'notify_broadcast'])
    expect(toggleScope(['bot_post'], 'notify_broadcast', true)).toEqual([
      'notify',
      'notify_broadcast',
      'bot_post',
    ])
  })

  it('drops mass notifications when notify is turned off', () => {
    expect(toggleScope(['notify', 'notify_broadcast', 'bot_post'], 'notify', false)).toEqual(['bot_post'])
    expect(toggleScope(['notify', 'notify_broadcast'], 'notify_broadcast', false)).toEqual(['notify'])
  })

  it('keeps the research scope independent of the others', () => {
    expect(toggleScope(['notify'], 'research', true)).toEqual(['notify', 'research'])
    expect(toggleScope(['research', 'health_read'], 'research', false)).toEqual(['health_read'])
  })

  it('keeps the daily price scope independent and last in order', () => {
    expect(toggleScope(['research'], 'market_data', true)).toEqual(['research', 'market_data'])
    expect(toggleScope(['notify', 'market_data'], 'notify', false)).toEqual(['market_data'])
  })
})

describe('marketExamples', () => {
  it('builds the daily price endpoint and copyable JSON commands', () => {
    expect(marketEndpoints('https://api.olt.test')).toEqual({
      prices: 'https://api.olt.test/integration/v1/market/daily-prices',
    })
    const examples = marketExamples('https://api.olt.test', 'oik_abc')
    const args =
      '-sS -X POST "https://api.olt.test/integration/v1/market/daily-prices" -H "Authorization: Bearer oik_abc" -H "Content-Type: application/json"'
    expect(examples.shell).toBe(
      `curl ${args} -d '{"prices":[{"code":"BBCA","date":"2026-11-27","open":9950,"high":10050,"low":9900,"close":10000,"volume":12345600,"suspended":false,"special_board":false}]}'`,
    )
    expect(examples.powershell).toBe(`curl.exe ${args} --data-binary "@prices.json"`)
    expect(JSON.parse(examples.body)).toEqual({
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
    })
    expect(marketExamples('https://api.olt.test').shell).toContain('Bearer <API_KEY>')
  })
})

describe('researchExamples', () => {
  it('builds the send and status endpoints and copyable upload commands', () => {
    expect(researchEndpoints('https://api.olt.test')).toEqual({
      submit: 'https://api.olt.test/integration/v1/research',
      status: 'https://api.olt.test/integration/v1/research/{id}',
    })
    const args =
      '-sS -X POST "https://api.olt.test/integration/v1/research" -H "Authorization: Bearer oik_abc" -H "Content-Type: application/zip"'
    expect(researchExamples('https://api.olt.test', 'oik_abc')).toEqual({
      shell: `curl ${args} --data-binary @instance.zip`,
      powershell: `curl.exe ${args} --data-binary "@instance.zip"`,
    })
    expect(researchExamples('https://api.olt.test').shell).toContain('Bearer <API_KEY>')
  })
})

describe('broadcastTitle', () => {
  it('reads plain and localized titles with a fallback language', () => {
    expect(broadcastTitle(' Promo akhir tahun ', 'en')).toBe('Promo akhir tahun')
    expect(broadcastTitle({ id: 'Pasar tutup', en: 'Market closed' }, 'en')).toBe('Market closed')
    expect(broadcastTitle({ id: 'Pasar tutup' }, 'en')).toBe('Pasar tutup')
    expect(broadcastTitle({ en: 'Market closed' }, 'id')).toBe('Market closed')
    expect(broadcastTitle({}, 'id')).toBe('')
    expect(broadcastTitle(null, 'id')).toBe('')
  })
})

describe('hasActiveBroadcast', () => {
  const broadcast = (status: IntegrationBroadcast['status']) => ({ status }) as IntegrationBroadcast

  it('is true only while a broadcast is queued or sending', () => {
    expect(hasActiveBroadcast([broadcast('done'), broadcast('failed')])).toBe(false)
    expect(hasActiveBroadcast([broadcast('done'), broadcast('sending')])).toBe(true)
    expect(hasActiveBroadcast([broadcast('queued')])).toBe(true)
    expect(hasActiveBroadcast([])).toBe(false)
  })
})

describe('dailySeries', () => {
  it('fills missing days with zeros for a continuous chart', () => {
    const series = dailySeries(
      [{ day: '2026-11-02', received: 4, queued: 3, no_recipient: 1, posts: 0 }],
      '2026-11-01',
      3,
    )
    expect(series.map((row) => [row.day, row.received])).toEqual([
      ['2026-11-01', 0],
      ['2026-11-02', 4],
      ['2026-11-03', 0],
    ])
  })
})

describe('keyDailySeries', () => {
  it('maps the rows of one key onto the same continuous days as the totals', () => {
    const row = {
      day: '2026-11-02',
      received: 5,
      queued: 4,
      devices: 7,
      no_recipient: 1,
      duplicate: 0,
      invalid: 0,
      posts: 2,
      posts_rejected: 0,
    }
    expect(keyDailySeries([row], '2026-11-01', 2)).toEqual([
      { day: '2026-11-01', received: 0, queued: 0, no_recipient: 0, posts: 0 },
      { day: '2026-11-02', received: 5, queued: 4, no_recipient: 1, posts: 2 },
    ])
  })
})

describe('deliveryRatio', () => {
  it('is null without deliveries', () => {
    expect(deliveryRatio(0, 0)).toBeNull()
    expect(deliveryRatio(3, 1)).toBe(0.75)
  })
})

const operation = (overrides: Partial<ApiOperation> = {}): ApiOperation => ({
  id: 'marketDailyPrices',
  method: 'POST',
  path: '/integration/v1/market/daily-prices',
  tag: 'Harga harian',
  scope: 'market_data',
  summary: 'Kirim harga harian',
  description: '',
  request_type: 'application/json',
  request_example: { prices: [{ code: 'BBCA', close: 10000 }] },
  response_example: { accepted: 1 },
  errors: {},
  guide: 'docs/integration/harga-pasar.md',
  ...overrides,
})

describe('joinUrl', () => {
  it('joins a base URL and a path with exactly one slash', () => {
    expect(joinUrl('https://api.olt.test', '/integration/v1/system/health')).toBe(
      'https://api.olt.test/integration/v1/system/health',
    )
    expect(joinUrl('https://api.olt.test/', '/integration/v1/research')).toBe(
      'https://api.olt.test/integration/v1/research',
    )
    expect(joinUrl('http://localhost:8000//', 'integration/v1/research')).toBe(
      'http://localhost:8000/integration/v1/research',
    )
  })
})

describe('groupByTag', () => {
  it('groups operations by tag in the order the tags first appear', () => {
    const groups = groupByTag([
      operation({ id: 'a', tag: 'Riset' }),
      operation({ id: 'b', tag: 'Kesehatan sistem' }),
      operation({ id: 'c', tag: 'Riset' }),
    ])
    expect(groups.map((group) => [group.tag, group.operations.map((item) => item.id)])).toEqual([
      ['Riset', ['a', 'c']],
      ['Kesehatan sistem', ['b']],
    ])
    expect(groupByTag([])).toEqual([])
  })
})

describe('operationCurl', () => {
  it('sends a JSON body inline with the key from the environment', () => {
    expect(operationCurl('https://api.olt.test/', operation())).toBe(
      [
        'curl -sS -X POST "https://api.olt.test/integration/v1/market/daily-prices" \\',
        '  -H "Authorization: Bearer $INTEGRATION_KEY" \\',
        '  -H "Content-Type: application/json" \\',
        `  -d '{"prices":[{"code":"BBCA","close":10000}]}'`,
      ].join('\n'),
    )
  })

  it('escapes single quotes in the JSON body for the shell', () => {
    const curl = operationCurl('https://api.olt.test', operation({ request_example: { body: "Jum'at" } }))
    expect(curl).toContain(`-d '{"body":"Jum'\\''at"}'`)
  })

  it('uploads binary bodies from a file and turns path parameters into shell variables', () => {
    expect(
      operationCurl(
        'https://api.olt.test',
        operation({
          path: '/integration/v1/research/{id}/documents',
          request_type: 'application/pdf',
          request_example: null,
        }),
      ),
    ).toBe(
      [
        'curl -sS -X POST "https://api.olt.test/integration/v1/research/$ID/documents" \\',
        '  -H "Authorization: Bearer $INTEGRATION_KEY" \\',
        '  -H "Content-Type: application/pdf" \\',
        '  --data-binary @dokumen.pdf',
      ].join('\n'),
    )
    expect(operationCurl('https://api.olt.test', operation({ request_type: 'application/zip' }))).toContain(
      '--data-binary @instance.zip',
    )
    expect(
      operationCurl('https://api.olt.test', operation({ request_type: 'application/octet-stream' })),
    ).toContain('--data-binary @file.bin')
  })

  it('omits the method and body for a GET', () => {
    expect(
      operationCurl(
        'https://api.olt.test',
        operation({ method: 'get', path: '/integration/v1/system/health', request_type: null }),
      ),
    ).toBe(
      [
        'curl -sS "https://api.olt.test/integration/v1/system/health" \\',
        '  -H "Authorization: Bearer $INTEGRATION_KEY"',
      ].join('\n'),
    )
  })
})

describe('isJsonType and isKeyScope', () => {
  it('recognises JSON media types and known scopes', () => {
    expect(isJsonType('application/json')).toBe(true)
    expect(isJsonType('application/problem+json')).toBe(true)
    expect(isJsonType('application/zip')).toBe(false)
    expect(isJsonType(null)).toBe(false)
    expect(isKeyScope('market_data')).toBe(true)
    expect(isKeyScope('admin')).toBe(false)
  })
})

describe('description text', () => {
  it('splits paragraphs on blank lines and keeps single line breaks', () => {
    expect(textParagraphs('Baris satu\nbaris dua.\n\n  Paragraf kedua.  \n\n\n')).toEqual([
      'Baris satu\nbaris dua.',
      'Paragraf kedua.',
    ])
  })

  it('marks backtick spans as code and leaves unbalanced backticks as text', () => {
    expect(inlineCode('Batas `integration.bot_posts_per_hour` per key')).toEqual([
      { code: false, text: 'Batas ' },
      { code: true, text: 'integration.bot_posts_per_hour' },
      { code: false, text: ' per key' },
    ])
    expect(inlineCode('`stale` true')).toEqual([
      { code: true, text: 'stale' },
      { code: false, text: ' true' },
    ])
    expect(inlineCode('tanda ` sendiri')).toEqual([{ code: false, text: 'tanda ` sendiri' }])
  })
})

describe('errorRows', () => {
  it('orders error statuses numerically', () => {
    expect(errorRows({ '503': ['busy'], '400': ['invalid_json', 'invalid_batch'], '404': ['x'] })).toEqual([
      { status: '400', codes: ['invalid_json', 'invalid_batch'] },
      { status: '404', codes: ['x'] },
      { status: '503', codes: ['busy'] },
    ])
  })

  it('keeps non-error statuses such as 304 out of the error table', () => {
    const errors = { '401': ['missing_key'], '304': [], '202': [] }
    expect(errorRows(errors)).toEqual([{ status: '401', codes: ['missing_key'] }])
    expect(otherStatuses(errors)).toEqual(['202', '304'])
  })
})
