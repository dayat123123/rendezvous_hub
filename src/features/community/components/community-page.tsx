import { useNavigate, useSearch } from '@tanstack/react-router'
import { lazy, Suspense } from 'react'
import { useTranslation } from 'react-i18next'

import { MetricStrip } from '@/components/metric-strip'
import { EmptyState } from '@/components/states'
import { useAgent } from '@/features/auth/hooks'
import { withStrings } from '@/i18n'
import { formatNumber } from '@/lib/time'
import { cn } from '@/lib/utils'

import { useCommunityOverview } from '../hooks'
import { InstrumentsTab } from '../instruments/instruments-tab'
import { communityPageTabs, groupCommunityTabs, hasCommunity } from '../logic'
import { communityTabGroup, type CommunityTab, type ModerationQueue } from '../types'
import { AccountsTab } from './accounts-tab'
import { CampaignsTab } from './campaigns-tab'
import { ModerationTab } from './moderation-tab'
import { RoomsTab } from './rooms-tab'
import { StreamTab } from './stream-tab'

const FeaturesSection = lazy(
  withStrings(
    () =>
      import('@/features/client-config/components/features-section').then((module) => ({
        default: module.FeaturesSection,
      })),
    'platform',
  ),
)

const FeedFiltersSection = lazy(
  withStrings(
    () =>
      import('@/features/feed-filters/components/feed-filters-section').then((module) => ({
        default: module.FeedFiltersSection,
      })),
    'platform',
  ),
)

const ResearchTab = lazy(() =>
  import('../research/components/research-tab').then((module) => ({ default: module.ResearchTab })),
)

const IdeasTab = lazy(() =>
  import('@/features/ideas/components/ideas-tab').then((module) => ({ default: module.IdeasTab })),
)

const PriceAlertsTab = lazy(() =>
  import('@/features/price-alerts/components/price-alerts-tab').then((module) => ({
    default: module.PriceAlertsTab,
  })),
)

const AnalyticsTab = lazy(
  withStrings(
    () =>
      import('@/features/analytics/components/analytics-tab').then((module) => ({
        default: module.AnalyticsTab,
      })),
    'platform',
  ),
)

export function CommunityPage() {
  const { t } = useTranslation()
  const agent = useAgent()
  const navigate = useNavigate()
  const search: { tab?: CommunityTab; queue?: ModerationQueue; stock?: string; post?: string } = useSearch({
    strict: false,
  })
  const staff = hasCommunity(agent)
  const overview = useCommunityOverview(staff)
  const tabs = communityPageTabs(agent)
  const tab = search.tab && tabs.includes(search.tab) ? search.tab : tabs[0]
  const groups = groupCommunityTabs(tabs).length > 1
  const data = overview.data

  if (!tab) return <EmptyState className="h-full" title={t('community.noAccess')} />

  const openQueue = (queue: ModerationQueue) =>
    void navigate({ to: '/community', search: { tab: 'moderation', queue } })
  const openRoom = (stock: string) => void navigate({ to: '/community', search: { tab: 'rooms', stock } })
  const openPost = (post: string) => void navigate({ to: '/community', search: { tab: 'stream', post } })

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-4 px-4 py-5 lg:px-6">
        <header>
          <h1 className="text-lg font-semibold">{t('community.pageTitle')}</h1>
          <p className="text-row text-muted-foreground">{t('community.pageSubtitle')}</p>
        </header>
        {staff && ['content', 'safety'].includes(communityTabGroup(tab)) ? (
          <MetricStrip
            className="md:grid-cols-4 xl:grid-cols-4"
            metrics={[
              {
                label: t('community.metrics.pendingPosts'),
                value: data ? formatNumber(data.pending_posts) : '–',
                tone: data && data.pending_posts > 0 ? 'warn' : undefined,
              },
              {
                label: t('community.metrics.scheduled'),
                value: data ? formatNumber(data.scheduled_posts) : '–',
              },
              {
                label: t('community.metrics.pendingCampaigns'),
                value: data ? formatNumber(data.pending_campaigns) : '–',
                tone: data && data.pending_campaigns > 0 ? 'warn' : undefined,
              },
              {
                label: t('community.metrics.openReports'),
                value: data ? formatNumber(data.open_reports) : '–',
                tone: data && data.open_reports > 0 ? 'late' : undefined,
              },
            ]}
          />
        ) : null}
        <div
          role="tablist"
          aria-label={t('community.tabsLabel')}
          className="flex items-center gap-4 overflow-x-auto border-b"
        >
          {groupCommunityTabs(tabs).map((entry, index) => (
            <div
              key={entry.group}
              role="presentation"
              className={cn('flex shrink-0 items-center gap-4', index > 0 && 'border-l pl-4')}
            >
              {groups ? (
                <span aria-hidden="true" className="text-xs whitespace-nowrap text-muted-foreground">
                  {t(`community.tabGroups.${entry.group}`)}
                </span>
              ) : null}
              {entry.tabs.map((item) => (
                <button
                  key={item}
                  id={`community-tab-${item}`}
                  type="button"
                  role="tab"
                  aria-selected={tab === item}
                  aria-controls={`community-panel-${item}`}
                  onClick={() => void navigate({ to: '/community', search: { tab: item } })}
                  className={cn(
                    'relative inline-flex h-10 shrink-0 items-center text-row whitespace-nowrap transition-colors outline-none after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset',
                    tab === item
                      ? 'font-medium text-foreground after:bg-foreground'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {item === 'analytics' ? t('nav.analytics') : t(`community.tabs.${item}`)}
                </button>
              ))}
            </div>
          ))}
        </div>
        <div role="tabpanel" id={`community-panel-${tab}`} aria-labelledby={`community-tab-${tab}`}>
          {tab === 'stream' ? <StreamTab key={search.post ?? 'none'} focusPost={search.post} /> : null}
          {tab === 'notifications' ? <CampaignsTab /> : null}
          {tab === 'moderation' ? (
            <ModerationTab
              queue={search.queue}
              onQueue={openQueue}
              onOpenRoom={tabs.includes('rooms') ? openRoom : undefined}
            />
          ) : null}
          {tab === 'rooms' ? (
            <RoomsTab
              key={search.stock ?? 'none'}
              stock={search.stock}
              onStock={openRoom}
              onOpenAlerts={() => openQueue('alerts')}
            />
          ) : null}
          {tab === 'ideas' ? (
            <Suspense fallback={<EmptyState title={t('app.loading')} />}>
              <IdeasTab />
            </Suspense>
          ) : null}
          {tab === 'priceAlerts' ? (
            <Suspense fallback={<EmptyState title={t('app.loading')} />}>
              <PriceAlertsTab />
            </Suspense>
          ) : null}
          {tab === 'instruments' ? (
            <InstrumentsTab onOpenRoom={tabs.includes('rooms') ? openRoom : undefined} />
          ) : null}
          {tab === 'accounts' ? <AccountsTab /> : null}
          {tab === 'research' ? (
            <Suspense fallback={<EmptyState title={t('app.loading')} />}>
              <ResearchTab onOpenPost={tabs.includes('stream') ? openPost : undefined} />
            </Suspense>
          ) : null}
          {tab === 'features' ? (
            <Suspense fallback={<EmptyState title={t('app.loading')} />}>
              <FeaturesSection />
            </Suspense>
          ) : null}
          {tab === 'filters' ? (
            <Suspense fallback={<EmptyState title={t('app.loading')} />}>
              <FeedFiltersSection />
            </Suspense>
          ) : null}
          {tab === 'analytics' ? (
            <Suspense fallback={<EmptyState title={t('app.loading')} />}>
              <AnalyticsTab />
            </Suspense>
          ) : null}
        </div>
      </div>
    </div>
  )
}
