import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type * as ApiModule from './api'
import { nasabahApi } from './api'
import { useOnlineUsers } from './hooks'
import type { OnlineUser } from './types'

vi.mock('./api', async (importOriginal) => {
  const actual = await importOriginal<typeof ApiModule>()
  return { ...actual, nasabahApi: { ...actual.nasabahApi, users: vi.fn(), searchUsers: vi.fn() } }
})

const found = Array.from({ length: 45 }, (_, index) => ({ LoginId: `budi${index}` }) as OnlineUser)

function render(initial: { page: number; query: string }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  return renderHook(({ page, query }) => useOnlineUsers(page, query), { wrapper, initialProps: initial })
}

describe('useOnlineUsers', () => {
  beforeEach(() => {
    vi.mocked(nasabahApi.users).mockReset()
    vi.mocked(nasabahApi.searchUsers).mockReset()
  })

  it('pages through search results without asking the gateway again', async () => {
    vi.mocked(nasabahApi.searchUsers).mockResolvedValue({ rows: found, limited: false })
    const { result, rerender } = render({ page: 1, query: 'budi' })

    await waitFor(() => expect(result.current.data?.rows).toHaveLength(30))
    expect(result.current.data).toMatchObject({ page: 1, total: 45, totalPages: 2 })

    rerender({ page: 2, query: 'budi' })
    await waitFor(() => expect(result.current.data?.page).toBe(2))
    expect(result.current.data?.rows.map((row) => row.LoginId)[0]).toBe('budi30')
    expect(result.current.data?.rows).toHaveLength(15)
    expect(nasabahApi.searchUsers).toHaveBeenCalledTimes(1)
    expect(nasabahApi.searchUsers).toHaveBeenCalledWith('budi')
  })

  it('keeps server paging when there is no search', async () => {
    vi.mocked(nasabahApi.users).mockImplementation((page) =>
      Promise.resolve({ rows: [], total: 60, page, perPage: 30, totalPages: 2, limited: false }),
    )
    const { result, rerender } = render({ page: 1, query: '' })
    await waitFor(() => expect(result.current.data?.page).toBe(1))

    rerender({ page: 2, query: '' })
    await waitFor(() => expect(result.current.data?.page).toBe(2))
    expect(vi.mocked(nasabahApi.users).mock.calls).toEqual([
      [1, ''],
      [2, ''],
    ])
    expect(nasabahApi.searchUsers).not.toHaveBeenCalled()
  })
})
