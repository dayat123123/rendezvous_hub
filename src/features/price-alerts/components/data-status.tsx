import { Link } from '@tanstack/react-router'
import { TriangleAlertIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { useNow } from '@/hooks/use-now'
import { clock, format, formatNumber, sameZonedDay } from '@/lib/time'

import { ago } from '../logic'
import { priceAlertTodayMetrics, type MarketStatus, type PriceAlertsOverview } from '../types'

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="tabular text-row">{value}</dd>
    </div>
  )
}

function useWib() {
  const { t } = useTranslation()
  return (value: string) =>
    t('moderation.priceAlerts.data.wib', { time: format(value, 'd MMM yyyy, HH.mm.ss') })
}

function LastBatch({ value, now }: { value: string | null; now: Date }) {
  const { t } = useTranslation()
  const wib = useWib()
  if (!value)
    return (
      <Fact
        label={t('moderation.priceAlerts.data.lastBatch')}
        value={t('moderation.priceAlerts.data.never')}
      />
    )
  const relative = ago(value, now)
  const label =
    relative.unit === 'now'
      ? t('moderation.priceAlerts.data.ago.now')
      : t(`moderation.priceAlerts.data.ago.${relative.unit}`, { count: relative.count })
  return <Fact label={t('moderation.priceAlerts.data.lastBatch')} value={`${label} · ${wib(value)}`} />
}

function MarketNotice({ market, now }: { market: MarketStatus; now: Date }) {
  const { t } = useTranslation()
  if (!market.next_open_at) return <>{t('moderation.priceAlerts.data.marketClosedNoSession')}</>
  const time = sameZonedDay(market.next_open_at, now)
    ? clock(market.next_open_at)
    : format(market.next_open_at, 'EEEE, d MMM, HH.mm')
  return (
    <>
      {market.state === 'break'
        ? t('moderation.priceAlerts.data.marketBreak', { time })
        : t('moderation.priceAlerts.data.marketClosed', { time })}
    </>
  )
}

export function DataStatus({ overview }: { overview: PriceAlertsOverview }) {
  const { t } = useTranslation()
  const now = useNow(30_000)
  const wib = useWib()
  const { data, config } = overview
  return (
    <section aria-labelledby="price-alerts-data-title" className="flex flex-col gap-3">
      <h3 id="price-alerts-data-title" className="text-sm font-medium">
        {t('moderation.priceAlerts.data.title')}
      </h3>
      {data.stale ? (
        <div
          role="alert"
          className="flex max-w-3xl items-start gap-2 rounded-md border border-warning/40 bg-warning/5 px-3 py-2 text-row text-warning"
        >
          <TriangleAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
          <div className="flex flex-col gap-0.5">
            <p className="font-medium">{t('moderation.priceAlerts.data.stale')}</p>
            <p>{t('moderation.priceAlerts.data.staleHint', { minutes: config.stale_minutes })}</p>
          </div>
        </div>
      ) : null}
      <dl className="grid max-w-4xl grid-cols-2 gap-3 sm:grid-cols-3">
        <LastBatch value={data.last_batch_at} now={now} />
        <Fact
          label={t('moderation.priceAlerts.data.lastAsOf')}
          value={data.last_as_of ? wib(data.last_as_of) : t('moderation.priceAlerts.data.empty')}
        />
        <Fact label={t('moderation.priceAlerts.data.stocksToday')} value={formatNumber(data.stocks_today)} />
        {priceAlertTodayMetrics.map((metric) => (
          <Fact
            key={metric}
            label={t(`moderation.priceAlerts.data.${metric}`)}
            value={formatNumber(data.today[metric])}
          />
        ))}
      </dl>
      {config.enabled && data.last_batch_at === null ? (
        <p className="max-w-3xl text-row">{t('moderation.priceAlerts.data.neverReceived')}</p>
      ) : null}
      {config.enabled && data.market.state !== 'open' && !data.stale ? (
        <p className="max-w-3xl text-row text-muted-foreground">
          <MarketNotice market={data.market} now={now} />
          {overview.can_configure ? (
            <>
              {' '}
              <Link
                to="/settings"
                search={{ section: 'hours' }}
                className="font-medium text-primary underline underline-offset-4"
              >
                {t('moderation.priceAlerts.data.editSessions')}
              </Link>
            </>
          ) : null}
        </p>
      ) : null}
      {config.enabled ? null : (
        <p className="max-w-3xl text-row text-muted-foreground">{t('moderation.priceAlerts.data.off')}</p>
      )}
      <p className="max-w-3xl text-xs text-muted-foreground">
        {t('moderation.priceAlerts.data.sender')}{' '}
        {overview.can_configure ? (
          <Link
            to="/settings"
            search={{ section: 'apiKeys' }}
            className="font-medium text-primary underline underline-offset-4"
          >
            {t('moderation.priceAlerts.data.openApiKeys')}
          </Link>
        ) : null}
      </p>
    </section>
  )
}
