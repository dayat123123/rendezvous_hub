import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { ToggleGroup, ToggleGroupItem } from '@/components/ui/controls'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { FieldText, ToneBadge } from '@/features/system/components/system-ui'
import { formatNumber, stamp } from '@/lib/time'
import { cn } from '@/lib/utils'

import type { EnglishField, EnglishFields, EnglishProblems, EnglishRules, EnglishVersion } from './types'

export type PreviewLanguage = 'id' | 'en'

export function EnglishSection({
  rules,
  value,
  onChange,
  problems,
  defaultOpen,
  disabled,
  bodyRows = 4,
  bodyClassName,
}: {
  rules: EnglishRules
  value: EnglishFields
  onChange: (next: EnglishFields) => void
  problems: EnglishProblems
  defaultOpen: boolean
  disabled?: boolean
  bodyRows?: number
  bodyClassName?: string
}) {
  const { t } = useTranslation()
  const id = useId()
  const [open, setOpen] = useState(defaultOpen)
  const message = (name: EnglishField) => {
    const problem = problems[name]
    const range = rules[name]
    if (!problem || !range) return undefined
    if (problem === 'required') return t('bilingual.problems.required')
    return range.min > 1
      ? t('bilingual.problems.range', { min: formatNumber(range.min), max: formatNumber(range.max) })
      : t('bilingual.problems.max', { max: formatNumber(range.max) })
  }
  const field = (name: EnglishField) => ({
    id: `${id}-${name}`,
    lang: 'en',
    disabled,
    maxLength: rules[name]?.max,
    value: value[name],
    'aria-invalid': problems[name] ? true : undefined,
    'aria-describedby': `${id}-${name}-text`,
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      onChange({ ...value, [name]: event.target.value }),
  })
  const counter = (name: EnglishField) =>
    `${formatNumber(value[name].trim().length)}/${formatNumber(rules[name]?.max ?? 0)}`
  const item = (name: EnglishField, control: React.ReactNode) =>
    rules[name] ? (
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-${name}`}>{t(`bilingual.fields.${name}`)}</Label>
        {control}
        <FieldText id={`${id}-${name}-text`} error={message(name)} hint={counter(name)} />
      </div>
    ) : null

  return (
    <details
      open={open || Object.keys(problems).length > 0}
      onToggle={(event) => setOpen(event.currentTarget.open)}
      className="rounded-lg border px-3 py-2"
    >
      <summary className="cursor-pointer text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring/50">
        {t('bilingual.section')}
      </summary>
      <div className="flex flex-col gap-4 pt-2 pb-1">
        <p className="text-xs text-muted-foreground">{t('bilingual.hint')}</p>
        {item('title', <Input {...field('title')} />)}
        {item('body', <Textarea {...field('body')} rows={bodyRows} className={bodyClassName} spellCheck />)}
        {item('cta_label', <Input {...field('cta_label')} />)}
        {item('change_summary', <Textarea {...field('change_summary')} rows={3} spellCheck />)}
      </div>
    </details>
  )
}

export function EnglishBadge({ className }: { className?: string }) {
  const { t } = useTranslation()
  return (
    <ToneBadge tone="neutral" className={className}>
      <span aria-hidden="true">{t('bilingual.badge')}</span>
      <span className="sr-only">{t('bilingual.badgeLabel')}</span>
    </ToneBadge>
  )
}

export function LanguageToggle({
  value,
  onChange,
  className,
}: {
  value: PreviewLanguage
  onChange: (next: PreviewLanguage) => void
  className?: string
}) {
  const { t } = useTranslation()
  return (
    <ToggleGroup
      type="single"
      value={value}
      onValueChange={(next) => {
        if (next === 'id' || next === 'en') onChange(next)
      }}
      aria-label={t('bilingual.language')}
      className={className}
    >
      <ToggleGroupItem value="id">{t('bilingual.languages.id')}</ToggleGroupItem>
      <ToggleGroupItem value="en">{t('bilingual.languages.en')}</ToggleGroupItem>
    </ToggleGroup>
  )
}

export function EnglishUpdated({ version, className }: { version: EnglishVersion; className?: string }) {
  const { t } = useTranslation()
  return (
    <p className={cn('text-xs text-muted-foreground', className)}>
      {t('bilingual.updated', { name: version.updated_by?.name ?? '–', time: stamp(version.updated_at) })}
    </p>
  )
}
