import { LoaderCircleIcon, RotateCcwIcon } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { MetricStrip } from '@/components/metric-strip'
import { SeriesChart } from '@/components/series-chart'
import { Button } from '@/components/ui/button'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/controls'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { QueryContent, SettingsCard } from '@/features/settings/components/settings-ui'
import { chartColors } from '@/lib/chart'
import { errorText } from '@/lib/error-text'
import { formatBytes, formatNumber, formatPercent, stamp } from '@/lib/time'

import { useDatabaseCapacity, useQueryStats, useResetQueryStats } from '../hooks'
import { historyMegabytes, signedBytes, tableFlags } from '../logic'
import { querySorts, type DatabaseCapacity, type QuerySort, type QueryStats } from '../types'
import { ToneBadge } from './system-ui'

function Summary({ data }: { data: DatabaseCapacity }) {
  const { t } = useTranslation()
  return (
    <MetricStrip
      className="md:grid-cols-4 xl:grid-cols-4"
      metrics={[
        { label: t('system.capacity.size'), value: formatBytes(data.database.size_bytes) },
        { label: t('system.capacity.growth7d'), value: signedBytes(data.database.growth_7d_bytes) },
        { label: t('system.capacity.growth30d'), value: signedBytes(data.database.growth_30d_bytes) },
        {
          label: t('system.capacity.capturedAt'),
          value: data.captured_at ? stamp(data.captured_at) : '–',
          caption: t('system.capacity.capturedHint'),
        },
      ]}
    />
  )
}

function History({ data }: { data: DatabaseCapacity }) {
  const { t } = useTranslation()
  return (
    <SettingsCard title={t('system.capacity.historyTitle')} subtitle={t('system.capacity.historyHint')}>
      {data.history.length < 2 ? (
        <p className="text-row text-muted-foreground">{t('system.capacity.historyEmpty')}</p>
      ) : (
        <SeriesChart
          data={historyMegabytes(data.history)}
          series={[
            { key: 'megabytes', label: t('system.capacity.historySeries'), color: chartColors.accent },
          ]}
          label={t('system.capacity.historyTitle')}
        />
      )}
    </SettingsCard>
  )
}

function Tables({ data }: { data: DatabaseCapacity }) {
  const { t } = useTranslation()
  return (
    <SettingsCard title={t('system.capacity.tablesTitle')} subtitle={t('system.capacity.tablesHint')}>
      {data.tables.length === 0 ? (
        <p className="text-row text-muted-foreground">{t('system.capacity.tablesEmpty')}</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('system.capacity.table')}</TableHead>
              <TableHead className="text-right">{t('system.capacity.total')}</TableHead>
              <TableHead className="text-right">{t('system.capacity.indexes')}</TableHead>
              <TableHead className="text-right">{t('system.capacity.rows')}</TableHead>
              <TableHead className="text-right">{t('system.capacity.week')}</TableHead>
              <TableHead className="text-right">{t('system.capacity.month')}</TableHead>
              <TableHead className="text-right">{t('system.capacity.deadRows')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.tables.map((table) => {
              const flags = tableFlags(table, data.thresholds)
              return (
                <TableRow key={`${table.schema}.${table.name}`}>
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs">
                        <span className="text-muted-foreground">{table.schema}.</span>
                        {table.name}
                      </span>
                      {flags.large ? <ToneBadge tone="warn">{t('system.capacity.large')}</ToneBadge> : null}
                      {flags.fast ? <ToneBadge tone="warn">{t('system.capacity.fast')}</ToneBadge> : null}
                    </div>
                  </TableCell>
                  <TableCell className="tabular text-right text-xs">
                    {formatBytes(table.total_bytes)}
                  </TableCell>
                  <TableCell className="tabular text-right text-xs text-muted-foreground">
                    {formatBytes(table.index_bytes)}
                  </TableCell>
                  <TableCell className="tabular text-right text-xs">{formatNumber(table.rows)}</TableCell>
                  <TableCell className="tabular text-right text-xs">
                    {signedBytes(table.growth_7d_bytes)}
                  </TableCell>
                  <TableCell className="tabular text-right text-xs">
                    {signedBytes(table.growth_30d_bytes)}
                  </TableCell>
                  <TableCell className="tabular text-right text-xs text-muted-foreground">
                    {table.dead_rows === null ? '–' : formatNumber(table.dead_rows)}
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      )}
    </SettingsCard>
  )
}

function QueryList({ stats }: { stats: QueryStats }) {
  const { t } = useTranslation()
  if (!stats.available)
    return <p className="text-row text-muted-foreground">{t('system.queries.unavailable')}</p>
  if (stats.queries.length === 0)
    return <p className="text-row text-muted-foreground">{t('system.queries.empty')}</p>
  return (
    <ol className="flex flex-col border-t">
      {stats.queries.map((query) => (
        <li key={query.query_id} className="flex flex-col gap-1.5 border-b py-2.5">
          <p className="line-clamp-3 font-mono text-xs break-all" title={query.query}>
            {query.query}
          </p>
          <p className="tabular flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span>{t('system.queries.calls', { value: formatNumber(query.calls) })}</span>
            <span>{t('system.queries.mean', { value: formatNumber(query.mean_ms, 2) })}</span>
            <span>{t('system.queries.total', { value: formatNumber(query.total_ms / 1000, 1) })}</span>
            {query.share !== null ? (
              <span>{t('system.queries.share', { value: formatPercent(query.share) })}</span>
            ) : null}
            <span>{t('system.queries.rows', { value: formatNumber(query.rows) })}</span>
            {query.role ? <span className="font-mono">{query.role}</span> : null}
          </p>
        </li>
      ))}
    </ol>
  )
}

function Queries() {
  const { t } = useTranslation()
  const [sort, setSort] = useState<QuerySort>('total')
  const [asking, setAsking] = useState(false)
  const stats = useQueryStats(sort)
  const reset = useResetQueryStats()
  return (
    <SettingsCard title={t('system.queries.title')} subtitle={t('system.queries.hint')}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ToggleGroup
          type="single"
          value={sort}
          aria-label={t('system.queries.sortLabel')}
          onValueChange={(value) => {
            if ((querySorts as readonly string[]).includes(value)) setSort(value as QuerySort)
          }}
        >
          {querySorts.map((item) => (
            <ToggleGroupItem key={item} value={item}>
              {t(`system.queries.sorts.${item}`)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="flex flex-wrap items-center gap-3">
          {stats.data?.stats_since ? (
            <span className="text-xs text-muted-foreground">
              {t('system.queries.since', { time: stamp(stats.data.stats_since) })}
            </span>
          ) : null}
          <Button
            size="xs"
            variant="outline"
            disabled={reset.isPending || stats.data?.available === false}
            onClick={() => setAsking(true)}
          >
            {reset.isPending ? <LoaderCircleIcon className="animate-spin" /> : <RotateCcwIcon />}
            {t('system.queries.reset')}
          </Button>
        </div>
      </div>
      <QueryContent query={stats}>{(data) => <QueryList stats={data} />}</QueryContent>
      <AlertDialog open={asking} onOpenChange={setAsking}>
        <AlertDialogContent>
          <AlertDialogTitle>{t('system.queries.resetTitle')}</AlertDialogTitle>
          <AlertDialogDescription>{t('system.queries.resetBody')}</AlertDialogDescription>
          <div className="flex justify-end gap-2">
            <AlertDialogCancel>{t('app.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() =>
                reset.mutate(undefined, {
                  onSuccess: () => toast.success(t('system.queries.resetDone')),
                  onError: (error) => toast.error(errorText(error)),
                })
              }
            >
              {t('system.queries.reset')}
            </AlertDialogAction>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </SettingsCard>
  )
}

export function DatabaseTab() {
  const capacity = useDatabaseCapacity()
  return (
    <div className="flex flex-col gap-5">
      <QueryContent query={capacity}>
        {(data) => (
          <div className="flex flex-col gap-5">
            <Summary data={data} />
            <History data={data} />
            <Tables data={data} />
          </div>
        )}
      </QueryContent>
      <Queries />
    </div>
  )
}
