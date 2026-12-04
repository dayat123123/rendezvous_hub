import type { Holiday, HolidayKind } from './types'

export const HOLIDAY_IMPORT_MAX_ROWS = 500

const headerCells = new Set(['tanggal', 'date', 'tgl'])

const kindAliases: Record<string, HolidayKind> = {
  'libur nasional': 'national',
  nasional: 'national',
  national: 'national',
  'national holiday': 'national',
  'cuti bersama': 'collective_leave',
  cuti: 'collective_leave',
  'collective leave': 'collective_leave',
  'libur bursa': 'exchange',
  bursa: 'exchange',
  exchange: 'exchange',
  'exchange holiday': 'exchange',
}

export type HolidayImportProblem = 'day' | 'name' | 'kind' | 'conflict'

export type HolidayImportStatus = 'new' | 'update' | 'same' | 'duplicate' | 'invalid'

export type HolidayImportRow = {
  line: number
  day: string | null
  name: string
  kind: HolidayKind | null
  status: HolidayImportStatus
  problem?: HolidayImportProblem
  current?: Holiday
}

export type HolidayImportPreview = {
  rows: HolidayImportRow[]
  counts: Record<HolidayImportStatus, number>
  payload: Holiday[]
  tooMany: boolean
}

const text = (value: unknown) =>
  typeof value === 'string' || typeof value === 'number' ? String(value).trim().replace(/\s+/g, ' ') : ''

const pad = (value: number) => String(value).padStart(2, '0')

function isoDate(year: number, month: number, day: number) {
  const date = new Date(Date.UTC(year, month - 1, day))
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day)
    return null
  if (year < 2000 || year > 2100) return null
  return `${year}-${pad(month)}-${pad(day)}`
}

export function parseHolidayDay(value: unknown): string | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime())
      ? null
      : isoDate(value.getUTCFullYear(), value.getUTCMonth() + 1, value.getUTCDate())
  }
  const raw = text(value)
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(raw)
  if (iso) return isoDate(Number(iso[1]), Number(iso[2]), Number(iso[3]))
  const local = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(raw)
  if (local) return isoDate(Number(local[3]), Number(local[2]), Number(local[1]))
  return null
}

export function parseHolidayKind(value: unknown): HolidayKind | null {
  return kindAliases[text(value).toLowerCase().replace(/_/g, ' ')] ?? null
}

export function holidayYears(table: unknown[][]) {
  const years = new Set<number>()
  for (const cells of table) {
    const day = parseHolidayDay(cells[0])
    if (day) years.add(Number(day.slice(0, 4)))
  }
  return [...years].sort((a, b) => a - b)
}

export function holidayImportPreview(table: unknown[][], existing: Holiday[]): HolidayImportPreview {
  const current = new Map(existing.map((holiday) => [holiday.day, holiday]))
  const filled = table
    .map((cells, index) => ({ cells, line: index + 1 }))
    .filter(({ cells }) =>
      [0, 1, 2].some((column) => text(cells[column]) !== '' || cells[column] instanceof Date),
    )
  const body = headerCells.has(text(filled[0]?.cells[0]).toLowerCase()) ? filled.slice(1) : filled
  const rows: HolidayImportRow[] = body.map(({ cells, line }) => {
    const day = parseHolidayDay(cells[0])
    const name = text(cells[1])
    const kind = parseHolidayKind(cells[2])
    const problem: HolidayImportProblem | undefined =
      day === null
        ? 'day'
        : name.length < 2 || name.length > 120
          ? 'name'
          : kind === null
            ? 'kind'
            : undefined
    return { line, day, name, kind, status: problem ? 'invalid' : 'new', problem }
  })

  const variants = new Map<string, Set<string>>()
  for (const row of rows) {
    if (row.status === 'invalid' || row.day === null) continue
    variants.set(row.day, (variants.get(row.day) ?? new Set()).add(`${row.name}\u0000${row.kind}`))
  }
  const seen = new Set<string>()
  for (const row of rows) {
    if (row.status === 'invalid' || row.day === null) continue
    if ((variants.get(row.day)?.size ?? 0) > 1) {
      row.status = 'invalid'
      row.problem = 'conflict'
    } else if (seen.has(row.day)) {
      row.status = 'duplicate'
    } else {
      seen.add(row.day)
      const before = current.get(row.day)
      if (!before) row.status = 'new'
      else if (before.name === row.name && before.kind === row.kind) row.status = 'same'
      else {
        row.status = 'update'
        row.current = before
      }
    }
  }

  const counts: Record<HolidayImportStatus, number> = { new: 0, update: 0, same: 0, duplicate: 0, invalid: 0 }
  for (const row of rows) counts[row.status] += 1
  return {
    rows,
    counts,
    payload: rows
      .filter((row) => row.status === 'new' || row.status === 'update')
      .map((row) => ({ day: row.day as string, name: row.name, kind: row.kind as HolidayKind })),
    tooMany: rows.length > HOLIDAY_IMPORT_MAX_ROWS,
  }
}

export function holidaySheet(
  holidays: Holiday[],
  header: [string, string, string],
  label: (kind: HolidayKind) => string,
) {
  return [
    header,
    ...holidays.map((holiday) => {
      const [year, month, day] = holiday.day.split('-').map(Number)
      return [new Date(Date.UTC(year ?? 2000, (month ?? 1) - 1, day ?? 1)), holiday.name, label(holiday.kind)]
    }),
  ]
}
