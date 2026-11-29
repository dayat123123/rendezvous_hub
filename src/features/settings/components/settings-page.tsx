import {
  ActivityIcon,
  BellRingIcon,
  CalendarClockIcon,
  DatabaseBackupIcon,
  KeyRoundIcon,
  Link2Icon,
  MegaphoneIcon,
  MessageSquareTextIcon,
  MessagesSquareIcon,
  PaperclipIcon,
  PlugZapIcon,
  RadioTowerIcon,
  ShieldCheckIcon,
  SirenIcon,
  SlidersHorizontalIcon,
  SmartphoneIcon,
  SmilePlusIcon,
  TagIcon,
  TriangleAlertIcon,
  UsersIcon,
} from 'lucide-react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { lazy, Suspense, type ComponentType, type LazyExoticComponent } from 'react'
import { useTranslation } from 'react-i18next'

import { SectionBoundary, ListSkeleton } from '@/components/states'
import { useAgent } from '@/features/auth/hooks'
import { PushInactiveBadge } from '@/features/push/components/push-state'
import { cn } from '@/lib/utils'

import {
  isSettingsSection,
  settingsGroupOrder,
  type SettingsSection,
  visibleSettingsSections,
} from '../types'
import { IntegrationBadge } from './integration-badge'

const icons: Record<SettingsSection, React.ComponentType<{ className?: string }>> = {
  accounts: UsersIcon,
  quickReplies: MessageSquareTextIcon,
  ticketLabels: TagIcon,
  hours: CalendarClockIcon,
  messages: MessagesSquareIcon,
  attachments: PaperclipIcon,
  assignment: SlidersHorizontalIcon,
  incidents: TriangleAlertIcon,
  survey: SmilePlusIcon,
  community: MegaphoneIcon,
  integration: PlugZapIcon,
  appIntegration: SmartphoneIcon,
  shareLinks: Link2Icon,
  apiKeys: KeyRoundIcon,
  tradeRelay: RadioTowerIcon,
  push: BellRingIcon,
  security: ShieldCheckIcon,
  systemHealth: ActivityIcon,
  backup: DatabaseBackupIcon,
  alerts: SirenIcon,
}

const section = <K extends string>(load: () => Promise<Record<NoInfer<K>, ComponentType>>, name: K) =>
  lazy(() => load().then((module) => ({ default: module[name] })))

const content: Record<SettingsSection, LazyExoticComponent<ComponentType>> = {
  accounts: section(() => import('./accounts-section'), 'AccountsSection'),
  ticketLabels: section(() => import('@/features/labels/components/labels-section'), 'LabelsSection'),
  quickReplies: section(() => import('./quick-replies-section'), 'QuickRepliesSection'),
  hours: section(() => import('./hours-section'), 'HoursSection'),
  messages: section(() => import('./messages-section'), 'MessagesSection'),
  attachments: section(() => import('./attachments-section'), 'AttachmentsSection'),
  assignment: section(() => import('./assignment-section'), 'AssignmentSection'),
  incidents: section(() => import('@/features/incidents/components/incidents-section'), 'IncidentsSection'),
  survey: section(() => import('@/features/survey/components/survey-section'), 'SurveySection'),
  community: section(() => import('./community-section'), 'CommunitySection'),
  push: section(() => import('@/features/push/components/push-section'), 'PushSection'),
  integration: section(() => import('./integration-section'), 'IntegrationSection'),
  appIntegration: section(
    () => import('@/features/app-integration/components/app-integration-section'),
    'AppIntegrationSection',
  ),
  shareLinks: section(
    () => import('@/features/share-links/components/share-links-section'),
    'ShareLinksSection',
  ),
  apiKeys: section(
    () => import('@/features/integration-keys/components/keys-section'),
    'IntegrationKeysSection',
  ),
  tradeRelay: section(
    () => import('@/features/trade-share/relay/components/relay-settings-section'),
    'RelaySettingsSection',
  ),
  security: section(() => import('./security-section'), 'SecuritySection'),
  systemHealth: section(() => import('./system-health-section'), 'SystemHealthSection'),
  backup: section(() => import('./backup-section'), 'BackupSection'),
  alerts: section(() => import('./alerts-section'), 'AlertsSection'),
}

export function SettingsPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const search: { section?: string } = useSearch({ strict: false })
  const current: SettingsSection = isSettingsSection(search.section) ? search.section : 'accounts'
  const Section = content[current]
  const setSection = (next: SettingsSection) => void navigate({ to: '/settings', search: { section: next } })
  const settings = useAgent().settings
  const badges: Partial<Record<SettingsSection, React.ReactNode>> = {
    integration: settings.nasabah_ready ? null : <IntegrationBadge configured={false} />,
    push: settings.community_push_ready ? null : <PushInactiveBadge />,
  }
  return (
    <div className="flex h-full flex-col md:flex-row">
      <nav
        aria-label={t('settings.title')}
        className="flex shrink-0 gap-0.5 overflow-x-auto border-b bg-subtle p-2 md:w-56 md:flex-col md:overflow-x-hidden md:overflow-y-auto md:border-r md:border-b-0 md:p-3"
      >
        <h1 className="hidden px-2.5 pt-1 pb-3 text-panel font-semibold md:block">{t('settings.title')}</h1>
        {settingsGroupOrder.map((group, index) => (
          <div
            key={group}
            role="group"
            aria-labelledby={`settings-group-${group}`}
            className={cn(
              'flex shrink-0 items-center gap-0.5 md:flex-col md:items-stretch',
              index > 0 && 'ml-1 border-l pl-2 md:mt-3 md:ml-0 md:border-l-0 md:pl-0',
            )}
          >
            <h2
              id={`settings-group-${group}`}
              className="shrink-0 px-1.5 text-xs font-medium whitespace-nowrap text-muted-foreground md:px-2.5 md:pb-1"
            >
              {t(`settings.groups.${group}`)}
            </h2>
            {visibleSettingsSections(group).map((id) => {
              const Icon = icons[id]
              return (
                <button
                  key={id}
                  type="button"
                  aria-current={current === id ? 'page' : undefined}
                  onClick={() => setSection(id)}
                  className={cn(
                    'inline-flex min-h-8 shrink-0 items-center gap-2.5 rounded-md px-2.5 py-1 text-left text-row whitespace-nowrap text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50',
                    current === id && 'bg-selected font-medium text-foreground',
                  )}
                >
                  <Icon className="size-4 shrink-0" />
                  {badges[id] ? (
                    <span className="flex flex-col items-start gap-1 md:py-0.5">
                      {t(`settings.${id}`)} {badges[id]}
                    </span>
                  ) : (
                    t(`settings.${id}`)
                  )}
                </button>
              )
            })}
          </div>
        ))}
      </nav>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <SectionBoundary key={current} label={`settings:${current}`}>
          <Suspense fallback={<ListSkeleton className="p-4 lg:p-6" />}>
            <Section />
          </Suspense>
        </SectionBoundary>
      </div>
    </div>
  )
}
