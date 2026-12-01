import { useTranslation } from 'react-i18next'

import { ActiveBadge, QueryContent } from '@/features/settings/components/settings-ui'

import { usePriceAlertsOverview } from '../hooks'
import { DataStatus } from './data-status'
import { PriceAlertsSettings } from './price-alerts-settings'
import { Summary, TopStocks } from './summary'

export function PriceAlertsTab() {
  const { t } = useTranslation()
  const overview = usePriceAlertsOverview()
  return (
    <section className="flex flex-col gap-5" aria-label={t('moderation.priceAlerts.title')}>
      <header className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-panel font-semibold">{t('moderation.priceAlerts.title')}</h2>
          <p className="max-w-3xl text-row text-muted-foreground">{t('moderation.priceAlerts.subtitle')}</p>
        </div>
        {overview.data ? <ActiveBadge active={overview.data.config.enabled} /> : null}
      </header>
      <QueryContent query={overview}>
        {(data) => (
          <>
            <DataStatus overview={data} />
            <Summary overview={data} />
            <TopStocks overview={data} />
            <PriceAlertsSettings config={data.config} editable={data.can_configure} />
          </>
        )}
      </QueryContent>
    </section>
  )
}
