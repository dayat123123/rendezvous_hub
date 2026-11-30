import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { CopyButton } from '@/components/copy-button'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/controls'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { SettingsCard } from '@/features/settings/components/settings-ui'
import { appEnv } from '@/lib/supabase'
import { cn } from '@/lib/utils'

import catalogJson from '../api-catalog.json'
import {
  errorRows,
  groupByTag,
  inlineCode,
  isJsonType,
  isKeyScope,
  joinUrl,
  operationCurl,
  otherStatuses,
  prettyJson,
  textParagraphs,
} from '../logic'
import type { ApiCatalog, ApiOperation, StatusCodes } from '../types'

const catalog = catalogJson as ApiCatalog
const groups = groupByTag(catalog.operations)
const ALL_TAGS = '*'

function MethodBadge({ method }: { method: string }) {
  const upper = method.toUpperCase()
  return (
    <span
      className={cn(
        'inline-flex w-12 shrink-0 justify-center rounded-sm border px-1 py-px font-mono text-xs font-semibold',
        upper === 'GET' ? 'text-muted-foreground' : 'border-primary/40 text-primary',
      )}
    >
      {upper}
    </span>
  )
}

function CodeBlock({ label, text, copy = false }: { label: string; text: string; copy?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        {copy ? <CopyButton text={text} size="xs" label={label} /> : null}
      </div>
      <pre className="max-h-80 max-w-full overflow-auto rounded-md border bg-subtle p-3 font-mono text-xs leading-relaxed">
        {text}
      </pre>
    </div>
  )
}

function Description({ text }: { text: string }) {
  return (
    <div className="flex max-w-3xl flex-col gap-2 text-row">
      {textParagraphs(text).map((paragraph, index) => (
        <p key={`${index}-${paragraph.slice(0, 16)}`} className="whitespace-pre-line">
          {inlineCode(paragraph).map((part, partIndex) =>
            part.code ? (
              <code key={partIndex} className="rounded-sm bg-muted px-1 font-mono text-xs">
                {part.text}
              </code>
            ) : (
              <span key={partIndex}>{part.text}</span>
            ),
          )}
        </p>
      ))}
    </div>
  )
}

function RequestBody({ operation }: { operation: ApiOperation }) {
  const { t } = useTranslation()
  const type = operation.request_type
  if (type === null) return <p className="text-xs text-muted-foreground">{t('platform.keys.docs.noBody')}</p>
  if (isJsonType(type) && operation.request_example != null) {
    return (
      <CodeBlock label={t('platform.keys.docs.body')} text={prettyJson(operation.request_example)} copy />
    )
  }
  return <p className="text-row">{t('platform.keys.docs.binaryBody', { type })}</p>
}

function ErrorTable({ errors }: { errors: StatusCodes }) {
  const { t } = useTranslation()
  const rows = errorRows(errors)
  if (rows.length === 0) return null
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-xs font-medium text-muted-foreground">{t('platform.keys.docs.errors')}</span>
      <Table className="w-auto">
        <TableHeader>
          <TableRow>
            <TableHead>{t('platform.keys.docs.status')}</TableHead>
            <TableHead>{t('platform.keys.docs.codes')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.status}>
              <TableCell className="tabular py-1.5 font-mono text-xs">{row.status}</TableCell>
              <TableCell className="py-1.5 font-mono text-xs whitespace-normal">
                {row.codes.join(', ')}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

function OtherStatuses({ errors }: { errors: StatusCodes }) {
  const { t } = useTranslation()
  const statuses = otherStatuses(errors)
  if (statuses.length === 0) return null
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-xs font-medium text-muted-foreground">
        {t('platform.keys.docs.otherStatuses')}
      </span>
      <ul className="flex flex-col gap-1 text-row">
        {statuses.map((status) => (
          <li key={status} className="flex flex-wrap items-baseline gap-2">
            <code className="tabular font-mono text-xs">{status}</code>
            {status === '304' ? <span>{t('platform.keys.docs.notModified')}</span> : null}
          </li>
        ))}
      </ul>
    </div>
  )
}

function OperationDetails({ operation, base }: { operation: ApiOperation; base: string }) {
  const { t } = useTranslation()
  const url = joinUrl(base, operation.path)
  const scope = isKeyScope(operation.scope) ? t(`platform.keys.scopes.${operation.scope}`) : operation.scope
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex min-w-0 items-start gap-2">
        <code className="min-w-0 flex-1 rounded-md bg-muted px-2 py-1 font-mono text-xs break-all">
          {operation.method.toUpperCase()} {url}
        </code>
        <CopyButton text={url} size="xs" label={t('platform.keys.docs.url')} />
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-row">
        <dt className="text-muted-foreground">{t('platform.keys.docs.scope')}</dt>
        <dd>
          {scope} <code className="font-mono text-xs text-muted-foreground">({operation.scope})</code>
        </dd>
        <dt className="text-muted-foreground">{t('platform.keys.docs.guide')}</dt>
        <dd>
          <code className="font-mono text-xs break-all">{operation.guide}</code>
        </dd>
      </dl>
      <Description text={operation.description} />
      <RequestBody operation={operation} />
      <CodeBlock label={t('platform.keys.docs.curl')} text={operationCurl(base, operation)} copy />
      {operation.response_example != null ? (
        <CodeBlock label={t('platform.keys.docs.response')} text={prettyJson(operation.response_example)} />
      ) : null}
      <OtherStatuses errors={operation.errors} />
      <ErrorTable errors={operation.errors} />
    </div>
  )
}

export function ApiDocs() {
  const { t } = useTranslation()
  const env = appEnv()
  const base = env.publicApiUrl ?? env.supabaseUrl
  const [tag, setTag] = useState(ALL_TAGS)
  const visible = tag === ALL_TAGS ? groups : groups.filter((group) => group.tag === tag)
  const firstId = visible[0]?.operations[0]?.id
  return (
    <SettingsCard title={t('platform.keys.docs.title')} subtitle={t('platform.keys.docs.subtitle')}>
      <ul className="flex max-w-3xl list-disc flex-col gap-1 pl-5 text-row">
        <li>{t('platform.keys.docs.introBase', { url: joinUrl(base, '/integration/v1') })}</li>
        <li>{t('platform.keys.docs.introAuth')}</li>
        <li>{t('platform.keys.docs.introBackend')}</li>
        <li>{t('platform.keys.docs.introCurl')}</li>
        <li>{t('platform.keys.docs.introSpec', { version: catalog.version })}</li>
      </ul>
      <div className="flex flex-wrap items-center gap-2">
        <Label htmlFor="api-docs-tag" className="text-xs text-muted-foreground">
          {t('platform.keys.docs.filter')}
        </Label>
        <Select value={tag} onValueChange={setTag}>
          <SelectTrigger id="api-docs-tag" className="h-8 w-64 max-w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_TAGS}>
              {t('platform.keys.docs.allTags', { total: catalog.operations.length })}
            </SelectItem>
            {groups.map((group) => (
              <SelectItem key={group.tag} value={group.tag}>
                {group.tag} ({group.operations.length})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div key={tag} className="flex min-w-0 flex-col gap-4">
        {visible.map((group) => (
          <section key={group.tag} aria-label={group.tag} className="flex min-w-0 flex-col">
            <h3 className="text-sm font-semibold">{group.tag}</h3>
            <Accordion
              type="multiple"
              defaultValue={group.operations.some((item) => item.id === firstId) && firstId ? [firstId] : []}
            >
              {group.operations.map((operation) => (
                <AccordionItem key={operation.id} value={operation.id}>
                  <AccordionTrigger className="text-row font-normal text-foreground normal-case">
                    <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-0.5">
                      <MethodBadge method={operation.method} />
                      <span className="font-mono text-xs break-all">{operation.path}</span>
                      <span className="text-muted-foreground">{operation.summary}</span>
                    </span>
                  </AccordionTrigger>
                  <AccordionContent>
                    <OperationDetails operation={operation} base={base} />
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </section>
        ))}
      </div>
    </SettingsCard>
  )
}
