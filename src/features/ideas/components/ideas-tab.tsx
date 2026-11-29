import { useTranslation } from 'react-i18next'

import { ActiveBadge, QueryContent } from '@/features/settings/components/settings-ui'

import { useIdeasOverview } from '../hooks'
import { DataStatus } from './data-status'
import { IdeasList } from './ideas-list'
import { IdeasSettings } from './ideas-settings'
import { PriceGaps } from './price-gaps'

export function IdeasTab() {
  const { t } = useTranslation()
  const overview = useIdeasOverview()
  return (
    <section className="flex flex-col gap-5" aria-label={t('moderation.ideas.title')}>
      <header className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-panel font-semibold">{t('moderation.ideas.title')}</h2>
          <p className="max-w-3xl text-row text-muted-foreground">{t('moderation.ideas.subtitle')}</p>
        </div>
        {overview.data ? <ActiveBadge active={overview.data.config.enabled} /> : null}
      </header>
      <QueryContent query={overview}>
        {(data) => (
          <>
            <DataStatus overview={data} />
            <PriceGaps overview={data} />
          </>
        )}
      </QueryContent>
      <IdeasList />
      {overview.data?.can_configure ? <IdeasSettings config={overview.data.config} /> : null}
    </section>
  )
}
