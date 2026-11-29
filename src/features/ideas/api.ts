import { rpc } from '@/lib/supabase'
import type { Json } from '@/types/database'

import { normalizeItem, normalizeOverview, normalizePage } from './logic'
import {
  IDEAS_PAGE_SIZE,
  type GapDecision,
  type IdeaItem,
  type IdeasConfig,
  type IdeasFilter,
  type IdeasOverview,
  type IdeasPage,
} from './types'

export const ideasApi = {
  overview: async () => normalizeOverview(await rpc<Partial<IdeasOverview> | null>('ideas_overview')),
  list: async (filter: IdeasFilter, cursor: string | null) =>
    normalizePage(
      await rpc<Partial<IdeasPage> | null>('ideas_list', {
        p_status: filter.status,
        p_stock: filter.stock,
        p_cursor: cursor,
        p_limit: IDEAS_PAGE_SIZE,
      }),
    ),
  cancel: async (postId: string, reason: string) =>
    normalizeItem(await rpc<Partial<IdeaItem>>('ideas_void', { p_post_id: postId, p_reason: reason })),
  reviewGap: async (code: string, date: string, decision: GapDecision) =>
    normalizeOverview(
      await rpc<Partial<IdeasOverview> | null>('ideas_review_gap', {
        p_code: code,
        p_date: date,
        p_decision: decision,
      }),
    ),
  saveConfig: async (config: IdeasConfig) =>
    normalizeOverview(
      await rpc<Partial<IdeasOverview> | null>('admin_save_ideas_config', {
        p_config: config as unknown as Json,
      }),
    ),
}
