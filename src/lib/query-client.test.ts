import { describe, expect, it } from 'vitest'

import { loadedMore, pollFirstPage } from './query-client'

const query = (pages?: unknown[]) => ({ state: { data: pages ? { pages } : undefined } })

describe('pollFirstPage', () => {
  it('polls while only the first page is loaded', () => {
    const interval = pollFirstPage(60_000)
    expect(interval(query())).toBe(60_000)
    expect(interval(query([[]]))).toBe(60_000)
  })

  it('stops polling once more pages are loaded so they are not all refetched', () => {
    expect(pollFirstPage(30_000)(query([[], []]))).toBe(false)
    expect(loadedMore(query([[], [], []]))).toBe(true)
    expect(loadedMore(query([[]]))).toBe(false)
  })
})
