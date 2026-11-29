import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Confirm } from '@/features/nasabah/components/confirm'
import { useNow } from '@/hooks/use-now'
import { errorText } from '@/lib/error-text'
import { formatDay, formatNumber, stamp } from '@/lib/time'
import { cn } from '@/lib/utils'

import { useReviewGap } from '../hooks'
import { formatChange, formatPrice } from '../logic'
import type { GapDecision, IdeasOverview, PriceGap } from '../types'

type Review = { gap: PriceGap; decision: GapDecision }

const gapDay = (gap: PriceGap) => formatDay(gap.trade_date, 'd MMM yyyy')

export function PriceGaps({ overview }: { overview: IdeasOverview }) {
  const { t } = useTranslation()
  const review = useReviewGap()
  const [current, setCurrent] = useState<Review | null>(null)
  const now = useNow(60_000).getTime()
  if (overview.gaps.length === 0) return null
  const args = current
    ? { code: current.gap.code, date: gapDay(current.gap), ideas: formatNumber(current.gap.ideas) }
    : { code: '', date: '', ideas: '' }
  const confirmed = current?.decision === 'confirmed'

  return (
    <section aria-labelledby="ideas-gaps-title" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h3 id="ideas-gaps-title" className="text-sm font-medium">
          {t('moderation.ideas.gaps.title')}
        </h3>
        <p className="max-w-3xl text-xs text-muted-foreground">
          {t('moderation.ideas.gaps.hint', { threshold: formatNumber(overview.config.gap_threshold) })}
        </p>
      </div>
      <Table>
        <caption className="sr-only">{t('moderation.ideas.gaps.caption')}</caption>
        <TableHeader>
          <TableRow>
            <TableHead>{t('moderation.ideas.gaps.cols.stock')}</TableHead>
            <TableHead>{t('moderation.ideas.gaps.cols.date')}</TableHead>
            <TableHead>{t('moderation.ideas.gaps.cols.price')}</TableHead>
            <TableHead>{t('moderation.ideas.gaps.cols.change')}</TableHead>
            <TableHead>{t('moderation.ideas.gaps.cols.ideas')}</TableHead>
            <TableHead>{t('moderation.ideas.gaps.cols.deadline')}</TableHead>
            <TableHead>
              <span className="sr-only">{t('moderation.ideas.gaps.cols.actions')}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {overview.gaps.map((gap) => {
            const late = gap.review_until !== null && Date.parse(gap.review_until) < now
            const label = { code: gap.code, date: gapDay(gap) }
            return (
              <TableRow key={`${gap.code}-${gap.trade_date}`}>
                <TableCell className="py-2 font-mono text-row font-medium">${gap.code}</TableCell>
                <TableCell className="py-2 text-row">{gapDay(gap)}</TableCell>
                <TableCell className="tabular py-2 text-row">
                  {formatPrice(gap.prev_close)} → {formatPrice(gap.close)}
                </TableCell>
                <TableCell className="tabular py-2 text-row">{formatChange(gap.change_pct)}</TableCell>
                <TableCell className="tabular py-2 text-row">{formatNumber(gap.ideas)}</TableCell>
                <TableCell className={cn('py-2 text-xs', late ? 'text-warning' : 'text-muted-foreground')}>
                  {gap.review_until ? stamp(gap.review_until) : '–'}
                </TableCell>
                <TableCell className="py-2">
                  <div className="flex justify-end gap-1">
                    <Button
                      size="xs"
                      variant="outline"
                      aria-label={t('moderation.ideas.gaps.confirmLabel', label)}
                      onClick={() => setCurrent({ gap, decision: 'confirmed' })}
                    >
                      {t('moderation.ideas.gaps.confirm')}
                    </Button>
                    <Button
                      size="xs"
                      variant="outline"
                      aria-label={t('moderation.ideas.gaps.dismissLabel', label)}
                      onClick={() => setCurrent({ gap, decision: 'dismissed' })}
                    >
                      {t('moderation.ideas.gaps.dismiss')}
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
      <Confirm
        open={current !== null}
        title={
          confirmed
            ? t('moderation.ideas.gaps.confirmTitle', args)
            : t('moderation.ideas.gaps.dismissTitle', args)
        }
        body={
          confirmed
            ? t('moderation.ideas.gaps.confirmBody', args)
            : t('moderation.ideas.gaps.dismissBody', args)
        }
        action={confirmed ? t('moderation.ideas.gaps.confirm') : t('moderation.ideas.gaps.dismiss')}
        destructive={confirmed}
        pending={review.isPending}
        onClose={() => setCurrent(null)}
        onConfirm={() => {
          if (!current) return
          const { gap, decision } = current
          review
            .mutateAsync({ code: gap.code, date: gap.trade_date, decision })
            .then(() => {
              toast.success(
                decision === 'confirmed'
                  ? t('moderation.ideas.gaps.confirmed', { code: gap.code })
                  : t('moderation.ideas.gaps.dismissed', { code: gap.code }),
              )
              setCurrent(null)
            })
            .catch((error: unknown) => {
              toast.error(errorText(error))
              setCurrent(null)
            })
        }}
      />
    </section>
  )
}
