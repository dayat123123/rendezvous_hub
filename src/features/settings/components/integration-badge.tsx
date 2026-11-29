import { useTranslation } from 'react-i18next'

import { Dot } from '@/components/badges'
import { cn } from '@/lib/utils'

export function IntegrationBadge({ configured, className }: { configured: boolean; className?: string }) {
  const { t } = useTranslation()
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-sm border px-1.5 py-px text-xs font-medium',
        configured ? 'border-success/40 text-success' : 'border-warning/40 text-warning',
        className,
      )}
    >
      <Dot tone={configured ? 'ok' : 'warn'} />
      {configured ? t('settings.integrationActive') : t('settings.integrationNotSet')}
    </span>
  )
}
