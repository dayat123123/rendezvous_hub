import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ApiError } from '@/lib/errors'
import { agentFixture } from '@/test/fixtures'
import { renderWithProviders } from '@/test/render'
import { Toaster } from '@/test/toast'

import { contentPolicyApi } from '../api'
import type { MediaSignalsView } from '../media-signals'
import { MediaSignalsCard } from './media-signals-card'

vi.mock('../api', () => ({
  contentPolicyApi: {
    mediaSignals: vi.fn(),
    setMediaSignals: vi.fn(),
  },
}))

const kirana = { ...agentFixture, roles: ['compliance'], display_name: 'Kirana' }

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString()

const view: MediaSignalsView = {
  config: {
    enabled: true,
    ocr: true,
    qr: true,
    duplicates: true,
    blocklist: true,
    duplicate_accounts: 3,
    duplicate_hours: 24,
  },
  version: 2,
  updated_at: '2026-11-29T01:00:00.000Z',
  updated_by: 'Kirana',
  queue: { pending: 4, oldest_pending_at: minutesAgo(2), failed_24h: 1, done_24h: 120 },
  held_7d: { text: 5, qr: 2 },
  blocklist: 7,
}

function renderCard() {
  return renderWithProviders(
    <>
      <MediaSignalsCard />
      <Toaster />
    </>,
    kirana,
  )
}

const heldItem = (text: string) => (_: string, element: Element | null) =>
  element?.tagName === 'LI' && element.textContent === text

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(contentPolicyApi.mediaSignals).mockResolvedValue(view)
})

describe('media signals settings', () => {
  it('shows the queue, the holds per reason, and the blocklist size', async () => {
    renderCard()

    const status = await screen.findByRole('group', { name: 'Status pemeriksaan' })
    expect(within(status).getByText('Antrean menunggu')).toBeVisible()
    expect(within(status).getByText('4')).toBeVisible()
    expect(within(status).getByText('120')).toBeVisible()
    expect(within(status).getByText('7 gambar')).toBeVisible()
    expect(within(status).getByText(heldItem('Teks dalam gambar 5'))).toBeVisible()
    expect(within(status).getByText(heldItem('QR code 2'))).toBeVisible()
    expect(within(status).getByText(heldItem('Gambar berulang 0'))).toBeVisible()
    expect(within(status).getByText(heldItem('Mirip gambar yang dihapus 0'))).toBeVisible()
    expect(within(status).queryByText(/Layanan image-signals mungkin mati/)).toBeNull()
    expect(screen.getByText('Chat CS tidak ikut diperiksa.')).toBeVisible()
    expect(screen.getByText(/Tesseract \(OCR\), ZBar \(QR code\)/)).toBeVisible()
  })

  it('warns when the oldest queued image has waited more than ten minutes', async () => {
    vi.mocked(contentPolicyApi.mediaSignals).mockResolvedValue({
      ...view,
      queue: { ...view.queue, oldest_pending_at: minutesAgo(25) },
    })
    renderCard()

    expect(
      await screen.findByText(
        'Gambar tertua sudah menunggu lebih dari 10 menit. Layanan image-signals mungkin mati atau kewalahan; cek Kesehatan sistem.',
      ),
    ).toBeVisible()
  })

  it('keeps the form locked until edit, validates the ranges, and saves with a note', async () => {
    const user = userEvent.setup()
    vi.mocked(contentPolicyApi.setMediaSignals).mockResolvedValue({
      ...view,
      config: { ...view.config, ocr: false, duplicate_accounts: 5, duplicate_hours: 48 },
    })
    renderCard()

    const accounts = await screen.findByLabelText('Jumlah akun')
    expect(accounts).toBeDisabled()
    expect(screen.getByRole('switch', { name: 'Baca teks dalam gambar (OCR)' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Ubah Teks, QR & gambar berulang' }))

    await user.clear(accounts)
    await user.type(accounts, '1')
    const hours = screen.getByLabelText('Jendela waktu (jam)')
    await user.clear(hours)
    await user.type(hours, '200')
    await user.click(screen.getByRole('button', { name: 'Simpan' }))
    expect(screen.getByText('Isi angka bulat 2–50.')).toBeVisible()
    expect(screen.getByText('Isi angka bulat 1–168.')).toBeVisible()
    expect(screen.queryByRole('dialog')).toBeNull()

    await user.clear(accounts)
    await user.type(accounts, '5')
    await user.clear(hours)
    await user.type(hours, '48')
    await user.click(screen.getByRole('switch', { name: 'Baca teks dalam gambar (OCR)' }))
    await user.click(screen.getByRole('button', { name: 'Simpan' }))

    const dialog = await screen.findByRole('dialog', { name: 'Simpan pengaturan pemeriksaan gambar?' })
    expect(within(dialog).getByText(/Gambar yang sudah ditahan tidak berubah/)).toBeVisible()
    await user.type(within(dialog).getByLabelText('Catatan perubahan'), 'Banyak salah baca')
    await user.click(within(dialog).getByRole('button', { name: 'Simpan' }))

    await waitFor(() =>
      expect(contentPolicyApi.setMediaSignals).toHaveBeenCalledWith(
        {
          enabled: true,
          ocr: false,
          qr: true,
          duplicates: true,
          blocklist: true,
          duplicate_accounts: 5,
          duplicate_hours: 48,
        },
        'Banyak salah baca',
      ),
    )
    expect(await screen.findByText('Pengaturan pemeriksaan gambar disimpan')).toBeVisible()
  })

  it('warns before turning every check off and saves without a note', async () => {
    const user = userEvent.setup()
    vi.mocked(contentPolicyApi.setMediaSignals).mockResolvedValue({
      ...view,
      config: { ...view.config, enabled: false },
    })
    renderCard()

    await user.click(await screen.findByRole('button', { name: 'Ubah Teks, QR & gambar berulang' }))
    await user.click(screen.getByRole('switch', { name: 'Aktifkan' }))
    await user.click(screen.getByRole('button', { name: 'Simpan' }))
    const dialog = await screen.findByRole('dialog', { name: 'Simpan pengaturan pemeriksaan gambar?' })
    expect(within(dialog).getByText(/tidak akan diperiksa teks, QR, maupun kemiripannya/)).toBeVisible()
    await user.click(within(dialog).getByRole('button', { name: 'Simpan' }))

    await waitFor(() =>
      expect(contentPolicyApi.setMediaSignals).toHaveBeenCalledWith({ ...view.config, enabled: false }, null),
    )
  })

  it('shows the server validation message when saving fails', async () => {
    const user = userEvent.setup()
    vi.mocked(contentPolicyApi.setMediaSignals).mockRejectedValue(
      new ApiError('invalid_media_signals', 'Jendela gambar berulang harus 1 sampai 168 jam', 400),
    )
    renderCard()

    await user.click(await screen.findByRole('button', { name: 'Ubah Teks, QR & gambar berulang' }))
    await user.click(screen.getByRole('switch', { name: 'Baca QR code' }))
    await user.click(screen.getByRole('button', { name: 'Simpan' }))
    const dialog = await screen.findByRole('dialog', { name: 'Simpan pengaturan pemeriksaan gambar?' })
    await user.click(within(dialog).getByRole('button', { name: 'Simpan' }))

    expect(await screen.findByText('Jendela gambar berulang harus 1 sampai 168 jam')).toBeVisible()
  })

  it('shows the error instead of the form when the role is missing', async () => {
    vi.mocked(contentPolicyApi.mediaSignals).mockRejectedValue(
      new ApiError('role_forbidden', 'Hanya Kepatuhan atau Super Admin', 403),
    )
    renderCard()

    expect(await screen.findByRole('alert')).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Ubah Teks, QR & gambar berulang' })).toBeNull()
    expect(screen.queryByLabelText('Jumlah akun')).toBeNull()
  })
})
