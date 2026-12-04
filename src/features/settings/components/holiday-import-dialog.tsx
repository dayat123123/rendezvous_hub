import { useQueryClient } from '@tanstack/react-query'
import { DownloadIcon, FileSpreadsheetIcon, LoaderCircleIcon, UploadIcon } from 'lucide-react'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { errorText } from '@/lib/error-text'
import { readTable, saveWorkbook, type Workbook } from '@/lib/spreadsheet'
import { formatDay, formatNumber } from '@/lib/time'
import { cn } from '@/lib/utils'

import { settingsApi } from '../api'
import {
  HOLIDAY_IMPORT_MAX_ROWS,
  holidayImportPreview,
  holidayYears,
  type HolidayImportPreview,
  type HolidayImportStatus,
} from '../holiday-import'
import { settingsKeys, useImportHolidays } from '../hooks'
import type { HolidayKind } from '../types'
import { useHolidayHeader } from './holiday-header'

const statuses: HolidayImportStatus[] = ['new', 'update', 'same', 'duplicate', 'invalid']

const statusTone: Record<HolidayImportStatus, string> = {
  new: 'text-success',
  update: 'text-warning',
  same: 'text-muted-foreground',
  duplicate: 'text-muted-foreground',
  invalid: 'text-destructive',
}

function useTemplate(): Workbook {
  const { t } = useTranslation()
  const header = useHolidayHeader()
  return [
    { sheet: t('system.holidayImport.templateSheet'), data: [header], widths: [14, 44, 18] },
    {
      sheet: t('system.holidayImport.guideSheet'),
      data: (['guide1', 'guide2', 'guide3', 'guide4', 'guide5', 'guide6'] as const).map((key) => [
        t(`system.holidayImport.${key}`, { max: formatNumber(HOLIDAY_IMPORT_MAX_ROWS) }),
      ]),
      widths: [110],
    },
  ]
}

function PreviewTable({ preview }: { preview: HolidayImportPreview }) {
  const { t } = useTranslation()
  const kind = (value: HolidayKind) => t(`settings.holidayKinds.${value}`)
  return (
    <div className="max-h-72 overflow-y-auto rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-16">{t('system.holidayImport.colLine')}</TableHead>
            <TableHead className="w-36">{t('system.holidayImport.colDay')}</TableHead>
            <TableHead>{t('settings.holidayName')}</TableHead>
            <TableHead className="w-32">{t('settings.holidayKind')}</TableHead>
            <TableHead>{t('system.holidayImport.colStatus')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {preview.rows.map((row) => (
            <TableRow key={row.line}>
              <TableCell className="tabular text-xs text-muted-foreground">{row.line}</TableCell>
              <TableCell className="tabular">
                {row.day ? formatDay(row.day, 'EEE, d MMM yyyy') : '–'}
              </TableCell>
              <TableCell className="whitespace-normal">{row.name || '–'}</TableCell>
              <TableCell>{row.kind ? kind(row.kind) : '–'}</TableCell>
              <TableCell className={cn('text-row whitespace-normal', statusTone[row.status])}>
                {t(`system.holidayImport.status.${row.status}`)}
                {row.problem ? ` · ${t(`system.holidayImport.problems.${row.problem}`)}` : null}
                {row.current
                  ? ` · ${t('system.holidayImport.updateFrom', { name: row.current.name, kind: kind(row.current.kind) })}`
                  : null}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

export function HolidayImportDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation()
  const client = useQueryClient()
  const run = useImportHolidays()
  const template = useTemplate()
  const input = useRef<HTMLInputElement>(null)
  const [fileName, setFileName] = useState<string | null>(null)
  const [preview, setPreview] = useState<HolidayImportPreview | null>(null)
  const [reading, setReading] = useState(false)
  const [failure, setFailure] = useState<unknown>(null)

  const close = () => {
    setFileName(null)
    setPreview(null)
    setFailure(null)
    onClose()
  }

  const choose = async (file: File | undefined) => {
    if (!file) return
    setReading(true)
    setFailure(null)
    try {
      const table = await readTable(file)
      const existing = await Promise.all(
        holidayYears(table).map((year) =>
          client.fetchQuery({
            queryKey: settingsKeys.holidays(year),
            queryFn: () => settingsApi.holidays(year),
          }),
        ),
      )
      setPreview(holidayImportPreview(table, existing.flat()))
      setFileName(file.name)
    } catch (error) {
      setPreview(null)
      setFailure(error)
    } finally {
      setReading(false)
      if (input.current) input.current.value = ''
    }
  }

  const blocked = !preview || preview.tooMany || preview.payload.length === 0
  return (
    <Dialog open={open} onOpenChange={(next) => !next && !run.isPending && close()}>
      <DialogContent className="sm:max-w-3xl" closeLabel={t('app.close')}>
        <DialogHeader>
          <DialogTitle>{t('system.holidayImport.title')}</DialogTitle>
          <DialogDescription>
            {t('system.holidayImport.hint', { max: formatNumber(HOLIDAY_IMPORT_MAX_ROWS) })}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={input}
            type="file"
            accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
            className="sr-only"
            aria-label={t('system.holidayImport.chooseFile')}
            onChange={(event) => void choose(event.target.files?.[0])}
          />
          <Button
            variant="outline"
            disabled={reading || run.isPending}
            onClick={() => input.current?.click()}
          >
            {reading ? <LoaderCircleIcon className="animate-spin" /> : <FileSpreadsheetIcon />}
            {preview ? t('system.holidayImport.chooseAnother') : t('system.holidayImport.chooseFile')}
          </Button>
          <Button
            variant="ghost"
            onClick={() =>
              void saveWorkbook('template-hari-libur.xlsx', template).catch((error: unknown) =>
                toast.error(errorText(error)),
              )
            }
          >
            <DownloadIcon />
            {t('system.holidayImport.template')}
          </Button>
          {fileName ? (
            <span className="min-w-0 truncate text-xs text-muted-foreground">
              {t('system.holidayImport.fileLabel', { name: fileName })}
            </span>
          ) : null}
        </div>
        {failure ? (
          <p role="alert" className="text-row text-destructive">
            {errorText(failure)}
          </p>
        ) : null}
        {preview ? (
          <div className="flex min-h-0 flex-col gap-3">
            <p role="status" className="flex flex-wrap gap-x-4 gap-y-1 text-row">
              {statuses.map((status) => (
                <span key={status} className={statusTone[status]}>
                  {t(`system.holidayImport.status.${status}`)}{' '}
                  <span className="tabular font-medium">{formatNumber(preview.counts[status])}</span>
                </span>
              ))}
            </p>
            {preview.tooMany ? (
              <p role="alert" className="text-row text-destructive">
                {t('system.holidayImport.tooMany', { max: formatNumber(HOLIDAY_IMPORT_MAX_ROWS) })}
              </p>
            ) : preview.payload.length === 0 ? (
              <p className="text-row text-muted-foreground">{t('system.holidayImport.nothing')}</p>
            ) : preview.counts.invalid > 0 ? (
              <p className="text-row text-muted-foreground">{t('system.holidayImport.skipInvalid')}</p>
            ) : null}
            {preview.rows.length > 0 ? <PreviewTable preview={preview} /> : null}
          </div>
        ) : null}
        <DialogFooter>
          <Button type="button" variant="ghost" disabled={run.isPending} onClick={close}>
            {t('app.cancel')}
          </Button>
          <Button
            disabled={blocked || run.isPending}
            onClick={() =>
              preview &&
              run.mutate(preview.payload, {
                onSuccess: (result) => {
                  toast.success(
                    t('system.holidayImport.imported', { added: result.added, updated: result.updated }),
                  )
                  close()
                },
                onError: (error) => toast.error(errorText(error)),
              })
            }
          >
            {run.isPending ? <LoaderCircleIcon className="animate-spin" /> : <UploadIcon />}
            {t('system.holidayImport.importAction', { count: preview?.payload.length ?? 0 })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
