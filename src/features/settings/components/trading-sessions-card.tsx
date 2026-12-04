import { LoaderCircleIcon, PlusIcon, XIcon } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

import { useSaveSettings } from '../hooks'
import {
  MAX_SESSIONS_PER_DAY,
  readSessions,
  sessionsValue,
  validSessions,
  weekdays,
  type TradingSession,
} from '../logic'
import type { SettingEntry } from '../types'
import { ChangedBy, SettingsCard } from './settings-ui'
import { weekdayName } from './weekday-name'

export function TradingSessionsCard({ entry }: { entry: SettingEntry }) {
  const { t, i18n } = useTranslation()
  const save = useSaveSettings()
  const [days, setDays] = useState(() => readSessions(entry.value))
  const [showErrors, setShowErrors] = useState(false)

  const change = (day: number, sessions: TradingSession[]) =>
    setDays((current) => ({ ...current, [day]: sessions }))
  const sessionsOf = (day: number) => days[day] ?? []

  const add = (day: number) => {
    const sessions = sessionsOf(day)
    const last = sessions.at(-1)
    change(day, [
      ...sessions,
      last ? { opens: last.closes, closes: '' } : { opens: '09:00', closes: '12:00' },
    ])
  }

  const submit = () => {
    setShowErrors(true)
    if (weekdays.some((day) => !validSessions(sessionsOf(day)))) return
    save.mutate({ 'market.sessions': sessionsValue(days) })
  }

  return (
    <SettingsCard title={t('system.marketSessions.title')} subtitle={t('system.marketSessions.subtitle')}>
      <div className="flex flex-col divide-y">
        {weekdays.map((day) => {
          const sessions = sessionsOf(day)
          const name = weekdayName(day, i18n.language)
          const invalid = showErrors && !validSessions(sessions)
          return (
            <div key={day} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2">
              <span className="w-24 text-sm font-medium capitalize">{name}</span>
              {sessions.length === 0 ? (
                <span className="text-sm text-muted-foreground">{t('system.marketSessions.noSession')}</span>
              ) : null}
              {sessions.map((session, index) => {
                const label = t('system.marketSessions.session', { number: index + 1 })
                const update = (patch: Partial<TradingSession>) =>
                  change(
                    day,
                    sessions.map((item, position) => (position === index ? { ...item, ...patch } : item)),
                  )
                return (
                  <div key={index} className="flex items-center gap-1.5">
                    <Input
                      aria-label={`${name} ${label} ${t('system.marketSessions.opensAt')}`}
                      className="tabular w-20 text-center"
                      inputMode="numeric"
                      maxLength={5}
                      placeholder="HH:MM"
                      value={session.opens}
                      aria-invalid={invalid ? true : undefined}
                      onChange={(event) => update({ opens: event.target.value })}
                    />
                    <span aria-hidden="true">–</span>
                    <Input
                      aria-label={`${name} ${label} ${t('system.marketSessions.closesAt')}`}
                      className="tabular w-20 text-center"
                      inputMode="numeric"
                      maxLength={5}
                      placeholder="HH:MM"
                      value={session.closes}
                      aria-invalid={invalid ? true : undefined}
                      onChange={(event) => update({ closes: event.target.value })}
                    />
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`${name}: ${t('system.marketSessions.remove', { number: index + 1 })}`}
                      onClick={() =>
                        change(
                          day,
                          sessions.filter((_, position) => position !== index),
                        )
                      }
                    >
                      <XIcon />
                    </Button>
                  </div>
                )
              })}
              {sessions.length < MAX_SESSIONS_PER_DAY ? (
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`${name}: ${t('system.marketSessions.add')}`}
                  onClick={() => add(day)}
                >
                  <PlusIcon />
                  {t('system.marketSessions.add')}
                </Button>
              ) : null}
              {invalid ? (
                <p className="w-full text-xs text-destructive">{t('system.marketSessions.invalid')}</p>
              ) : null}
            </div>
          )
        })}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button disabled={save.isPending} onClick={submit}>
          {save.isPending ? <LoaderCircleIcon className="animate-spin" /> : null}
          {t('system.marketSessions.save')}
        </Button>
        <ChangedBy entry={entry} />
      </div>
    </SettingsCard>
  )
}
