import { useTranslation } from 'react-i18next'

import { MetricStrip } from '@/components/metric-strip'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatNumber } from '@/lib/time'

import { priceAlertKinds, type PriceAlertsOverview } from '../types'

export function Summary({ overview }: { overview: PriceAlertsOverview }) {
  const { t } = useTranslation()
  const { counts, kinds } = overview
  return (
    <section aria-labelledby="price-alerts-summary-title" className="flex flex-col gap-3">
      <h3 id="price-alerts-summary-title" className="text-sm font-medium">
        {t('moderation.priceAlerts.summary.title')}
      </h3>
      <MetricStrip
        className="md:grid-cols-4"
        metrics={[
          { label: t('moderation.priceAlerts.summary.active'), value: formatNumber(counts.active) },
          { label: t('moderation.priceAlerts.summary.users'), value: formatNumber(counts.users) },
          { label: t('moderation.priceAlerts.summary.stocks'), value: formatNumber(counts.stocks) },
          {
            label: t('moderation.priceAlerts.summary.triggeredToday'),
            value: formatNumber(counts.triggered_today),
          },
        ]}
      />
      <MetricStrip
        className="md:grid-cols-3"
        metrics={[
          {
            label: t('moderation.priceAlerts.summary.triggered7d'),
            value: formatNumber(counts.triggered_7d),
          },
          { label: t('moderation.priceAlerts.summary.expired7d'), value: formatNumber(counts.expired_7d) },
          { label: t('moderation.priceAlerts.summary.void7d'), value: formatNumber(counts.void_7d) },
        ]}
      />
      <div className="flex flex-col gap-2">
        <h4 className="text-xs text-muted-foreground">{t('moderation.priceAlerts.summary.kindsTitle')}</h4>
        <dl className="grid max-w-4xl grid-cols-2 gap-3 sm:grid-cols-4">
          {priceAlertKinds.map((kind) => (
            <div key={kind} className="flex min-w-0 flex-col gap-0.5">
              <dt className="text-row">{t(`moderation.priceAlerts.kinds.${kind}`)}</dt>
              <dd className="tabular text-row font-medium">{formatNumber(kinds[kind])}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}

export function TopStocks({ overview }: { overview: PriceAlertsOverview }) {
  const { t } = useTranslation()
  return (
    <section aria-labelledby="price-alerts-top-title" className="flex flex-col gap-3">
      <h3 id="price-alerts-top-title" className="text-sm font-medium">
        {t('moderation.priceAlerts.top.title')}
      </h3>
      {overview.top_stocks.length === 0 ? (
        <p className="text-row text-muted-foreground">{t('moderation.priceAlerts.top.empty')}</p>
      ) : (
        <Table className="max-w-2xl">
          <caption className="sr-only">{t('moderation.priceAlerts.top.caption')}</caption>
          <TableHeader>
            <TableRow>
              <TableHead>{t('moderation.priceAlerts.top.cols.stock')}</TableHead>
              <TableHead className="text-right">{t('moderation.priceAlerts.top.cols.alerts')}</TableHead>
              <TableHead className="text-right">{t('moderation.priceAlerts.top.cols.users')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {overview.top_stocks.map((stock) => (
              <TableRow key={stock.code}>
                <TableCell className="py-2 font-mono text-row font-medium">${stock.code}</TableCell>
                <TableCell className="tabular py-2 text-right text-row">
                  {formatNumber(stock.alerts)}
                </TableCell>
                <TableCell className="tabular py-2 text-right text-row">
                  {formatNumber(stock.users)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </section>
  )
}
