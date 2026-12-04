import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { readTable, saveWorkbook } from '@/lib/spreadsheet'
import { monitorFixture } from '@/test/fixtures'
import { renderWithProviders } from '@/test/render'

import type * as ApiModule from '../api'
import { settingsApi } from '../api'
import { HolidayImportDialog } from './holiday-import-dialog'

vi.mock('@/lib/spreadsheet', () => ({ readTable: vi.fn(), saveWorkbook: vi.fn() }))

vi.mock('../api', async (importOriginal) => {
  const actual = await importOriginal<typeof ApiModule>()
  return {
    ...actual,
    settingsApi: { ...actual.settingsApi, holidays: vi.fn(), importHolidays: vi.fn() },
  }
})

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(settingsApi.holidays).mockImplementation((year) =>
    Promise.resolve(year === 2026 ? [{ day: '2026-12-25', name: 'Natal', kind: 'national' }] : []),
  )
  vi.mocked(settingsApi.importHolidays).mockResolvedValue({ added: 1, updated: 1, unchanged: 0 })
  vi.mocked(saveWorkbook).mockResolvedValue()
  vi.mocked(readTable).mockResolvedValue([
    ['Tanggal', 'Nama hari libur', 'Jenis'],
    [new Date(Date.UTC(2026, 11, 24)), 'Cuti bersama Natal', 'Cuti bersama'],
    ['25/12/2026', 'Kelahiran Yesus Kristus', 'Libur nasional'],
    ['01/01/2027', 'Tahun Baru', 'libur'],
  ])
})

function renderDialog() {
  const onClose = vi.fn()
  renderWithProviders(<HolidayImportDialog open onClose={onClose} />, monitorFixture)
  return onClose
}

describe('HolidayImportDialog', () => {
  it('downloads a template with a guide sheet', async () => {
    const user = userEvent.setup()
    renderDialog()

    await user.click(screen.getByRole('button', { name: 'Unduh template' }))
    expect(saveWorkbook).toHaveBeenCalledWith('template-hari-libur.xlsx', [
      expect.objectContaining({ sheet: 'Hari libur', data: [['Tanggal', 'Nama hari libur', 'Jenis']] }),
      expect.objectContaining({ sheet: 'Petunjuk' }),
    ])
  })

  it('previews the file against holidays already saved and imports the valid rows', async () => {
    const user = userEvent.setup()
    const onClose = renderDialog()

    await user.upload(screen.getByLabelText('Pilih file'), new File(['x'], 'libur-2027.xlsx'))

    expect(await screen.findByText(/sebelumnya Natal \(Libur nasional\)/)).toBeVisible()
    expect(screen.getByText(/jenis harus Libur nasional, Cuti bersama, atau Libur bursa/)).toBeVisible()
    expect(screen.getByText('Baris yang tidak valid dilewati; baris lain tetap disimpan.')).toBeVisible()
    expect(settingsApi.holidays).toHaveBeenCalledWith(2026)
    expect(settingsApi.holidays).toHaveBeenCalledWith(2027)

    await user.click(screen.getByRole('button', { name: 'Simpan 2 hari libur' }))
    await waitFor(() =>
      expect(settingsApi.importHolidays).toHaveBeenCalledWith([
        { day: '2026-12-24', name: 'Cuti bersama Natal', kind: 'collective_leave' },
        { day: '2026-12-25', name: 'Kelahiran Yesus Kristus', kind: 'national' },
      ]),
    )
    await waitFor(() => expect(onClose).toHaveBeenCalled())
  })
})
