import { useQueryClient } from '@tanstack/react-query'
import { LoaderCircleIcon } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { TimeInput } from '@/components/time-input'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/controls'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { format, formatDay, formatNumber } from '@/lib/time'

import { settingsKeys, useHolidayNotice, useSaveSettings } from '../hooks'
import {
  holidayNoticeProblems,
  holidayNoticeValue,
  readHolidayNotice,
  renderHolidayNotice,
  type HolidayNoticeField,
} from '../logic'
import {
  noticeLanguages,
  type HolidayNoticeConfig,
  type HolidayNoticeNext,
  type HolidayNoticeRecent,
  type SettingEntry,
} from '../types'
import { ChangedBy, FieldMessage, QueryContent, SettingsCard } from './settings-ui'

function dayRange(start: string, end: string) {
  return start === end
    ? formatDay(start, 'EEE, d MMM yyyy')
    : `${formatDay(start, 'EEE, d MMM')} – ${formatDay(end, 'EEE, d MMM yyyy')}`
}

function Preview({ next, config }: { next: HolidayNoticeNext | null; config: HolidayNoticeConfig }) {
  const { t } = useTranslation()
  if (!next) return <p className="text-sm text-muted-foreground">{t('system.holidayNotice.noUpcoming')}</p>
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm">
        {t('system.holidayNotice.upcoming', {
          days: dayRange(next.start_day, next.last_day),
          names: next.names.join(', '),
        })}
      </p>
      <p className="text-xs text-muted-foreground">
        {next.sent
          ? t('system.holidayNotice.alreadySent')
          : next.push_at
            ? t('system.holidayNotice.sendsAt', { time: format(next.push_at, 'EEEE, d MMM yyyy, HH.mm') })
            : null}{' '}
        {t('system.holidayNotice.stripUntil', { day: formatDay(next.reopen_day, 'EEEE, d MMM yyyy') })}
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {noticeLanguages.map((language) => (
          <div key={language} className="flex flex-col gap-1 rounded-md border px-3 py-2">
            <span className="text-xs text-muted-foreground">
              {t(`system.holidayNotice.language.${language}`)}
            </span>
            <p className="text-sm font-medium">
              {renderHolidayNotice(config.title[language], next.vars[language])}
            </p>
            <p className="text-sm">{renderHolidayNotice(config.body[language], next.vars[language])}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

function Recent({ items }: { items: HolidayNoticeRecent[] }) {
  const { t } = useTranslation()
  if (items.length === 0) return null
  return (
    <div className="flex flex-col gap-1.5 pt-2">
      <h3 className="text-sm font-medium">{t('system.holidayNotice.recentTitle')}</h3>
      <ul className="flex flex-col gap-1 text-sm">
        {items.map((item) => (
          <li key={item.start_day} className="flex flex-wrap gap-x-2">
            <span className="tabular">{dayRange(item.start_day, item.last_day)}</span>
            <span className="text-muted-foreground">{item.names.join(', ')}</span>
            <span className="tabular text-muted-foreground">
              {t('system.holidayNotice.recipients', {
                count: item.recipients,
                formatted: formatNumber(item.recipients),
              })}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function HolidayNoticeCard({ entry }: { entry: SettingEntry }) {
  const { t } = useTranslation()
  const client = useQueryClient()
  const save = useSaveSettings()
  const overview = useHolidayNotice()
  const [config, setConfig] = useState(() => readHolidayNotice(entry.value))
  const [showErrors, setShowErrors] = useState(false)
  const problems = holidayNoticeProblems(config)
  const problem = (field: HolidayNoticeField) =>
    showErrors && problems[field] ? t(`system.holidayNotice.problems.${problems[field]}`) : undefined

  const setText = (part: 'title' | 'body', language: 'id' | 'en', value: string) =>
    setConfig((current) => ({ ...current, [part]: { ...current[part], [language]: value } }))

  const submit = () => {
    setShowErrors(true)
    if (Object.keys(problems).length > 0) return
    save.mutate(
      { 'market.holiday_notice': holidayNoticeValue(config) },
      { onSuccess: () => void client.invalidateQueries({ queryKey: settingsKeys.holidayNotice }) },
    )
  }

  return (
    <SettingsCard title={t('system.holidayNotice.title')} subtitle={t('system.holidayNotice.subtitle')}>
      <label className="flex items-center gap-2 text-sm">
        <Switch
          checked={config.enabled}
          aria-label={t('system.holidayNotice.enabled')}
          onCheckedChange={(enabled) => setConfig((current) => ({ ...current, enabled }))}
        />
        {t('system.holidayNotice.enabled')}
      </label>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="holiday-notice-time">{t('system.holidayNotice.pushTime')}</Label>
        <TimeInput
          id="holiday-notice-time"
          value={config.push_time}
          aria-invalid={problem('push_time') ? true : undefined}
          onValueChange={(push_time) => setConfig((current) => ({ ...current, push_time }))}
        />
        <FieldMessage error={problem('push_time')} hint={t('system.holidayNotice.pushTimeHint')} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {noticeLanguages.map((language) => (
          <div key={language} className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`holiday-notice-title-${language}`}>
                {t(`system.holidayNotice.titleLabel.${language}`)}
              </Label>
              <Input
                id={`holiday-notice-title-${language}`}
                maxLength={60}
                value={config.title[language]}
                aria-invalid={problem(`title.${language}`) ? true : undefined}
                onChange={(event) => setText('title', language, event.target.value)}
              />
              <FieldMessage error={problem(`title.${language}`)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`holiday-notice-body-${language}`}>
                {t(`system.holidayNotice.bodyLabel.${language}`)}
              </Label>
              <Textarea
                id={`holiday-notice-body-${language}`}
                rows={2}
                maxLength={200}
                value={config.body[language]}
                aria-invalid={problem(`body.${language}`) ? true : undefined}
                onChange={(event) => setText('body', language, event.target.value)}
              />
              <FieldMessage error={problem(`body.${language}`)} />
            </div>
          </div>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">{t('system.holidayNotice.placeholders')}</p>
      <div className="flex flex-col gap-2 border-t pt-3">
        <h3 className="text-sm font-medium">{t('system.holidayNotice.previewTitle')}</h3>
        <QueryContent query={overview}>
          {(data) => (
            <>
              <Preview next={data.next} config={config} />
              <Recent items={data.recent} />
            </>
          )}
        </QueryContent>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button disabled={save.isPending} onClick={submit}>
          {save.isPending ? <LoaderCircleIcon className="animate-spin" /> : null}
          {t('system.holidayNotice.save')}
        </Button>
        <ChangedBy entry={entry} />
      </div>
    </SettingsCard>
  )
}
