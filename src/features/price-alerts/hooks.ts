import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { priceAlertsApi } from './api'
import type { PriceAlertsConfig } from './types'

export const priceAlertsKeys = {
  all: ['community', 'price-alerts'] as const,
  overview: ['community', 'price-alerts', 'overview'] as const,
}

export function usePriceAlertsOverview() {
  return useQuery({
    queryKey: priceAlertsKeys.overview,
    queryFn: priceAlertsApi.overview,
    staleTime: 15_000,
    refetchInterval: 30_000,
  })
}

export function useSavePriceAlertsConfig() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (config: PriceAlertsConfig) => priceAlertsApi.saveConfig(config),
    onSuccess: (overview) => client.setQueryData(priceAlertsKeys.overview, overview),
  })
}
