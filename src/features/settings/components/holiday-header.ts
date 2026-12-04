import { useTranslation } from 'react-i18next'

export function useHolidayHeader(): [string, string, string] {
  const { t } = useTranslation()
  return [t('system.holidayImport.colDay'), t('settings.holidayName'), t('settings.holidayKind')]
}
