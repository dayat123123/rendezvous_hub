import { format as formatLocal } from 'date-fns'
import { enUS, id as idLocale } from 'date-fns/locale'

export function weekdayName(day: number, language: string) {
  return formatLocal(new Date(2024, 0, day), 'EEEE', { locale: language === 'en' ? enUS : idLocale })
}
