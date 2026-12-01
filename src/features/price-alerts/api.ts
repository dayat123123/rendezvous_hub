import { rpc } from '@/lib/supabase'
import type { Json } from '@/types/database'

import { normalizeOverview } from './logic'
import type { PriceAlertsConfig, PriceAlertsOverview } from './types'

export const priceAlertsApi = {
  overview: async () =>
    normalizeOverview(await rpc<Partial<PriceAlertsOverview> | null>('price_alerts_overview')),
  saveConfig: async (config: PriceAlertsConfig) =>
    normalizeOverview(
      await rpc<Partial<PriceAlertsOverview> | null>('admin_save_price_alerts_config', {
        p_config: config as unknown as Json,
      }),
    ),
}
