import { LoaderCircleIcon, SearchIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Dot } from '@/components/badges'
import { ReasonDialog } from '@/components/reason-dialog'
import { ErrorState, ListSkeleton } from '@/components/states'
import { Button } from '@/components/ui/button'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/controls'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useDebounced } from '@/hooks/use-now'
import { errorText } from '@/lib/error-text'
import { formatDay, formatNumber, stamp } from '@/lib/time'
import { cn } from '@/lib/utils'

import { useCancelIdea, useIdeas } from '../hooks'
import {
  formatChange,
  formatPrice,
  ideaChange,
  ideaReasonKey,
  ideaStatusKey,
  ideaTone,
  isActiveIdea,
  stockFilter,
} from '../logic'
import {
  VOID_REASON_MAX,
  VOID_REASON_MIN,
  ideaListStatuses,
  type IdeaDirection,
  type IdeaItem,
  type IdeaListStatus,
} from '../types'

const day = (value: string) => formatDay(value, 'd MMM yyyy')

function DirectionBadge({ direction }: { direction: IdeaDirection }) {
  const { t } = useTranslation()
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded-sm border px-1.5 py-px text-xs font-medium',
        direction === 'bullish' ? 'border-success/40 text-success' : 'border-destructive/40 text-destructive',
      )}
    >
      {t(`moderation.ideas.list.directions.${direction}`)}
    </span>
  )
}

function StatusCell({ item }: { item: IdeaItem }) {
  const { t } = useTranslation()
  const reason = ideaReasonKey(item.void_reason)
  return (
    <span className="flex flex-col gap-0.5">
      <span className="inline-flex items-center gap-1.5 text-row whitespace-nowrap">
        <Dot tone={ideaTone(item.status)} />
        {t(ideaStatusKey(item.status))}
      </span>
      {item.status === 'void' && reason ? (
        <span className="text-xs text-muted-foreground">{t(reason)}</span>
      ) : null}
      {item.status === 'open' ? (
        <span className="tabular text-xs text-muted-foreground">
          {t('moderation.ideas.list.progress', { used: item.days_used, days: item.horizon_days })}
        </span>
      ) : null}
      {item.resolved_date ? (
        <span className="tabular text-xs text-muted-foreground">
          {t('moderation.ideas.list.resolvedOn', { date: day(item.resolved_date) })}
          {item.result_price !== null
            ? ` ${t('moderation.ideas.list.resultPrice', { price: formatPrice(item.result_price) })}`
            : ''}
        </span>
      ) : null}
    </span>
  )
}

function IdeaRow({ item, onCancel }: { item: IdeaItem; onCancel: (item: IdeaItem) => void }) {
  const { t } = useTranslation()
  const hasLevels = item.target_price !== null || item.stop_price !== null
  return (
    <TableRow className="align-top">
      <TableCell className="py-2 whitespace-normal">
        <p className="text-row font-medium">{item.author_name}</p>
        <p className="text-xs text-muted-foreground">@{item.author_username}</p>
        {item.body ? <p className="line-clamp-2 max-w-72 text-xs">{item.body}</p> : null}
        {item.post_status !== 'visible' ? (
          <p className="text-xs text-warning">{t(`moderation.ideas.list.postStatus.${item.post_status}`)}</p>
        ) : null}
      </TableCell>
      <TableCell className="py-2">
        <span className="flex items-center gap-1.5">
          <span className="font-mono text-row font-medium">${item.stock_code}</span>
          <DirectionBadge direction={item.direction} />
        </span>
        <span className="block text-xs text-muted-foreground">
          {t('moderation.ideas.list.horizon', { days: item.horizon_days })}
        </span>
      </TableCell>
      <TableCell className="tabular py-2 text-xs">
        {hasLevels ? (
          <>
            {item.target_price !== null ? (
              <span className="block">
                {t('moderation.ideas.list.target', { price: formatPrice(item.target_price) })}
              </span>
            ) : null}
            {item.stop_price !== null ? (
              <span className="block">
                {t('moderation.ideas.list.stop', { price: formatPrice(item.stop_price) })}
              </span>
            ) : null}
          </>
        ) : (
          <span className="text-muted-foreground">{t('moderation.ideas.list.noLevels')}</span>
        )}
      </TableCell>
      <TableCell className="tabular py-2">
        {item.entry_price !== null ? (
          <>
            <span className="block text-row">{formatPrice(item.entry_price)}</span>
            {item.entry_date ? (
              <span className="block text-xs text-muted-foreground">{day(item.entry_date)}</span>
            ) : null}
          </>
        ) : (
          <span className="text-xs text-muted-foreground">{t('moderation.ideas.list.entryWaiting')}</span>
        )}
      </TableCell>
      <TableCell className="py-2 whitespace-normal">
        <StatusCell item={item} />
      </TableCell>
      <TableCell className="tabular py-2 text-row">{formatChange(ideaChange(item))}</TableCell>
      <TableCell className="tabular py-2 text-row">{formatNumber(item.follower_count)}</TableCell>
      <TableCell className="py-2 text-xs text-muted-foreground">{stamp(item.created_at)}</TableCell>
      <TableCell className="py-2">
        {isActiveIdea(item) ? (
          <div className="flex justify-end">
            <Button
              size="xs"
              variant="outline"
              aria-label={t('moderation.ideas.list.cancelLabel', {
                code: item.stock_code,
                username: item.author_username,
              })}
              onClick={() => onCancel(item)}
            >
              {t('moderation.ideas.list.cancel')}
            </Button>
          </div>
        ) : null}
      </TableCell>
    </TableRow>
  )
}

export function IdeasList() {
  const { t } = useTranslation()
  const [status, setStatus] = useState<IdeaListStatus>('active')
  const [stockText, setStockText] = useState('')
  const stock = stockFilter(useDebounced(stockText, 300))
  const filter = useMemo(() => ({ status, stock }), [status, stock])
  const ideas = useIdeas(filter)
  const cancel = useCancelIdea()
  const [cancelling, setCancelling] = useState<IdeaItem | null>(null)
  const items = useMemo(() => ideas.data?.pages.flatMap((page) => page.items) ?? [], [ideas.data])
  const names = cancelling
    ? { code: cancelling.stock_code, username: cancelling.author_username }
    : { code: '', username: '' }

  return (
    <section aria-labelledby="ideas-list-title" className="flex flex-col gap-3">
      <h3 id="ideas-list-title" className="text-sm font-medium">
        {t('moderation.ideas.list.title')}
      </h3>
      <div className="flex flex-wrap items-center gap-2">
        <ToggleGroup
          type="single"
          value={status}
          aria-label={t('moderation.ideas.list.filters.status')}
          onValueChange={(value) => {
            if (ideaListStatuses.includes(value as IdeaListStatus)) setStatus(value as IdeaListStatus)
          }}
        >
          {ideaListStatuses.map((item) => (
            <ToggleGroupItem key={item} value={item}>
              {t(`moderation.ideas.list.filters.${item}`)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="relative ml-auto w-full sm:w-64">
          <SearchIcon className="pointer-events-none absolute top-2 left-2.5 size-4 text-muted-foreground" />
          <Input
            type="search"
            value={stockText}
            maxLength={13}
            spellCheck={false}
            onChange={(event) => setStockText(event.target.value)}
            placeholder={t('moderation.ideas.list.filters.stockPlaceholder')}
            aria-label={t('moderation.ideas.list.filters.stock')}
            className="h-8 pl-8 uppercase placeholder:normal-case"
          />
        </div>
      </div>
      {ideas.data ? (
        <div
          className={cn('flex flex-col gap-3 transition-opacity', ideas.isPlaceholderData && 'opacity-60')}
          aria-busy={ideas.isFetching}
        >
          {items.length > 0 ? (
            <Table>
              <caption className="sr-only">{t('moderation.ideas.list.caption')}</caption>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('moderation.ideas.list.cols.author')}</TableHead>
                  <TableHead>{t('moderation.ideas.list.cols.stock')}</TableHead>
                  <TableHead>{t('moderation.ideas.list.cols.levels')}</TableHead>
                  <TableHead>{t('moderation.ideas.list.cols.entry')}</TableHead>
                  <TableHead>{t('moderation.ideas.list.cols.status')}</TableHead>
                  <TableHead>{t('moderation.ideas.list.cols.change')}</TableHead>
                  <TableHead>{t('moderation.ideas.list.cols.followers')}</TableHead>
                  <TableHead>{t('moderation.ideas.list.cols.created')}</TableHead>
                  <TableHead>
                    <span className="sr-only">{t('moderation.ideas.list.cols.actions')}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <IdeaRow key={item.post_id} item={item} onCancel={setCancelling} />
                ))}
              </TableBody>
            </Table>
          ) : (
            <p className="border-y py-6 text-center text-row text-muted-foreground">
              {stock
                ? t('moderation.ideas.list.emptyFiltered', { code: stock })
                : t('moderation.ideas.list.empty')}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <span className="tabular text-xs text-muted-foreground" role="status">
              {t('moderation.ideas.list.shown', { count: items.length })}
            </span>
            {ideas.hasNextPage ? (
              <Button
                size="sm"
                variant="outline"
                disabled={ideas.isFetchingNextPage}
                onClick={() => void ideas.fetchNextPage()}
              >
                {ideas.isFetchingNextPage ? <LoaderCircleIcon className="animate-spin" /> : null}
                {t('moderation.ideas.list.loadMore')}
              </Button>
            ) : items.length > 0 ? (
              <span className="text-xs text-muted-foreground">{t('moderation.ideas.list.end')}</span>
            ) : null}
          </div>
        </div>
      ) : ideas.isError ? (
        <ErrorState error={ideas.error} onRetry={() => void ideas.refetch()} />
      ) : (
        <ListSkeleton rows={5} />
      )}
      <ReasonDialog
        open={cancelling !== null}
        title={t('moderation.ideas.list.cancelTitle', names)}
        description={t('moderation.ideas.list.cancelBody')}
        label={t('moderation.ideas.list.cancelReason')}
        hint={t('moderation.ideas.list.cancelHint')}
        min={VOID_REASON_MIN}
        max={VOID_REASON_MAX}
        action={t('moderation.ideas.list.cancel')}
        destructive
        pending={cancel.isPending}
        onClose={() => setCancelling(null)}
        onSubmit={(reason) => {
          if (!cancelling) return
          const target = cancelling
          cancel
            .mutateAsync({ postId: target.post_id, reason })
            .then(() => {
              toast.success(t('moderation.ideas.list.cancelled', { code: target.stock_code }))
              setCancelling(null)
            })
            .catch((error: unknown) => toast.error(errorText(error)))
        }}
      />
    </section>
  )
}
