import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { LockedForm } from '@/components/locked-form'
import { Checkbox, Switch } from '@/components/ui/controls'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { FieldMessage, SettingsCard } from '@/features/settings/components/settings-ui'
import { useLockedEdit } from '@/hooks/use-locked-edit'
import { errorText } from '@/lib/error-text'
import { formatNumber } from '@/lib/time'

import { useSavePriceAlertsConfig } from '../hooks'
import {
  configFromDraft,
  draftFromConfig,
  draftProblems,
  parseExcluded,
  sameConfig,
  toggleExpiry,
} from '../logic'
import {
  EXCLUDED_MAX,
  priceAlertExpiryOptions,
  type PriceAlertsConfig,
  type PriceAlertsDraft,
  type PriceAlertsField,
  type PriceAlertsProblem,
} from '../types'

type NumberField = Exclude<PriceAlertsField, 'expiryDays' | 'excluded'>

type NumberKey = 'max_active' | 'max_per_stock' | 'max_stocks' | 'stale_minutes' | 'retention_days'

const numberFields: { field: NumberField; config: NumberKey }[] = [
  { field: 'maxActive', config: 'max_active' },
  { field: 'maxPerStock', config: 'max_per_stock' },
  { field: 'maxStocks', config: 'max_stocks' },
  { field: 'staleMinutes', config: 'stale_minutes' },
  { field: 'retentionDays', config: 'retention_days' },
]

function useProblemText() {
  const { t } = useTranslation()
  return (field: PriceAlertsField, problem: PriceAlertsProblem | undefined) => {
    if (!problem) return undefined
    if (problem.code === 'aboveActive') return t('moderation.priceAlerts.settings.errors.aboveActive')
    switch (field) {
      case 'expiryDays':
        return problem.code === 'tooMany'
          ? t('moderation.priceAlerts.settings.errors.expiryTooMany')
          : t('moderation.priceAlerts.settings.errors.expiryRequired')
      case 'excluded':
        return problem.code === 'tooMany'
          ? t('moderation.priceAlerts.settings.errors.excludedTooMany')
          : t('moderation.priceAlerts.settings.errors.excludedInvalid', { codes: problem.codes ?? '' })
      default:
        return t(`moderation.priceAlerts.settings.errors.${field}`)
    }
  }
}

function SettingField({
  id,
  field,
  value,
  error,
  onChange,
}: {
  id: string
  field: NumberField
  value: string
  error?: string
  onChange: (value: string) => void
}) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={`${id}-${field}`}>{t(`moderation.priceAlerts.settings.${field}`)}</Label>
      <Input
        id={`${id}-${field}`}
        className="sm:max-w-40"
        autoComplete="off"
        inputMode="numeric"
        maxLength={6}
        value={value}
        aria-invalid={error ? true : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      <FieldMessage error={error} hint={t(`moderation.priceAlerts.settings.${field}Hint`)} />
    </div>
  )
}

function SettingsForm({ config }: { config: PriceAlertsConfig }) {
  const { t } = useTranslation()
  const id = useId()
  const save = useSavePriceAlertsConfig()
  const lock = useLockedEdit()
  const problemText = useProblemText()
  const [draft, setDraft] = useState<PriceAlertsDraft>(() => draftFromConfig(config))
  const [touched, setTouched] = useState(false)
  const problems = draftProblems(draft)
  const valid = Object.keys(problems).length === 0
  const next = configFromDraft(draft)
  const unchanged = valid && sameConfig(next, config)
  const shown = (field: PriceAlertsField) => (touched ? problemText(field, problems[field]) : undefined)
  const set =
    <K extends keyof PriceAlertsDraft>(key: K) =>
    (value: PriceAlertsDraft[K]) =>
      setDraft((current) => ({ ...current, [key]: value }))
  const excludedCount = parseExcluded(draft.excluded).length
  const toggled = draft.enabled !== config.enabled

  return (
    <LockedForm
      lock={lock}
      name={t('moderation.priceAlerts.settings.title')}
      className="flex flex-col gap-4"
      autoComplete="off"
      confirmTitle={t('moderation.priceAlerts.settings.confirmTitle')}
      confirmBody={
        toggled
          ? draft.enabled
            ? t('moderation.priceAlerts.settings.confirmOn')
            : t('moderation.priceAlerts.settings.confirmOff')
          : t('moderation.priceAlerts.settings.confirmBody')
      }
      destructive={config.enabled && !draft.enabled}
      saving={save.isPending}
      canSave={!save.isPending && !unchanged}
      onCheck={() => {
        setTouched(true)
        return valid
      }}
      onReset={() => {
        setDraft(draftFromConfig(config))
        setTouched(false)
      }}
      onSave={() =>
        save.mutateAsync(next).then((saved) => {
          setDraft(draftFromConfig(saved.config))
          setTouched(false)
          toast.success(t('moderation.priceAlerts.settings.saved'))
          return true
        })
      }
      onError={(failure) => toast.error(errorText(failure))}
    >
      <label className="flex items-start gap-2 text-sm">
        <Switch
          checked={draft.enabled}
          aria-label={t('moderation.priceAlerts.settings.enabled')}
          onCheckedChange={set('enabled')}
        />
        <span className="flex flex-col">
          <span className="font-medium">{t('moderation.priceAlerts.settings.enabled')}</span>
          <span className="text-xs text-muted-foreground">
            {t('moderation.priceAlerts.settings.enabledHint')}
          </span>
        </span>
      </label>
      <div className="grid max-w-4xl gap-4 sm:grid-cols-2">
        {numberFields.slice(0, 3).map(({ field }) => (
          <SettingField
            key={field}
            id={id}
            field={field}
            value={draft[field]}
            error={shown(field)}
            onChange={set(field)}
          />
        ))}
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-sm font-medium">
            {t('moderation.priceAlerts.settings.expiryDays')}
          </legend>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {priceAlertExpiryOptions.map((days) => (
              <label key={days} className="inline-flex items-center gap-2 text-row">
                <Checkbox
                  checked={draft.expiryDays.includes(days)}
                  onCheckedChange={(value) =>
                    set('expiryDays')(toggleExpiry(draft.expiryDays, days, value === true))
                  }
                />
                {t('moderation.priceAlerts.settings.expiryOption', { days })}
              </label>
            ))}
          </div>
          <FieldMessage
            error={shown('expiryDays')}
            hint={t('moderation.priceAlerts.settings.expiryDaysHint')}
          />
        </fieldset>
        {numberFields.slice(3).map(({ field }) => (
          <SettingField
            key={field}
            id={id}
            field={field}
            value={draft[field]}
            error={shown(field)}
            onChange={set(field)}
          />
        ))}
      </div>
      <div className="flex max-w-4xl flex-col gap-1.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <Label htmlFor={`${id}-excluded`}>{t('moderation.priceAlerts.settings.excluded')}</Label>
          <span className="tabular text-xs text-muted-foreground">
            {t('moderation.priceAlerts.settings.excludedCount', { count: excludedCount })}
          </span>
        </div>
        <Textarea
          id={`${id}-excluded`}
          rows={3}
          spellCheck={false}
          className="font-mono text-row uppercase"
          value={draft.excluded}
          aria-invalid={shown('excluded') ? true : undefined}
          onChange={(event) => set('excluded')(event.target.value)}
        />
        <FieldMessage
          error={shown('excluded')}
          hint={t('moderation.priceAlerts.settings.excludedHint', { max: EXCLUDED_MAX })}
        />
      </div>
    </LockedForm>
  )
}

function SettingsView({ config }: { config: PriceAlertsConfig }) {
  const { t } = useTranslation()
  const rows: { label: string; value: string }[] = [
    {
      label: t('moderation.priceAlerts.settings.enabled'),
      value: config.enabled
        ? t('moderation.priceAlerts.settings.on')
        : t('moderation.priceAlerts.settings.off'),
    },
    ...numberFields.map(({ field, config: key }) => ({
      label: t(`moderation.priceAlerts.settings.${field}`),
      value: formatNumber(config[key]),
    })),
    {
      label: t('moderation.priceAlerts.settings.expiryDays'),
      value: config.expiry_days
        .map((days) => t('moderation.priceAlerts.settings.expiryOption', { days }))
        .join(', '),
    },
  ]
  return (
    <div className="flex flex-col gap-3">
      <dl className="grid max-w-4xl gap-3 sm:grid-cols-2">
        {rows.map((row) => (
          <div key={row.label} className="flex min-w-0 flex-col gap-0.5">
            <dt className="text-xs text-muted-foreground">{row.label}</dt>
            <dd className="tabular text-row">{row.value}</dd>
          </div>
        ))}
        <div className="flex min-w-0 flex-col gap-0.5 sm:col-span-2">
          <dt className="text-xs text-muted-foreground">
            {t('moderation.priceAlerts.settings.excluded')} ·{' '}
            {t('moderation.priceAlerts.settings.excludedCount', { count: config.excluded.length })}
          </dt>
          <dd className="font-mono text-row break-words">
            {config.excluded.length > 0
              ? config.excluded.join(' ')
              : t('moderation.priceAlerts.settings.excludedNone')}
          </dd>
        </div>
      </dl>
      <p className="text-xs text-muted-foreground">{t('moderation.priceAlerts.settings.readOnly')}</p>
    </div>
  )
}

export function PriceAlertsSettings({ config, editable }: { config: PriceAlertsConfig; editable: boolean }) {
  const { t } = useTranslation()
  return (
    <SettingsCard
      title={t('moderation.priceAlerts.settings.title')}
      subtitle={editable ? t('moderation.priceAlerts.settings.subtitle') : undefined}
    >
      {editable ? (
        <SettingsForm key={JSON.stringify(config)} config={config} />
      ) : (
        <SettingsView config={config} />
      )}
    </SettingsCard>
  )
}
