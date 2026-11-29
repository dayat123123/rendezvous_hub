import { QueryClient } from '@tanstack/react-query'

import { ApiError } from '@/lib/errors'

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 15_000,
        gcTime: 5 * 60_000,
        refetchOnWindowFocus: true,
        refetchOnReconnect: true,
        retry: (failures, error) => {
          if (error instanceof ApiError && error.status !== undefined && error.status < 500) return false
          return failures < 2
        },
      },
      mutations: { retry: false },
    },
  })
}

type PagedQuery = { state: { data?: { pages: readonly unknown[] } } }

export const loadedMore = (query: PagedQuery) => (query.state.data?.pages.length ?? 0) > 1

export const pollFirstPage =
  (intervalMs: number) =>
  (query: PagedQuery): number | false =>
    loadedMore(query) ? false : intervalMs
