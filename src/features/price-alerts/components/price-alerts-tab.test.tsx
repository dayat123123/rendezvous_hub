import type * as RouterModule from '@tanstack/react-router'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ApiError } from '@/lib/errors'
import { agentFixture, monitorFixture } from '@/test/fixtures'
import { renderWithProviders } from '@/test/render'
import { Toaster } from '@/test/toast'

import { priceAlertsApi } from '../api'
import { priceAlertsDefaults } from '../logic'
import type { PriceAlertsOverview } from '../types'
import { PriceAlertsTab } from './price-alerts-tab'

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof RouterModule>()
  const { createElement } = await import('react')
  return {
    ...actual,
    Link: ({
      to,
      search,
      children,
    }: {
      to: string
      search?: { section?: string }
      children: React.ReactNode
    }) => createElement('a', { href: search?.section ? `${to}?section=${search.section}` : to }, children),
  }
})

vi.mock('../api', () => ({
  priceAlertsApi: { overview: vi.fn(), saveConfig: vi.fn() },
}))

const moderator = { ...agentFixture, roles: ['community'], community_permissions: ['community.moderate'] }

const overview: PriceAlertsOverview = {
  config: { ...priceAlertsDefaults, enabled: true, excluded: ['GOTO'] },
  can_configure: false,
  data: {
    last_batch_at: new Date(Date.now() - 2 * 60_000).toISOString(),
    last_as_of: new Date(Date.now() - 2 * 60_000).toISOString(),
    market_open: true,
    market: { state: 'open', closes_at: null, next_open_at: null },
    stale: false,
    stocks_today: 812,
    today: {
      batches: 640,
      rows: 51_200,
      accepted: 51_000,
      invalid: 3,
      ignored: 197,
      triggered: 41,
      voided: 0,
    },
  },
  counts: {
    active: 1_250,
    users: 430,
    stocks: 215,
    triggered_today: 41,
    triggered_7d: 380,
    expired_7d: 77,
    void_7d: 6,
  },
  kinds: { price_above: 600, price_below: 450, day_change: 150, ref_change: 50 },
  top_stocks: [
    { code: 'BBCA', alerts: 90, users: 70 },
    { code: 'BBRI', alerts: 60, users: 55 },
  ],
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(priceAlertsApi.overview).mockResolvedValue(overview)
})

function renderTab(agent = moderator) {
  return renderWithProviders(
    <>
      <PriceAlertsTab />
      <Toaster />
    </>,
    agent,
  )
}

describe('PriceAlertsTab', () => {
  it('shows intraday data status, the summary, and the top stocks', async () => {
    renderTab()

    expect(await screen.findByRole('heading', { name: 'Status data intraday' })).toBeVisible()
    expect(screen.getByText(/^2 menit lalu · .+ WIB$/)).toBeVisible()
    expect(screen.getByText('812')).toBeVisible()
    expect(screen.getByText('51.200')).toBeVisible()
    expect(screen.getByText(/POST \/integration\/v1\/market\/quotes/)).toBeVisible()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()

    const active = screen.getByText('Alert aktif', { selector: 'dt' }).closest('div')
    expect(within(active as HTMLElement).getByText('1.250')).toBeVisible()
    expect(screen.getByText('Batal karena aksi korporasi, 7 hari')).toBeVisible()
    const above = screen.getByText('Harga naik ke').closest('div')
    expect(within(above as HTMLElement).getByText('600')).toBeVisible()
    expect(screen.getByText('Dari harga acuan')).toBeVisible()

    const table = screen.getByRole('table', { name: 'Saham terbanyak dipasangi alert aktif' })
    const row = within(table).getByText('$BBCA').closest('tr')
    expect(within(row as HTMLElement).getByText('90')).toBeVisible()
    expect(within(row as HTMLElement).getByText('70')).toBeVisible()
  })

  it('warns when intraday prices stop arriving', async () => {
    vi.mocked(priceAlertsApi.overview).mockResolvedValue({
      ...overview,
      data: { ...overview.data, stale: true, last_batch_at: '2026-12-01T02:00:00.000Z' },
    })
    renderTab()

    const alert = await screen.findByRole('alert')
    expect(within(alert).getByText('Harga intraday berhenti masuk')).toBeVisible()
    expect(
      within(alert).getByText(/lebih dari 3 menit .* Alert tidak dinilai sampai data masuk lagi/),
    ).toBeVisible()
  })

  it('explains a lunch break instead of warning', async () => {
    const nextOpen = new Date(Date.now() + 60 * 60_000).toISOString()
    vi.mocked(priceAlertsApi.overview).mockResolvedValue({
      ...overview,
      can_configure: true,
      data: {
        ...overview.data,
        market_open: false,
        market: { state: 'break', closes_at: null, next_open_at: nextOpen },
      },
    })
    renderTab({ ...agentFixture, roles: ['cs_super_admin'] })

    expect(await screen.findByText(/^Bursa sedang istirahat\. Sesi berikutnya mulai .+ WIB\.$/)).toBeVisible()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Atur sesi perdagangan' })).toHaveAttribute(
      'href',
      '/settings?section=hours',
    )
  })

  it('notes that the sender is not connected when no batch ever arrived', async () => {
    vi.mocked(priceAlertsApi.overview).mockResolvedValue({
      ...overview,
      data: { ...overview.data, last_batch_at: null, last_as_of: null, market_open: false, stocks_today: 0 },
    })
    renderTab()

    expect(await screen.findByText(/belum pernah ada kiriman harga intraday/)).toBeVisible()
    expect(screen.getByText('Belum pernah')).toBeVisible()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows the settings read-only and without the API key link to moderators', async () => {
    renderTab()

    expect(await screen.findByRole('heading', { name: 'Pengaturan alert harga' })).toBeVisible()
    expect(screen.getByText(/^Hanya baca\./)).toBeVisible()
    expect(screen.getByText('7 hari, 30 hari, 90 hari')).toBeVisible()
    expect(screen.getByText('GOTO')).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Ubah Pengaturan alert harga' })).not.toBeInTheDocument()
    expect(screen.queryByRole('switch')).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Buka API Integrasi' })).not.toBeInTheDocument()
  })
})

describe('PriceAlertsTab settings', () => {
  beforeEach(() => {
    vi.mocked(priceAlertsApi.overview).mockResolvedValue({ ...overview, can_configure: true })
  })

  async function unlock(user: ReturnType<typeof userEvent.setup>) {
    await user.click(await screen.findByRole('button', { name: 'Ubah Pengaturan alert harga' }))
  }

  it('links Super Admins to API Integrasi', async () => {
    renderTab(monitorFixture)

    expect(await screen.findByRole('link', { name: 'Buka API Integrasi' })).toHaveAttribute(
      'href',
      '/settings?section=apiKeys',
    )
  })

  it('starts locked and validates the server ranges before saving', async () => {
    const user = userEvent.setup()
    renderTab(monitorFixture)

    expect(await screen.findByLabelText('Batas alert aktif per nasabah')).toBeDisabled()
    await unlock(user)
    const perStock = screen.getByLabelText('Batas alert per saham')
    await user.clear(perStock)
    await user.type(perStock, '21')
    const stocks = screen.getByLabelText('Batas saham berbeda per nasabah')
    await user.clear(stocks)
    await user.type(stocks, '25')
    await user.click(screen.getByRole('checkbox', { name: '7 hari' }))
    await user.click(screen.getByRole('checkbox', { name: '30 hari' }))
    await user.click(screen.getByRole('checkbox', { name: '90 hari' }))
    const retention = screen.getByLabelText('Retensi riwayat (hari)')
    await user.clear(retention)
    await user.type(retention, '10')
    await user.type(screen.getByLabelText('Saham dikecualikan'), ' 9XX')
    await user.click(screen.getByRole('button', { name: 'Simpan' }))

    expect(screen.getByText('Isi bilangan bulat 1 sampai 20')).toBeVisible()
    expect(screen.getByText('Tidak boleh lebih dari batas alert aktif')).toBeVisible()
    expect(screen.getByText('Pilih minimal satu masa berlaku')).toBeVisible()
    expect(screen.getByText('Isi bilangan bulat 30 sampai 365')).toBeVisible()
    expect(screen.getByText('Kode tidak valid: 9XX')).toBeVisible()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(priceAlertsApi.saveConfig).not.toHaveBeenCalled()
  })

  it('saves the normalized config after confirmation and shows server errors', async () => {
    const user = userEvent.setup()
    vi.mocked(priceAlertsApi.saveConfig)
      .mockRejectedValueOnce(
        new ApiError('invalid_price_alerts_config', 'Batas alert aktif harus 1 sampai 100', 400),
      )
      .mockResolvedValueOnce({ ...overview, can_configure: true })
    renderTab(monitorFixture)
    await unlock(user)

    await user.click(screen.getByRole('switch', { name: 'Aktifkan alert harga' }))
    const maxActive = screen.getByLabelText('Batas alert aktif per nasabah')
    await user.clear(maxActive)
    await user.type(maxActive, '40')
    await user.click(screen.getByRole('checkbox', { name: '180 hari' }))
    const stale = screen.getByLabelText('Batas data basi (menit)')
    await user.clear(stale)
    await user.type(stale, '5')
    await user.type(screen.getByLabelText('Saham dikecualikan'), ', bbca\ngoto')
    expect(screen.getByText('2 kode')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Simpan' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Simpan pengaturan alert harga?' })
    expect(within(dialog).getByText(/Alert harga akan nonaktif/)).toBeVisible()
    await user.click(within(dialog).getByRole('button', { name: 'Simpan' }))

    const expected = {
      ...priceAlertsDefaults,
      enabled: false,
      max_active: 40,
      expiry_days: [7, 30, 90, 180],
      stale_minutes: 5,
      excluded: ['BBCA', 'GOTO'],
    }
    await waitFor(() => expect(priceAlertsApi.saveConfig).toHaveBeenCalledWith(expected))
    expect(await screen.findByText('Batas alert aktif harus 1 sampai 100')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Simpan' }))
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Simpan' }))
    await waitFor(() => expect(priceAlertsApi.saveConfig).toHaveBeenCalledTimes(2))
    expect(await screen.findByText('Pengaturan alert harga disimpan')).toBeInTheDocument()
  })
})
