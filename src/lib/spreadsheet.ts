import { ApiError } from '@/lib/errors'

export type Workbook = { sheet: string; data: (string | Date | null)[][]; widths: number[] }[]

export function parseCsv(text: string): string[][] {
  const source = text.startsWith(String.fromCharCode(0xfeff)) ? text.slice(1) : text
  const firstLine = source.split(/\r?\n/, 1)[0] ?? ''
  const delimiter = firstLine.includes(';') && !firstLine.includes(',') ? ';' : ','
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index]
    if (quoted) {
      if (char === '"' && source[index + 1] === '"') {
        cell += '"'
        index += 1
      } else if (char === '"') quoted = false
      else cell += char
    } else if (char === '"') quoted = true
    else if (char === delimiter) {
      row.push(cell)
      cell = ''
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && source[index + 1] === '\n') index += 1
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else cell += char
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell)
    rows.push(row)
  }
  return rows
}

export async function readTable(file: File): Promise<unknown[][]> {
  const name = file.name.toLowerCase()
  if (name.endsWith('.csv')) return parseCsv(await file.text())
  if (!name.endsWith('.xlsx')) throw new ApiError('unsupported_file')
  const { readSheet } = await import('read-excel-file/universal')
  try {
    return await readSheet(await file.arrayBuffer())
  } catch {
    throw new ApiError('unreadable_file')
  }
}

export async function saveWorkbook(fileName: string, workbook: Workbook) {
  const { default: writeExcelFile } = await import('write-excel-file/browser')
  await writeExcelFile(
    workbook.map(({ sheet, data, widths }) => ({
      sheet,
      data,
      columns: widths.map((width) => ({ width })),
      dateFormat: 'dd/mm/yyyy',
      stickyRowsCount: 1,
    })),
  ).toFile(fileName)
}
