import {
  createRootRouteWithContext,
  createRoute,
  createRouter,
  lazyRouteComponent,
  redirect,
} from '@tanstack/react-router'

import {
  communityTabs,
  moderationQueues,
  stockCodePattern,
  type CommunityTab,
  type ModerationQueue,
} from '@/features/community/types'
import { policyTabs, type PolicyTab } from '@/features/content-policy/types'
import { caseStates, type CaseState } from '@/features/compliance/types'
import { isContentTab, type ContentTab } from '@/features/content/types'
import { isFeaturesCampaignsTab, type FeaturesCampaignsTab } from '@/features/features-campaigns/types'
import { isSettingsSection, type SettingsSection } from '@/features/settings/types'
import { healthTabs, systemTabs, type SystemTab } from '@/features/system/types'
import { tradeShareTabs, type TradeShareTab } from '@/features/trade-share/types'
import {
  canManageContent,
  canManageFeatures,
  canOpenCommunity,
  canOpenTradeShare,
  canViewTickets,
  hasCommunityAccess,
  hasNasabah,
  isCompliance,
  isSuperAdmin,
  type AgentProfile,
} from '@/features/presence/types'
import { loadStrings, withStrings } from '@/i18n'
import { appEnv } from '@/lib/supabase'

import { Home, NoAccess } from './home'
import { Shell } from './shell'

type RouterContext = { agent: AgentProfile }

const superAdminOnly = ({ context }: { context: RouterContext }) => {
  if (!isSuperAdmin(context.agent)) throw redirect({ to: '/' })
}

const movedFeaturesTab = (tab: unknown): 'features' | 'filters' | null =>
  tab === 'features' ? 'features' : tab === 'stream' ? 'filters' : null

const featuresOnly = ({ context }: { context: RouterContext }) => {
  if (!canManageFeatures(context.agent)) throw redirect({ to: '/' })
}

const contentOnly = ({ context }: { context: RouterContext }) => {
  if (!canManageContent(context.agent)) throw redirect({ to: '/' })
}

const complianceOnly = ({ context }: { context: RouterContext }) => {
  if (!isCompliance(context.agent)) throw redirect({ to: '/' })
}

const text = (value: unknown) => (typeof value === 'string' && value !== '' ? value : undefined)

const rootRoute = createRootRouteWithContext<RouterContext>()({
  component: Shell,
  notFoundComponent: NoAccess,
})

const homeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  beforeLoad: ({ context }) => {
    if (canViewTickets(context.agent)) return
    if (isCompliance(context.agent)) throw redirect({ to: '/compliance' })
    if (hasNasabah(context.agent)) throw redirect({ to: '/nasabah' })
    if (hasCommunityAccess(context.agent)) throw redirect({ to: '/community' })
    if (canManageFeatures(context.agent)) throw redirect({ to: '/features' })
    if (canManageContent(context.agent)) throw redirect({ to: '/content' })
    if (canOpenTradeShare(context.agent)) throw redirect({ to: '/trade-share' })
  },
  loader: () => loadStrings('labels', 'replies', 'help'),
  component: Home,
})

const dashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/dashboard',
  beforeLoad: superAdminOnly,
  component: lazyRouteComponent(
    () => import('@/features/supervisor/components/dashboard-page'),
    'DashboardPage',
  ),
})

const analyticsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/analytics',
  beforeLoad: ({ context }) => {
    superAdminOnly({ context })
    throw redirect({ to: '/community', search: { tab: 'analytics' }, replace: true })
  },
})

const reportsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/reports',
  beforeLoad: superAdminOnly,
  component: lazyRouteComponent(
    withStrings(() => import('@/features/reports/components/reports-page'), 'labels', 'help'),
    'ReportsPage',
  ),
})

const settingsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/settings',
  beforeLoad: superAdminOnly,
  validateSearch: (search: Record<string, unknown>): { section?: SettingsSection; tab?: SystemTab } => {
    const tab = text(search.tab)
    return {
      section: isSettingsSection(search.section) ? search.section : undefined,
      ...(systemTabs.includes(tab as SystemTab) ? { tab: tab as SystemTab } : {}),
    }
  },
  component: lazyRouteComponent(
    withStrings(
      () => import('@/features/settings/components/settings-page'),
      'platform',
      'labels',
      'help',
      'system',
    ),
    'SettingsPage',
  ),
})

const featuresCampaignsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/features',
  validateSearch: (search: Record<string, unknown>): { tab?: FeaturesCampaignsTab } =>
    isFeaturesCampaignsTab(search.tab) ? { tab: search.tab } : {},
  beforeLoad: ({ context, search }) => {
    featuresOnly({ context })
    const moved = movedFeaturesTab(search.tab)
    if (moved) throw redirect({ to: '/community', search: { tab: moved }, replace: true })
  },
  component: lazyRouteComponent(
    withStrings(
      () => import('@/features/features-campaigns/components/features-campaigns-page'),
      'platform',
      'bilingual',
    ),
    'FeaturesCampaignsPage',
  ),
})

const contentRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/content',
  beforeLoad: contentOnly,
  validateSearch: (search: Record<string, unknown>): { tab?: ContentTab } =>
    isContentTab(search.tab) ? { tab: search.tab } : {},
  component: lazyRouteComponent(
    withStrings(() => import('@/features/content/components/content-page'), 'help'),
    'ContentPage',
  ),
})

const legacyAppRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/app',
  validateSearch: (search: Record<string, unknown>): { tab?: string } => ({ tab: text(search.tab) }),
  beforeLoad: ({ context, search }) => {
    superAdminOnly({ context })
    if (search.tab === 'connection') throw redirect({ to: '/settings', replace: true })
    const moved = movedFeaturesTab(search.tab)
    if (moved) throw redirect({ to: '/community', search: { tab: moved }, replace: true })
    throw redirect({ to: '/features', replace: true })
  },
})

const complianceRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/compliance',
  beforeLoad: complianceOnly,
  component: lazyRouteComponent(
    () => import('@/features/compliance/components/overview-page'),
    'ComplianceOverviewPage',
  ),
})

const complianceCasesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/compliance/cases',
  beforeLoad: complianceOnly,
  validateSearch: (search: Record<string, unknown>): { case?: string; state?: CaseState } => {
    const state = text(search.state)
    return {
      case: text(search.case),
      state: caseStates.includes(state as CaseState) ? (state as CaseState) : undefined,
    }
  },
  component: lazyRouteComponent(
    () => import('@/features/compliance/components/cases-page'),
    'ComplianceCasesPage',
  ),
})

const complianceAuditRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/compliance/audit',
  beforeLoad: complianceOnly,
  validateSearch: (search: Record<string, unknown>): { action?: string } => ({ action: text(search.action) }),
  component: lazyRouteComponent(
    () => import('@/features/compliance/components/audit-page'),
    'ComplianceAuditPage',
  ),
})

const compliancePolicyRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/compliance/policy',
  beforeLoad: complianceOnly,
  component: lazyRouteComponent(
    () => import('@/features/compliance/components/policy-page'),
    'CompliancePolicyPage',
  ),
})

const complianceWordsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/compliance/words',
  beforeLoad: () => {
    throw redirect({ to: '/compliance/content', search: { tab: 'words' } })
  },
})

const complianceContentRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/compliance/content',
  beforeLoad: complianceOnly,
  validateSearch: (search: Record<string, unknown>): { tab?: PolicyTab } => {
    const tab = text(search.tab)
    return policyTabs.includes(tab as PolicyTab) ? { tab: tab as PolicyTab } : {}
  },
  component: lazyRouteComponent(
    withStrings(
      () => import('@/features/content-policy/components/content-policy-page'),
      'policy',
      'account',
    ),
    'ContentPolicyPage',
  ),
})

const complianceLegalRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/compliance/legal',
  beforeLoad: complianceOnly,
  component: lazyRouteComponent(
    withStrings(() => import('@/features/legal/components/legal-page'), 'moderation', 'bilingual'),
    'LegalPage',
  ),
})

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const complianceEvidenceRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/compliance/evidence',
  beforeLoad: ({ context }) => {
    if (!isCompliance(context.agent) && !isSuperAdmin(context.agent)) throw redirect({ to: '/' })
  },
  validateSearch: (search: Record<string, unknown>): { id?: string } => {
    const id = text(search.id)
    return id && uuidPattern.test(id) ? { id } : {}
  },
  component: lazyRouteComponent(
    withStrings(() => import('@/features/compliance/evidence/components/evidence-page'), 'evidence'),
    'EvidencePage',
  ),
})

const complianceRetentionRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/compliance/retention',
  beforeLoad: ({ context }) => {
    if (!isCompliance(context.agent) && !isSuperAdmin(context.agent)) throw redirect({ to: '/' })
  },
  component: lazyRouteComponent(
    withStrings(() => import('@/features/compliance/retention/components/retention-page'), 'retention'),
    'RetentionPage',
  ),
})

const tradeShareSearch = (search: Record<string, unknown>): { tab?: TradeShareTab; profile?: string } => {
  const tab = text(search.tab)
  const profile = text(search.profile)
  return {
    tab: tradeShareTabs.includes(tab as TradeShareTab) ? (tab as TradeShareTab) : undefined,
    profile: profile && uuidPattern.test(profile) ? profile : undefined,
  }
}

const tradeShareRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/trade-share',
  beforeLoad: ({ context }) => {
    if (!canOpenTradeShare(context.agent)) throw redirect({ to: '/' })
  },
  validateSearch: tradeShareSearch,
  component: lazyRouteComponent(
    withStrings(() => import('@/features/trade-share/components/trade-share-page'), 'trade'),
    'TradeSharePage',
  ),
})

const legacyTradeShareRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/compliance/trade-share',
  validateSearch: tradeShareSearch,
  beforeLoad: ({ search }) => {
    throw redirect({ to: '/trade-share', search, replace: true })
  },
})

const systemRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/system',
  validateSearch: (search: Record<string, unknown>): { tab?: SystemTab } => {
    const tab = text(search.tab)
    return systemTabs.includes(tab as SystemTab) ? { tab: tab as SystemTab } : {}
  },
  beforeLoad: ({ context, search }) => {
    if (!isSuperAdmin(context.agent)) throw redirect({ to: '/' })
    throw redirect({
      to: '/settings',
      search: {
        section: 'systemHealth',
        ...(search.tab && healthTabs.includes(search.tab) ? { tab: search.tab } : {}),
      },
    })
  },
})

const nasabahRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/nasabah',
  validateSearch: (search: Record<string, unknown>): { q?: string } =>
    typeof search.q === 'string' && search.q.trim() ? { q: search.q.trim() } : {},
  beforeLoad: ({ context }) => {
    if (!hasNasabah(context.agent)) throw redirect({ to: '/' })
  },
  component: lazyRouteComponent(() => import('@/features/nasabah/components/nasabah-page'), 'NasabahPage'),
})

const communityRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/community',
  validateSearch: (
    search: Record<string, unknown>,
  ): { tab?: CommunityTab; queue?: ModerationQueue; stock?: string; post?: string } => {
    const tab = text(search.tab)
    const queue = text(search.queue)
    const stock = text(search.stock)?.trim().replace(/^\$/, '').toUpperCase()
    const post = text(search.post)
    return {
      tab: communityTabs.includes(tab as CommunityTab) ? (tab as CommunityTab) : undefined,
      queue: moderationQueues.includes(queue as ModerationQueue) ? (queue as ModerationQueue) : undefined,
      stock: stock && stockCodePattern.test(stock) ? stock : undefined,
      post: post && uuidPattern.test(post) ? post : undefined,
    }
  },
  beforeLoad: ({ context, location }) => {
    if (!canOpenCommunity(context.agent)) throw redirect({ to: '/' })
    if ((location.search as { tab?: unknown }).tab === 'reports')
      throw redirect({ to: '/community', search: { tab: 'research' }, replace: true })
  },
  component: lazyRouteComponent(
    withStrings(() => import('@/features/community/components/community-page'), 'moderation', 'bilingual'),
    'CommunityPage',
  ),
})

const perfRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/__perf',
  beforeLoad: () => {
    if (appEnv().appEnv === 'production') throw redirect({ to: '/' })
  },
  component: lazyRouteComponent(
    withStrings(() => import('@/features/perf/perf-page'), 'labels'),
    'PerfPage',
  ),
})

const routeTree = rootRoute.addChildren([
  homeRoute,
  dashboardRoute,
  reportsRoute,
  analyticsRoute,
  featuresCampaignsRoute,
  contentRoute,
  legacyAppRoute,
  settingsRoute,
  complianceRoute,
  complianceCasesRoute,
  complianceAuditRoute,
  compliancePolicyRoute,
  complianceWordsRoute,
  complianceContentRoute,
  complianceLegalRoute,
  complianceEvidenceRoute,
  complianceRetentionRoute,
  tradeShareRoute,
  legacyTradeShareRoute,
  systemRoute,
  nasabahRoute,
  communityRoute,
  perfRoute,
])

export function createAppRouter(agent: AgentProfile) {
  return createRouter({ routeTree, context: { agent }, defaultPreload: 'intent' })
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof createAppRouter>
  }
}
