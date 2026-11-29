import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { ideasApi } from './api'
import type { GapDecision, IdeasConfig, IdeasFilter } from './types'

export const ideasKeys = {
  all: ['community', 'ideas'] as const,
  overview: ['community', 'ideas', 'overview'] as const,
  lists: ['community', 'ideas', 'list'] as const,
  list: (filter: IdeasFilter) => ['community', 'ideas', 'list', filter.status, filter.stock] as const,
}

export function useIdeasOverview() {
  return useQuery({
    queryKey: ideasKeys.overview,
    queryFn: ideasApi.overview,
    staleTime: 15_000,
    refetchInterval: 60_000,
  })
}

export function useIdeas(filter: IdeasFilter) {
  return useInfiniteQuery({
    queryKey: ideasKeys.list(filter),
    queryFn: ({ pageParam }) => ideasApi.list(filter, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.next_cursor,
    placeholderData: (previous) => previous,
    staleTime: 15_000,
  })
}

export function useCancelIdea() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ postId, reason }: { postId: string; reason: string }) => ideasApi.cancel(postId, reason),
    onSettled: () => void client.invalidateQueries({ queryKey: ideasKeys.all }),
  })
}

export function useReviewGap() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ code, date, decision }: { code: string; date: string; decision: GapDecision }) =>
      ideasApi.reviewGap(code, date, decision),
    onSuccess: (overview) => {
      client.setQueryData(ideasKeys.overview, overview)
      void client.invalidateQueries({ queryKey: ideasKeys.lists })
    },
    onError: () => void client.invalidateQueries({ queryKey: ideasKeys.overview }),
  })
}

export function useSaveIdeasConfig() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (config: IdeasConfig) => ideasApi.saveConfig(config),
    onSuccess: (overview) => client.setQueryData(ideasKeys.overview, overview),
  })
}
