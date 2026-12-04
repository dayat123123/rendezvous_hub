import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { monitorFixture } from '@/test/fixtures'
import { renderWithProviders } from '@/test/render'

import type * as ApiModule from '../api'
import { settingsApi } from '../api'
import { TradingSessionsCard } from './trading-sessions-card'

vi.mock('../api', async (importOriginal) => {
  const actual = await importOriginal<typeof ApiModule>()
  return { ...actual, settingsApi: { ...actual.settingsApi, setSetting: vi.fn() } }
})

const weekday = [
  ['09:00', '12:00'],
  ['13:30', '15:50'],
]
const sessions = {
  key: 'market.sessions',
  value: {
    '1': weekday,
    '2': weekday,
    '3': weekday,
    '4': weekday,
    '5': [
      ['09:00', '11:30'],
      ['14:00', '15:50'],
    ],
    '6': [],
    '7': [],
  } as never,
  description: null,
  version: 1,
  updated_at: null,
  updated_by: null,
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(settingsApi.setSetting).mockImplementation((key, value) =>
    Promise.resolve({ key, value, version: 2, updated_at: '2026-12-04T06:00:00.000Z' }),
  )
})

describe('TradingSessionsCard', () => {
  it('shows each day with its sessions and saves a changed Friday', async () => {
    const user = userEvent.setup()
    renderWithProviders(<TradingSessionsCard entry={sessions} />, monitorFixture)

    expect(screen.getByRole('heading', { name: 'Sesi perdagangan bursa (WIB)' })).toBeVisible()
    expect(screen.getAllByText('Tidak ada sesi')).toHaveLength(2)
    const fridayEnd = screen.getByLabelText(/jumat Sesi 2 selesai/i)
    expect(fridayEnd).toHaveValue('15:50')

    await user.click(screen.getByRole('button', { name: /jumat: Hapus sesi 2/i }))
    await user.click(screen.getByRole('button', { name: 'Simpan sesi perdagangan' }))

    await waitFor(() =>
      expect(settingsApi.setSetting).toHaveBeenCalledWith('market.sessions', {
        '1': weekday,
        '2': weekday,
        '3': weekday,
        '4': weekday,
        '5': [['09:00', '11:30']],
        '6': [],
        '7': [],
      }),
    )
  })

  it('blocks overlapping sessions before saving', async () => {
    const user = userEvent.setup()
    renderWithProviders(<TradingSessionsCard entry={sessions} />, monitorFixture)

    const mondayStart = screen.getByLabelText(/senin Sesi 2 mulai/i)
    await user.clear(mondayStart)
    await user.type(mondayStart, '1100')
    expect(mondayStart).toHaveValue('11:00')
    await user.click(screen.getByRole('button', { name: 'Simpan sesi perdagangan' }))

    expect(screen.getByText(/sesi berurutan tanpa bertumpuk/)).toBeVisible()
    expect(settingsApi.setSetting).not.toHaveBeenCalled()
  })

  it('adds a default first session to a day without trading', async () => {
    const user = userEvent.setup()
    renderWithProviders(<TradingSessionsCard entry={sessions} />, monitorFixture)

    await user.click(screen.getByRole('button', { name: /sabtu: Tambah sesi/i }))
    expect(screen.getByLabelText(/sabtu Sesi 1 mulai/i)).toHaveValue('09:00')
    expect(screen.getByLabelText(/sabtu Sesi 1 selesai/i)).toHaveValue('12:00')
  })
})
