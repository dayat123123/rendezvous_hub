import { TriangleAlertIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { MetricStrip } from '@/components/metric-strip'
import { useNow } from '@/hooks/use-now'
import { formatDay, formatNumber, jakartaDay, stamp } from '@/lib/time'

import { dataHealth, dayGap } from '../logic'
import type { IdeasOverview } from '../types'

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="tabular text-row">{value}</dd>
    </div>
  )
}

function Warning({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-md border border-warning/40 bg-warning/5 px-3 py-2 text-row text-warning">
      <TriangleAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
      {children}
    </p>
  )
}

function DataNotice({ overview }: { overview: IdeasOverview }) {
  const { t } = useTranslation()
  const now = useNow(60_000)
  const { data, config } = overview
  const health = dataHealth(data, now)
  if (health === 'none') {
    return config.enabled ? (
      <Warning>{t('moderation.ideas.data.noDataEnabled')}</Warning>
    ) : (
      <p className="max-w-3xl text-row text-muted-foreground">{t('moderation.ideas.data.noData')}</p>
    )
  }
  if (health === 'stale' && data.latest_day) {
    const message = t('moderation.ideas.data.stale', {
      day: formatDay(data.latest_day, 'd MMM yyyy'),
      days: dayGap(data.latest_day, jakartaDay(now)),
    })
    return config.enabled ? (
      <Warning>{message}</Warning>
    ) : (
      <p className="max-w-3xl text-row text-muted-foreground">{message}</p>
    )
  }
  return null
}

export function DataStatus({ overview }: { overview: IdeasOverview }) {
  const { t } = useTranslation()
  const { data, counts, config } = overview
  const empty = t('moderation.ideas.data.empty')
  return (
    <>
      <section aria-labelledby="ideas-data-title" className="flex flex-col gap-3">
        <h3 id="ideas-data-title" className="text-sm font-medium">
          {t('moderation.ideas.data.title')}
        </h3>
        <dl className="grid max-w-4xl grid-cols-2 gap-3 sm:grid-cols-5">
          <Fact
            label={t('moderation.ideas.data.latestDay')}
            value={data.latest_day ? formatDay(data.latest_day, 'EEEE, d MMM yyyy') : empty}
          />
          <Fact
            label={t('moderation.ideas.data.stocks')}
            value={data.latest_day ? formatNumber(data.latest_stocks) : empty}
          />
          <Fact
            label={t('moderation.ideas.data.receivedAt')}
            value={data.latest_received_at ? stamp(data.latest_received_at) : empty}
          />
          <Fact label={t('moderation.ideas.data.days30')} value={formatNumber(data.days_30)} />
          <Fact label={t('moderation.ideas.data.codes30')} value={formatNumber(data.codes)} />
        </dl>
        <DataNotice overview={overview} />
        {config.enabled ? null : (
          <p className="max-w-3xl text-xs text-muted-foreground">{t('moderation.ideas.data.off')}</p>
        )}
      </section>
      <MetricStrip
        className="md:grid-cols-4"
        metrics={[
          { label: t('moderation.ideas.metrics.pending'), value: formatNumber(counts.pending) },
          { label: t('moderation.ideas.metrics.open'), value: formatNumber(counts.open) },
          {
            label: t('moderation.ideas.metrics.resolved'),
            value: formatNumber(counts.resolved_30d),
            caption: t('moderation.ideas.metrics.resolvedCaption'),
          },
          { label: t('moderation.ideas.metrics.void'), value: formatNumber(counts.void_30d) },
        ]}
      />
    </>
  )
}
