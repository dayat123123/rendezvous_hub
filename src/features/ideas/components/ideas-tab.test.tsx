import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ApiError } from '@/lib/errors'
import { agentFixture, monitorFixture } from '@/test/fixtures'
import { renderWithProviders } from '@/test/render'
import { Toaster } from '@/test/toast'

import { ideasApi } from '../api'
import { ideasDefaults, normalizeItem } from '../logic'
import type { IdeaItem, IdeasOverview } from '../types'
import { IdeasTab } from './ideas-tab'

vi.mock('../api', () => ({
  ideasApi: { overview: vi.fn(), list: vi.fn(), cancel: vi.fn(), reviewGap: vi.fn(), saveConfig: vi.fn() },
}))

const moderator = { ...agentFixture, roles: ['community'], community_permissions: ['community.moderate'] }

const overview: IdeasOverview = {
  config: { ...ideasDefaults, enabled: true },
  can_configure: false,
  data: {
    latest_day: null,
    latest_stocks: 0,
    latest_received_at: null,
    ready_day: null,
    days_30: 0,
    codes: 0,
  },
  counts: { pending: 4, open: 12, resolved_30d: 30, void_30d: 3 },
  gaps: [],
}

const withData: IdeasOverview = {
  ...overview,
  data: {
    latest_day: new Date().toISOString().slice(0, 10),
    latest_stocks: 912,
    latest_received_at: new Date().toISOString(),
    ready_day: null,
    days_30: 20,
    codes: 915,
  },
}

const idea: IdeaItem = normalizeItem({
  post_id: 'post-1',
  author_id: 'user-1',
  author_username: 'budi',
  author_name: 'Budi Santoso',
  body: '$BBCA siap tembus 10.500',
  post_status: 'visible',
  stock_code: 'BBCA',
  direction: 'bullish',
  target_price: 10500,
  stop_price: 9500,
  horizon_days: 20,
  status: 'open',
  void_reason: null,
  entry_date: '2026-11-25',
  entry_price: 10000,
  last_close: 10200,
  days_used: 3,
  follower_count: 7,
  created_at: '2026-11-24T05:00:00.000Z',
})

const finished: IdeaItem = {
  ...idea,
  post_id: 'post-2',
  author_username: 'sari',
  author_name: 'Sari Dewi',
  stock_code: 'GOTO',
  direction: 'bearish',
  status: 'void',
  void_reason: 'price_gap',
  target_price: null,
  stop_price: null,
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(ideasApi.overview).mockResolvedValue(overview)
  vi.mocked(ideasApi.list).mockResolvedValue({ items: [idea, finished], next_cursor: null })
})

function renderTab(agent = moderator) {
  return renderWithProviders(
    <>
      <IdeasTab />
      <Toaster />
    </>,
    agent,
  )
}

describe('IdeasTab', () => {
  it('warns when idea tracking is on but no price data has arrived, and hides settings', async () => {
    renderTab()

    expect(await screen.findByText(/Jejak ide aktif, tetapi belum ada data harga dari OLT/)).toBeVisible()
    const metrics = screen.getByText('Menunggu harga acuan', { selector: 'dt' }).closest('dl')
    expect(metrics).not.toBeNull()
    expect(within(metrics as HTMLElement).getByText('12')).toBeVisible()
    expect(screen.queryByRole('heading', { name: 'Lonjakan harga perlu ditinjau' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Pengaturan jejak ide' })).not.toBeInTheDocument()
    expect(await screen.findByText('Budi Santoso')).toBeVisible()
    expect(ideasApi.list).toHaveBeenCalledWith({ status: 'active', stock: null }, null)
  })

  it('explains that ideas wait for OLT data when the feature is off, and flags stale data', async () => {
    vi.mocked(ideasApi.overview).mockResolvedValueOnce({ ...overview, config: ideasDefaults })
    const view = renderTab()
    expect(await screen.findByText(/Belum ada data harga\. Ide menunggu harga harian dari OLT/)).toBeVisible()
    expect(screen.getByText(/izin Kirim harga harian/)).toBeVisible()
    view.unmount()

    vi.mocked(ideasApi.overview).mockResolvedValueOnce({
      ...withData,
      data: { ...withData.data, latest_day: '2026-01-05' },
    })
    renderTab()
    expect(await screen.findByText(/Data harga terakhir untuk 5 Jan 2026/)).toBeVisible()
  })

  it('shows no data warning when prices are fresh', async () => {
    vi.mocked(ideasApi.overview).mockResolvedValue(withData)
    renderTab()

    expect(await screen.findByText('912')).toBeVisible()
    expect(screen.queryByText(/belum ada data harga/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Data harga terakhir untuk/)).not.toBeInTheDocument()
  })

  it('marks a price jump as a corporate action after confirmation', async () => {
    const user = userEvent.setup()
    const gap = {
      code: 'GOTO',
      trade_date: '2026-11-27',
      prev_close: 60,
      close: 300,
      change_pct: 400,
      created_at: '2026-11-27T10:00:00.000Z',
      review_until: '2026-12-04T10:00:00.000Z',
      ideas: 5,
    }
    vi.mocked(ideasApi.overview).mockResolvedValue({ ...withData, gaps: [gap] })
    vi.mocked(ideasApi.reviewGap).mockResolvedValue(withData)
    renderTab()

    expect(await screen.findByRole('heading', { name: 'Lonjakan harga perlu ditinjau' })).toBeVisible()
    expect(screen.getByText('60 → 300')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Tandai $GOTO 27 Nov 2026 sebagai aksi korporasi' }))
    const dialog = await screen.findByRole('alertdialog', {
      name: 'Tandai lonjakan $GOTO sebagai aksi korporasi?',
    })
    expect(within(dialog).getByText(/5 ide aktif pada \$GOTO tidak dinilai/)).toBeVisible()
    await user.click(within(dialog).getByRole('button', { name: 'Aksi korporasi' }))

    await waitFor(() => expect(ideasApi.reviewGap).toHaveBeenCalledWith('GOTO', '2026-11-27', 'confirmed'))
    expect(await screen.findByText('Lonjakan $GOTO ditandai aksi korporasi')).toBeInTheDocument()
    await waitFor(() =>
      expect(
        screen.queryByRole('heading', { name: 'Lonjakan harga perlu ditinjau' }),
      ).not.toBeInTheDocument(),
    )
  })

  it('lets evaluation continue when the jump is not a corporate action', async () => {
    const user = userEvent.setup()
    const gap = {
      code: 'BREN',
      trade_date: '2026-11-26',
      prev_close: 5000,
      close: 7500,
      change_pct: 50,
      created_at: '2026-11-26T10:00:00.000Z',
      review_until: '2026-12-03T10:00:00.000Z',
      ideas: 2,
    }
    vi.mocked(ideasApi.overview).mockResolvedValue({ ...withData, gaps: [gap] })
    vi.mocked(ideasApi.reviewGap).mockResolvedValue(withData)
    renderTab()

    await user.click(
      await screen.findByRole('button', { name: 'Tandai $BREN 26 Nov 2026 bukan aksi korporasi' }),
    )
    const dialog = await screen.findByRole('alertdialog', { name: 'Lonjakan $BREN bukan aksi korporasi?' })
    await user.click(within(dialog).getByRole('button', { name: 'Bukan aksi korporasi' }))
    await waitFor(() => expect(ideasApi.reviewGap).toHaveBeenCalledWith('BREN', '2026-11-26', 'dismissed'))
  })

  it('lists ideas with Indonesian statuses and void reasons', async () => {
    renderTab()

    const table = await screen.findByRole('table', { name: 'Daftar ide' })
    expect(within(table).getByText('$BBCA')).toBeVisible()
    expect(within(table).getByText('Bullish')).toBeVisible()
    expect(within(table).getByText('Target 10.500')).toBeVisible()
    expect(within(table).getByText('Batas 9.500')).toBeVisible()
    expect(within(table).getByText('Hari ke-3 dari 20')).toBeVisible()
    expect(within(table).getByText('+2%')).toBeVisible()
    expect(within(table).getByText('Tidak dinilai')).toBeVisible()
    expect(within(table).getByText('Aksi korporasi atau lonjakan harga')).toBeVisible()
    expect(within(table).getByText('Tanpa target dan batas')).toBeVisible()
    expect(within(table).queryByRole('button', { name: /Batalkan ide \$GOTO/ })).not.toBeInTheDocument()
  })

  it('filters by status and stock code', async () => {
    const user = userEvent.setup()
    renderTab()
    await screen.findByText('Budi Santoso')

    await user.click(screen.getByRole('radio', { name: 'Tidak dinilai' }))
    await waitFor(() => expect(ideasApi.list).toHaveBeenCalledWith({ status: 'void', stock: null }, null))
    await user.type(screen.getByRole('searchbox', { name: 'Kode saham' }), '$bbca')
    await waitFor(() => expect(ideasApi.list).toHaveBeenCalledWith({ status: 'void', stock: 'BBCA' }, null))
  })

  it('loads more ideas with the next cursor', async () => {
    const user = userEvent.setup()
    vi.mocked(ideasApi.list)
      .mockResolvedValueOnce({ items: [idea], next_cursor: 'cursor-1' })
      .mockResolvedValueOnce({ items: [finished], next_cursor: null })
    renderTab()

    await user.click(await screen.findByRole('button', { name: 'Muat lagi' }))
    await waitFor(() =>
      expect(ideasApi.list).toHaveBeenLastCalledWith({ status: 'active', stock: null }, 'cursor-1'),
    )
    expect(await screen.findByText('Semua ide untuk filter ini sudah ditampilkan.')).toBeVisible()
  })

  it('requires a reason before cancelling an idea', async () => {
    const user = userEvent.setup()
    vi.mocked(ideasApi.cancel).mockResolvedValue({ ...idea, status: 'void', void_reason: 'moderator' })
    renderTab()

    await user.click(await screen.findByRole('button', { name: 'Batalkan ide $BBCA dari @budi' }))
    const dialog = await screen.findByRole('dialog', { name: 'Batalkan ide $BBCA dari @budi?' })
    await user.click(within(dialog).getByRole('button', { name: 'Batalkan ide' }))
    expect(ideasApi.cancel).not.toHaveBeenCalled()
    await user.type(within(dialog).getByLabelText('Alasan'), 'abc')
    await user.click(within(dialog).getByRole('button', { name: 'Batalkan ide' }))
    expect(ideasApi.cancel).not.toHaveBeenCalled()

    await user.type(within(dialog).getByLabelText('Alasan'), ' — pump terkoordinasi')
    await user.click(within(dialog).getByRole('button', { name: 'Batalkan ide' }))
    await waitFor(() => expect(ideasApi.cancel).toHaveBeenCalledWith('post-1', 'abc — pump terkoordinasi'))
    expect(await screen.findByText('Ide $BBCA dibatalkan')).toBeInTheDocument()
  })

  it('shows the server message when cancelling fails', async () => {
    const user = userEvent.setup()
    vi.mocked(ideasApi.cancel).mockRejectedValue(new ApiError('idea_finished', 'Ide ini sudah selesai', 409))
    renderTab()

    await user.click(await screen.findByRole('button', { name: 'Batalkan ide $BBCA dari @budi' }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText('Alasan'), 'Spam berulang')
    await user.click(within(dialog).getByRole('button', { name: 'Batalkan ide' }))
    expect(await screen.findByText('Ide ini sudah selesai')).toBeInTheDocument()
  })
})

describe('IdeasTab settings', () => {
  beforeEach(() => {
    vi.mocked(ideasApi.overview).mockResolvedValue({ ...withData, can_configure: true })
  })

  async function unlock(user: ReturnType<typeof userEvent.setup>) {
    await user.click(await screen.findByRole('button', { name: 'Ubah Pengaturan jejak ide' }))
  }

  it('starts locked and validates the server ranges before saving', async () => {
    const user = userEvent.setup()
    renderTab(monitorFixture)

    expect(await screen.findByLabelText('Batas ide aktif per orang')).toBeDisabled()
    await unlock(user)
    const maxOpen = screen.getByLabelText('Batas ide aktif per orang')
    await user.clear(maxOpen)
    await user.type(maxOpen, '0')
    const cutoff = screen.getByLabelText('Batas waktu harga acuan')
    await user.clear(cutoff)
    await user.type(cutoff, '17:30')
    await user.click(screen.getByRole('checkbox', { name: '5 hari bursa' }))
    await user.click(screen.getByRole('checkbox', { name: '20 hari bursa' }))
    await user.click(screen.getByRole('checkbox', { name: '60 hari bursa' }))
    await user.type(screen.getByLabelText('Saham dikecualikan'), 'BBCA 9XX')
    await user.click(screen.getByRole('button', { name: 'Simpan' }))

    expect(screen.getByText('Isi bilangan bulat 1 sampai 100')).toBeVisible()
    expect(screen.getByText('Gunakan format JJ:MM antara 14:00 dan 16:59')).toBeVisible()
    expect(screen.getByText('Pilih minimal satu jangka')).toBeVisible()
    expect(screen.getByText('Kode tidak valid: 9XX')).toBeVisible()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(ideasApi.saveConfig).not.toHaveBeenCalled()
  })

  it('saves the normalized config after confirmation and shows server errors', async () => {
    const user = userEvent.setup()
    vi.mocked(ideasApi.saveConfig)
      .mockRejectedValueOnce(new ApiError('invalid_ideas_config', 'Batas ide aktif harus 1 sampai 100', 400))
      .mockResolvedValueOnce({ ...withData, can_configure: true })
    renderTab(monitorFixture)
    await unlock(user)

    await user.click(screen.getByRole('switch', { name: 'Aktifkan jejak ide' }))
    await user.click(screen.getByRole('checkbox', { name: '10 hari bursa' }))
    const threshold = screen.getByLabelText('Ambang lonjakan harga (%)')
    await user.clear(threshold)
    await user.type(threshold, '50')
    await user.type(screen.getByLabelText('Saham dikecualikan'), 'goto, bbca\nGOTO')
    expect(screen.getByText('2 kode')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Simpan' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Simpan pengaturan jejak ide?' })
    expect(within(dialog).getByText(/Jejak ide akan nonaktif/)).toBeVisible()
    await user.click(within(dialog).getByRole('button', { name: 'Simpan' }))

    const expected = {
      ...ideasDefaults,
      enabled: false,
      horizons: [5, 10, 20, 60],
      gap_threshold: 50,
      excluded: ['BBCA', 'GOTO'],
    }
    await waitFor(() => expect(ideasApi.saveConfig).toHaveBeenCalledWith(expected))
    expect(await screen.findByText('Batas ide aktif harus 1 sampai 100')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Simpan' }))
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Simpan' }))
    await waitFor(() => expect(ideasApi.saveConfig).toHaveBeenCalledTimes(2))
    expect(await screen.findByText('Pengaturan jejak ide disimpan')).toBeInTheDocument()
  })
})
