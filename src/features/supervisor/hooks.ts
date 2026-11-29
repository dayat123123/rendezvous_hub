import { useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query'
import { useEffect } from 'react'

import { realtime, useLivePollInterval, type QueueEvent } from '@/lib/realtime'
import { createRefetchThrottle } from '@/lib/throttle'

import { supervisorApi } from './api'
import type { SupervisorOverview } from './types'

export const supervisorKeys = { overview: ['supervisor', 'overview'] as const }

export const OVERVIEW_THROTTLE_MS = 3_000

export const changesOverview = (event: QueueEvent) => event.type !== 'message'

export function useSupervisorRealtime(enabled: boolean) {
  const client = useQueryClient()
  useEffect(() => {
    if (!enabled) return
    const overview = createRefetchThrottle(
      () => void client.invalidateQueries({ queryKey: supervisorKeys.overview }),
      OVERVIEW_THROTTLE_MS,
    )
    const stop = realtime.subscribe((event) => {
      if (changesOverview(event)) overview.request(1_000)
    })
    return () => {
      stop()
      overview.stop()
    }
  }, [client, enabled])
}

export function useSupervisorOverview(enabled: boolean): UseQueryResult<SupervisorOverview>
export function useSupervisorOverview<T>(
  enabled: boolean,
  select: (overview: SupervisorOverview) => T,
): UseQueryResult<T>
export function useSupervisorOverview<T>(enabled: boolean, select?: (overview: SupervisorOverview) => T) {
  const refetchInterval = useLivePollInterval()
  return useQuery({
    queryKey: supervisorKeys.overview,
    queryFn: supervisorApi.overview,
    enabled,
    refetchInterval,
    refetchOnWindowFocus: false,
    placeholderData: (previous: SupervisorOverview | undefined) => previous,
    select,
  })
}
