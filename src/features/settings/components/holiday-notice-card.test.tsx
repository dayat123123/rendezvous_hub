import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { monitorFixture } from '@/test/fixtures'
import { renderWithProviders } from '@/test/render'

import type * as ApiModule from '../api'
import { settingsApi } from '../api'
import { holidayNoticeDefaults } from '../logic'
import { HolidayNoticeCard } from './holiday-notice-card'

vi.mock('../api', async (importOriginal) => {
  const actual = await importOriginal<typeof ApiModule>()
  return { ...actual, settingsApi: { ...actual.settingsApi, setSetting: vi.fn(), holidayNotice: vi.fn() } }
})

const entry = {
  key: 'market.holiday_notice',
  value: holidayNoticeDefaults as never,
  description: null,
  version: 1,
  updated_at: null,
  updated_by: null,
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(settingsApi.holidayNotice).mockResolvedValue({
    next: {
      start_day: '2026-12-24',
      last_day: '2026-12-25',
      reopen_day: '2026-12-28',
      push_day: '2026-12-23',
      push_at: '2026-12-23T09:30:00Z',
      names: ['Cuti Bersama Natal', 'Natal'],
      sent: false,
      vars: {
        id: {
          libur: 'Cuti Bersama Natal, Natal',
          tanggal: 'Kamis, 24 Desember 2026 – Jumat, 25 Desember 2026',
          buka: 'Senin, 28 Desember 2026',
        },
        en: {
          libur: 'Cuti Bersama Natal, Natal',
          tanggal: 'Thursday, 24 December 2026 – Friday, 25 December 2026',
          buka: 'Monday, 28 December 2026',
        },
      },
    },
    recent: [
      {
        start_day: '2026-12-09',
        last_day: '2026-12-09',
        reopen_day: '2026-12-10',
        names: ['Pilkada'],
        created_at: '2026-12-08T09:30:00Z',
        status: 'sent',
        recipients: 1250,
      },
    ],
  })
  vi.mocked(settingsApi.setSetting).mockImplementation((key, value) =>
    Promise.resolve({ key, value, version: 2, updated_at: '2026-12-04T08:00:00.000Z' }),
  )
})

describe('HolidayNoticeCard', () => {
  it('previews the next holiday in both languages and lists recent notices', async () => {
    renderWithProviders(<HolidayNoticeCard entry={entry} />, monitorFixture)

    expect(
      await screen.findByText('Bursa libur Kamis, 24 Desember 2026 – Jumat, 25 Desember 2026'),
    ).toBeVisible()
    expect(
      screen.getByText('Cuti Bersama Natal, Natal. Perdagangan dibuka kembali Senin, 28 Desember 2026.'),
    ).toBeVisible()
    expect(
      screen.getByText('Market closed Thursday, 24 December 2026 – Friday, 25 December 2026'),
    ).toBeVisible()
    expect(screen.getByText(/^Dikirim .+ 16\.30 WIB\./)).toBeVisible()
    expect(screen.getByText('Pilkada')).toBeVisible()
    expect(screen.getByText('1.250 penerima')).toBeVisible()
  })

  it('updates the preview while editing and saves the config', async () => {
    const user = userEvent.setup()
    renderWithProviders(<HolidayNoticeCard entry={entry} />, monitorFixture)

    const title = await screen.findByLabelText('Judul (Indonesia)')
    await user.clear(title)
    await user.type(title, 'Libur bursa {{tanggal}')
    expect(screen.getByText('Libur bursa Kamis, 24 Desember 2026 – Jumat, 25 Desember 2026')).toBeVisible()

    const time = screen.getByLabelText('Jam kirim (WIB)')
    await user.clear(time)
    await user.type(time, '1515')
    await user.click(screen.getByRole('button', { name: 'Simpan pemberitahuan libur' }))

    await waitFor(() =>
      expect(settingsApi.setSetting).toHaveBeenCalledWith('market.holiday_notice', {
        ...holidayNoticeDefaults,
        push_time: '15:15',
        title: { ...holidayNoticeDefaults.title, id: 'Libur bursa {tanggal}' },
      }),
    )
  })

  it('blocks unknown placeholders before saving', async () => {
    const user = userEvent.setup()
    renderWithProviders(<HolidayNoticeCard entry={entry} />, monitorFixture)

    const body = await screen.findByLabelText('Isi (Inggris)')
    await user.clear(body)
    await user.type(body, 'Closed {{nama}')
    await user.click(screen.getByRole('button', { name: 'Simpan pemberitahuan libur' }))

    expect(screen.getByText('Hanya {libur}, {tanggal}, dan {buka} yang bisa dipakai.')).toBeVisible()
    expect(settingsApi.setSetting).not.toHaveBeenCalled()
  })
})
