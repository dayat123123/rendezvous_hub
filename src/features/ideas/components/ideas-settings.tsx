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

import { useSaveIdeasConfig } from '../hooks'
import {
  configFromDraft,
  draftFromConfig,
  draftProblems,
  parseExcluded,
  sameConfig,
  toggleHorizon,
} from '../logic'
import {
  EXCLUDED_MAX,
  ideaHorizonOptions,
  type IdeasConfig,
  type IdeasDraft,
  type IdeasField,
  type IdeasProblem,
} from '../types'

type TextField = Exclude<IdeasField, 'horizons' | 'excluded'>

function useProblemText() {
  const { t } = useTranslation()
  return (field: IdeasField, problem: IdeasProblem | undefined) => {
    if (!problem) return undefined
    switch (field) {
      case 'horizons':
        return problem.code === 'tooMany'
          ? t('moderation.ideas.settings.errors.horizonsTooMany')
          : t('moderation.ideas.settings.errors.horizonsRequired')
      case 'excluded':
        return problem.code === 'tooMany'
          ? t('moderation.ideas.settings.errors.excludedTooMany')
          : t('moderation.ideas.settings.errors.excludedInvalid', { codes: problem.codes ?? '' })
      default:
        return t(`moderation.ideas.settings.errors.${field}`)
    }
  }
}

function SettingField({
  id,
  field,
  label,
  hint,
  value,
  error,
  placeholder,
  onChange,
}: {
  id: string
  field: TextField
  label: string
  hint: string
  value: string
  error?: string
  placeholder?: string
  onChange: (value: string) => void
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={`${id}-${field}`}>{label}</Label>
      <Input
        id={`${id}-${field}`}
        className="sm:max-w-40"
        autoComplete="off"
        inputMode={field === 'entryCutoff' ? 'text' : 'decimal'}
        maxLength={6}
        placeholder={placeholder}
        value={value}
        aria-invalid={error ? true : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      <FieldMessage error={error} hint={hint} />
    </div>
  )
}

function SettingsForm({ config }: { config: IdeasConfig }) {
  const { t } = useTranslation()
  const id = useId()
  const save = useSaveIdeasConfig()
  const lock = useLockedEdit()
  const problemText = useProblemText()
  const [draft, setDraft] = useState<IdeasDraft>(() => draftFromConfig(config))
  const [touched, setTouched] = useState(false)
  const problems = draftProblems(draft)
  const valid = Object.keys(problems).length === 0
  const next = configFromDraft(draft)
  const unchanged = valid && sameConfig(next, config)
  const shown = (field: IdeasField) => (touched ? problemText(field, problems[field]) : undefined)
  const set =
    <K extends keyof IdeasDraft>(key: K) =>
    (value: IdeasDraft[K]) =>
      setDraft((current) => ({ ...current, [key]: value }))
  const excludedCount = parseExcluded(draft.excluded).length
  const toggled = draft.enabled !== config.enabled

  return (
    <LockedForm
      lock={lock}
      name={t('moderation.ideas.settings.title')}
      className="flex flex-col gap-4"
      autoComplete="off"
      confirmTitle={t('moderation.ideas.settings.confirmTitle')}
      confirmBody={
        toggled
          ? draft.enabled
            ? t('moderation.ideas.settings.confirmOn')
            : t('moderation.ideas.settings.confirmOff')
          : t('moderation.ideas.settings.confirmBody')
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
          toast.success(t('moderation.ideas.settings.saved'))
          return true
        })
      }
      onError={(failure) => toast.error(errorText(failure))}
    >
      <label className="flex items-start gap-2 text-sm">
        <Switch
          checked={draft.enabled}
          aria-label={t('moderation.ideas.settings.enabled')}
          onCheckedChange={set('enabled')}
        />
        <span className="flex flex-col">
          <span className="font-medium">{t('moderation.ideas.settings.enabled')}</span>
          <span className="text-xs text-muted-foreground">{t('moderation.ideas.settings.enabledHint')}</span>
        </span>
      </label>
      <div className="grid max-w-4xl gap-4 sm:grid-cols-2">
        <SettingField
          id={id}
          field="maxOpen"
          label={t('moderation.ideas.settings.maxOpen')}
          hint={t('moderation.ideas.settings.maxOpenHint')}
          value={draft.maxOpen}
          error={shown('maxOpen')}
          onChange={set('maxOpen')}
        />
        <SettingField
          id={id}
          field="maxFollows"
          label={t('moderation.ideas.settings.maxFollows')}
          hint={t('moderation.ideas.settings.maxFollowsHint')}
          value={draft.maxFollows}
          error={shown('maxFollows')}
          onChange={set('maxFollows')}
        />
        <SettingField
          id={id}
          field="entryCutoff"
          label={t('moderation.ideas.settings.entryCutoff')}
          hint={t('moderation.ideas.settings.entryCutoffHint')}
          value={draft.entryCutoff}
          placeholder="15:50"
          error={shown('entryCutoff')}
          onChange={set('entryCutoff')}
        />
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-sm font-medium">{t('moderation.ideas.settings.horizons')}</legend>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {ideaHorizonOptions.map((days) => (
              <label key={days} className="inline-flex items-center gap-2 text-row">
                <Checkbox
                  checked={draft.horizons.includes(days)}
                  onCheckedChange={(value) =>
                    set('horizons')(toggleHorizon(draft.horizons, days, value === true))
                  }
                />
                {t('moderation.ideas.settings.horizonOption', { days })}
              </label>
            ))}
          </div>
          <FieldMessage error={shown('horizons')} hint={t('moderation.ideas.settings.horizonsHint')} />
        </fieldset>
        <SettingField
          id={id}
          field="gapThreshold"
          label={t('moderation.ideas.settings.gapThreshold')}
          hint={t('moderation.ideas.settings.gapThresholdHint')}
          value={draft.gapThreshold}
          error={shown('gapThreshold')}
          onChange={set('gapThreshold')}
        />
        <SettingField
          id={id}
          field="gapReviewDays"
          label={t('moderation.ideas.settings.gapReviewDays')}
          hint={t('moderation.ideas.settings.gapReviewDaysHint')}
          value={draft.gapReviewDays}
          error={shown('gapReviewDays')}
          onChange={set('gapReviewDays')}
        />
      </div>
      <div className="flex max-w-4xl flex-col gap-1.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <Label htmlFor={`${id}-excluded`}>{t('moderation.ideas.settings.excluded')}</Label>
          <span className="tabular text-xs text-muted-foreground">
            {t('moderation.ideas.settings.excludedCount', { count: excludedCount })}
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
          hint={t('moderation.ideas.settings.excludedHint', { max: EXCLUDED_MAX })}
        />
      </div>
    </LockedForm>
  )
}

export function IdeasSettings({ config }: { config: IdeasConfig }) {
  const { t } = useTranslation()
  return (
    <SettingsCard
      title={t('moderation.ideas.settings.title')}
      subtitle={t('moderation.ideas.settings.subtitle')}
    >
      <SettingsForm key={JSON.stringify(config)} config={config} />
    </SettingsCard>
  )
}
