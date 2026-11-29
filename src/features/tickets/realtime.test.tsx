import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { realtime, type QueueEvent } from '@/lib/realtime'
import { ticketFixture } from '@/test/fixtures'

import {
  LISTS_THROTTLE_MS,
  PREVIEW_REFRESH_MS,
  ticketFeedActive,
  ticketKeys,
  useTicketRealtime,
} from './hooks'
import { emptyLists, type TicketLists } from './types'

let emit: (event: QueueEvent) => void = () => undefined

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const ticket = ticketFixture({ id: 't1', status: 'claimed', is_mine: true, unread_count: 0 })
  client.setQueryData<TicketLists>(ticketKeys.lists, { ...emptyLists, mine: [ticket] })
  client.setQueryData(ticketKeys.detail('t1'), ticket)
  const invalidate = vi.spyOn(client, 'invalidateQueries').mockResolvedValue()
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  const hook = renderHook(() => useTicketRealtime('a1', true, false), { wrapper })
  const listRefreshes = () =>
    invalidate.mock.calls.filter(([filters]) => filters?.queryKey === ticketKeys.lists).length
  return { client, invalidate, listRefreshes, ...hook }
}

describe('useTicketRealtime', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.spyOn(realtime, 'subscribe').mockImplementation((listener) => {
      emit = listener
      return () => undefined
    })
  })
  afterEach(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it('patches unread counts for customer messages instead of refetching the lists right away', () => {
    const { client, invalidate, listRefreshes } = setup()

    act(() => {
      for (let index = 0; index < 5; index += 1)
        emit({ type: 'message', ticketId: 't1', messageId: `m${index}` })
    })

    expect(client.getQueryData<TicketLists>(ticketKeys.lists)?.mine[0]?.unread_count).toBe(5)
    expect(client.getQueryData<{ unread_count: number }>(ticketKeys.detail('t1'))?.unread_count).toBe(5)
    expect(invalidate).not.toHaveBeenCalled()

    act(() => void vi.advanceTimersByTime(PREVIEW_REFRESH_MS))
    expect(listRefreshes()).toBe(1)
  })

  it('refetches the lists at most once per window for a burst of ticket changes', () => {
    const { listRefreshes } = setup()

    act(() => {
      emit({ type: 'ticket', event: 'ticket_opened', ticketId: 'n1' })
      vi.advanceTimersByTime(300)
    })
    expect(listRefreshes()).toBe(1)

    act(() => {
      for (let index = 0; index < 10; index += 1) {
        emit({ type: 'ticket', event: 'ticket_opened', ticketId: `n${index}` })
        vi.advanceTimersByTime(100)
      }
    })
    expect(listRefreshes()).toBe(1)

    act(() => void vi.advanceTimersByTime(LISTS_THROTTLE_MS))
    expect(listRefreshes()).toBe(2)
  })

  it('tells room channels that the queue feed already covers ticket changes', () => {
    const { unmount } = setup()
    expect(ticketFeedActive()).toBe(true)
    unmount()
    expect(ticketFeedActive()).toBe(false)
  })
})
