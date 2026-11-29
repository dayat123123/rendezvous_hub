import { TriangleAlertIcon } from 'lucide-react'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { LockedForm } from '@/components/locked-form'
import { Switch } from '@/components/ui/controls'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FieldMessage, QueryContent } from '@/features/settings/components/settings-ui'
import { useLockedEdit } from '@/hooks/use-locked-edit'
import { errorText } from '@/lib/error-text'
import { formatNumber, minutesLabel, stamp } from '@/lib/time'
import { cn } from '@/lib/utils'

import { useMediaSignals, useSetMediaSignals } from '../hooks'
import {
  DUPLICATE_ACCOUNTS,
  DUPLICATE_HOURS,
  heldEntries,
  queueAge,
  queueStale,
  sameSignals,
  SIGNAL_NOTE_MAX,
  SIGNAL_QUEUE_STALE_MINUTES,
  signalReasonKinds,
  signalsForm,
  signalsPayload,
  signalsProblems,
  type MediaSignalsConfig,
  type MediaSignalsView,
  type SignalsField,
  type SignalsForm,
  type SignalSwitch,
} from '../media-signals'
import { PolicyCard } from './policy-ui'

const switchFields = {
  enabled: { label: 'enabled', hint: 'enabledHint' },
  ocr: { label: 'ocr', hint: 'ocrHint' },
  qr: { label: 'qr', hint: 'qrHint' },
  duplicates: { label: 'duplicates', hint: 'duplicatesHint' },
  blocklist: { label: 'blocklist', hint: 'blocklistHint' },
} as const

const numberFields = {
  duplicate_accounts: {
    label: 'duplicateAccounts',
    hint: 'duplicateAccountsHint',
    range: DUPLICATE_ACCOUNTS,
  },
  duplicate_hours: { label: 'duplicateHours', hint: 'duplicateHoursHint', range: DUPLICATE_HOURS },
} as const

function SwitchField({
  field,
  checked,
  onChange,
}: {
  field: SignalSwitch
  checked: boolean
  onChange: (value: boolean) => void
}) {
  const { t } = useTranslation()
  const keys = switchFields[field]
  return (
    <label className="flex items-start gap-2 text-sm">
      <Switch
        className="mt-0.5"
        checked={checked}
        aria-label={t(`policy.signals.fields.${keys.label}`)}
        onCheckedChange={onChange}
      />
      <span className="flex flex-col">
        <span className="font-medium">{t(`policy.signals.fields.${keys.label}`)}</span>
        <span className="text-xs text-muted-foreground">{t(`policy.signals.fields.${keys.hint}`)}</span>
      </span>
    </label>
  )
}

function NumberField({
  id,
  field,
  value,
  invalid,
  onChange,
}: {
  id: string
  field: SignalsField
  value: string
  invalid: boolean
  onChange: (value: string) => void
}) {
  const { t } = useTranslation()
  const keys = numberFields[field]
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={`${id}-${field}`}>{t(`policy.signals.fields.${keys.label}`)}</Label>
      <Input
        id={`${id}-${field}`}
        className="sm:max-w-32"
        inputMode="numeric"
        autoComplete="off"
        maxLength={4}
        value={value}
        aria-invalid={invalid ? true : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      <FieldMessage
        error={invalid ? t('policy.signals.problems.range', keys.range) : undefined}
        hint={t(`policy.signals.fields.${keys.hint}`, keys.range)}
      />
    </div>
  )
}

function SignalsSettingsForm({ config }: { config: MediaSignalsConfig }) {
  const { t } = useTranslation()
  const id = useId()
  const lock = useLockedEdit()
  const save = useSetMediaSignals()
  const [form, setForm] = useState<SignalsForm>(() => signalsForm(config))
  const [checked, setChecked] = useState(false)
  const problems = signalsProblems(form)
  const payload = signalsPayload(form)
  const dirty = payload === null || !sameSignals(payload, config)
  const set =
    <K extends keyof SignalsForm>(key: K) =>
    (value: SignalsForm[K]) =>
      setForm((current) => ({ ...current, [key]: value }))
  const turningOff = config.enabled && !form.enabled
  return (
    <LockedForm
      lock={lock}
      name={t('policy.signals.title')}
      className="flex flex-col gap-4"
      autoComplete="off"
      reason={{
        label: t('policy.signals.note'),
        hint: t('policy.signals.noteHint'),
        min: 0,
        max: SIGNAL_NOTE_MAX,
      }}
      confirmTitle={t('policy.signals.confirmTitle')}
      confirmBody={turningOff ? t('policy.signals.confirmOff') : t('policy.signals.confirmBody')}
      destructive={turningOff}
      saving={save.isPending}
      canSave={!save.isPending && dirty}
      onCheck={() => {
        setChecked(true)
        return payload !== null
      }}
      onReset={() => {
        setForm(signalsForm(config))
        setChecked(false)
      }}
      onSave={(note) => {
        if (!payload) return Promise.resolve(false)
        return save.mutateAsync({ config: payload, note: note?.trim() || null }).then((next) => {
          setForm(signalsForm(next.config))
          setChecked(false)
          toast.success(t('policy.signals.saved'))
          return true
        })
      }}
      onError={(failure) => toast.error(errorText(failure))}
      status={
        lock.editing ? (
          <span className={cn('text-xs', dirty ? 'text-warning' : 'text-muted-foreground')}>
            {dirty ? t('policy.signals.unsaved') : t('policy.signals.upToDate')}
          </span>
        ) : null
      }
    >
      <SwitchField field="enabled" checked={form.enabled} onChange={set('enabled')} />
      <div className="flex max-w-3xl flex-col gap-3 border-l pl-4">
        <SwitchField field="ocr" checked={form.ocr} onChange={set('ocr')} />
        <SwitchField field="qr" checked={form.qr} onChange={set('qr')} />
        <SwitchField field="duplicates" checked={form.duplicates} onChange={set('duplicates')} />
        <div className="grid gap-4 pl-11 sm:grid-cols-2">
          {(['duplicate_accounts', 'duplicate_hours'] as const).map((field) => (
            <NumberField
              key={field}
              id={id}
              field={field}
              value={form[field]}
              invalid={checked && problems[field] === true}
              onChange={set(field)}
            />
          ))}
        </div>
        <SwitchField field="blocklist" checked={form.blocklist} onChange={set('blocklist')} />
      </div>
    </LockedForm>
  )
}

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="tabular text-row">{children}</dd>
    </div>
  )
}

function SignalsStatus({ data }: { data: MediaSignalsView }) {
  const { t } = useTranslation()
  const age = queueAge(data.queue.oldest_pending_at)
  const stale = queueStale(age)
  const reasonLabel = (reason: string) =>
    (signalReasonKinds as readonly string[]).includes(reason)
      ? t(`policy.signals.reasons.${reason as (typeof signalReasonKinds)[number]}`)
      : reason
  return (
    <div className="flex flex-col gap-2" role="group" aria-label={t('policy.signals.status.label')}>
      <dl className="grid max-w-3xl grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label={t('policy.signals.status.pending')}>
          <span className={cn(stale && 'text-warning')}>{formatNumber(data.queue.pending)}</span>
          {age !== null ? (
            <span className="block text-xs text-muted-foreground">
              {t('policy.signals.status.oldest', { age: minutesLabel(age) })}
            </span>
          ) : null}
        </Stat>
        <Stat label={t('policy.signals.status.done')}>{formatNumber(data.queue.done_24h)}</Stat>
        <Stat label={t('policy.signals.status.failed')}>
          <span className={cn(data.queue.failed_24h > 0 && 'text-warning')}>
            {formatNumber(data.queue.failed_24h)}
          </span>
        </Stat>
        <Stat label={t('policy.signals.status.blocklist')}>
          {t('policy.signals.status.blocklistValue', {
            count: data.blocklist,
            value: formatNumber(data.blocklist),
          })}
        </Stat>
      </dl>
      {stale ? (
        <p className="flex max-w-3xl items-start gap-1.5 text-xs text-warning">
          <TriangleAlertIcon className="mt-px size-3.5 shrink-0" aria-hidden="true" />
          {t('policy.signals.status.stale', { minutes: SIGNAL_QUEUE_STALE_MINUTES })}
        </p>
      ) : null}
      <div className="flex flex-col gap-0.5">
        <p className="text-xs text-muted-foreground">{t('policy.signals.status.held')}</p>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-row">
          {heldEntries(data.held_7d).map(([reason, value]) => (
            <li key={reason}>
              {reasonLabel(reason)} <span className="tabular font-medium">{formatNumber(value)}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

export function MediaSignalsCard() {
  const { t } = useTranslation()
  const signals = useMediaSignals()
  return (
    <PolicyCard title={t('policy.signals.title')} subtitle={t('policy.signals.subtitle')}>
      <QueryContent query={signals}>
        {(data) => (
          <>
            <SignalsStatus data={data} />
            {data.updated_at ? (
              <p className="text-xs text-muted-foreground">
                {data.updated_by
                  ? t('settings.lastChangedBy', { time: stamp(data.updated_at), name: data.updated_by })
                  : t('settings.lastChanged', { time: stamp(data.updated_at) })}
              </p>
            ) : null}
            <SignalsSettingsForm key={JSON.stringify(data.config)} config={data.config} />
            <ul className="flex max-w-3xl list-disc flex-col gap-1 pl-5 text-xs text-muted-foreground">
              <li>{t('policy.signals.points.after')}</li>
              <li>{t('policy.signals.points.hold')}</li>
              <li>{t('policy.signals.points.cs')}</li>
              <li>{t('policy.signals.points.blocklist')}</li>
              <li>{t('policy.signals.points.oss')}</li>
            </ul>
          </>
        )}
      </QueryContent>
    </PolicyCard>
  )
}
