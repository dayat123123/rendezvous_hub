import { useTranslation } from 'react-i18next'

import { appEnv } from '@/lib/supabase'

import { marketEndpoints, marketExamples } from '../logic'
import { Endpoint, Example } from './health-usage'

export function MarketUsage({ secret }: { secret?: string }) {
  const { t } = useTranslation()
  const env = appEnv()
  const base = env.publicApiUrl ?? env.supabaseUrl
  const urls = marketEndpoints(base)
  const examples = marketExamples(base, secret)
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <ul className="flex min-w-0 flex-col gap-3" aria-label={t('platform.keys.market.title')}>
        <Endpoint
          method="POST"
          label={t('platform.keys.market.submitLabel')}
          hint={t('platform.keys.market.submitHint')}
          url={urls.prices}
        />
      </ul>
      <div className="flex min-w-0 flex-col gap-1">
        <h3 className="text-sm font-medium">{t('platform.keys.market.rulesTitle')}</h3>
        <ul className="list-disc pl-5 text-xs text-muted-foreground">
          <li>{t('platform.keys.market.ruleRows')}</li>
          <li>{t('platform.keys.market.ruleDates')}</li>
          <li>{t('platform.keys.market.ruleSuspended')}</li>
          <li>{t('platform.keys.market.ruleResponse')}</li>
        </ul>
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <h3 className="text-sm font-medium">{t('platform.keys.market.example')}</h3>
        <Example label={t('platform.keys.health.exampleShell')} text={examples.shell} />
        <Example label={t('platform.keys.health.examplePowerShell')} text={examples.powershell} />
        <Example label={t('platform.keys.market.bodyLabel')} text={examples.body} />
        <p className="text-xs text-muted-foreground">
          {secret ? t('platform.keys.market.exampleReady') : t('platform.keys.market.exampleHint')}
        </p>
      </div>
    </div>
  )
}
