import { useNavigate, useSearch } from '@tanstack/react-router'
import { lazy, Suspense } from 'react'
import { useTranslation } from 'react-i18next'

import { ListSkeleton } from '@/components/states'
import { healthTabs, type SystemTab } from '@/features/system/types'

import { SectionFrame } from './settings-ui'

const SystemTabs = lazy(() =>
  import('@/features/system/components/system-page').then((module) => ({ default: module.SystemTabs })),
)

export function SystemHealthSection() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const search: { tab?: string } = useSearch({ strict: false })
  const tab: SystemTab = healthTabs.find((item) => item === search.tab) ?? healthTabs[0] ?? 'map'
  return (
    <SectionFrame title={t('settings.systemHealth')} description={t('settings.systemHealthDescription')}>
      <Suspense fallback={<ListSkeleton />}>
        <SystemTabs
          tabs={healthTabs}
          tab={tab}
          onSelect={(next) =>
            void navigate({ to: '/settings', search: { section: 'systemHealth', tab: next } })
          }
        />
      </Suspense>
    </SectionFrame>
  )
}
