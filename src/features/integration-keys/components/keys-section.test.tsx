import type * as RouterModule from '@tanstack/react-router'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { AccountRef } from '@/features/community/types'
import { ApiError } from '@/lib/errors'
import type * as SupabaseModule from '@/lib/supabase'
import { monitorFixture } from '@/test/fixtures'
import { renderWithProviders } from '@/test/render'
import { Toaster } from '@/test/toast'

import { integrationKeysApi } from '../api'
import type { IntegrationBroadcast, IntegrationKey, IntegrationStats } from '../types'
import { IntegrationKeysSection } from './keys-section'

vi.mock('../api', () => ({
  integrationKeysApi: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    revoke: vi.fn(),
    remove: vi.fn(),
    stats: vi.fn(),
    statsDaily: vi.fn(),
    officialAccounts: vi.fn(),
    broadcasts: vi.fn(),
  },
}))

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
      search?: Record<string, string>
      children: React.ReactNode
    }) =>
      createElement(
        'a',
        { href: `${to}${search ? `?${new URLSearchParams(search).toString()}` : ''}` },
        children,
      ),
  }
})

vi.mock('@/lib/supabase', async (importOriginal) => ({
  ...(await importOriginal<typeof SupabaseModule>()),
  appEnv: () => ({
    supabaseUrl: 'http://localhost:8000',
    publicApiUrl: 'https://api.olt.test',
    anonKey: 'anon-test',
  }),
}))

const SECRET = 'oik_Zm9vYmFyYmF6cXV4cXV1eGNvcmdlZ3JhdWx0Z2FycGx5d2FsZG8'

const notifyKey: IntegrationKey = {
  id: 'key-1',
  name: 'Sistem notifikasi produksi',
  prefix: 'AbCdEfGh',
  hint: 'oik_AbCdEfGh…',
  scopes: ['notify'],
  official_account: null,
  allowed_cidrs: ['10.20.0.0/16'],
  rate_limit_per_minute: 600,
  status: 'active',
  created_by: { id: 'adi', name: 'Adi' },
  created_at: '2026-11-03T01:00:00.000Z',
  updated_at: '2026-11-03T01:00:00.000Z',
  disabled_at: null,
  revoked_at: null,
  revoked_by: null,
  revoke_reason: null,
  last_used_at: '2026-11-03T02:00:00.000Z',
  last_used_ip: '10.20.1.5',
}

const stats: IntegrationStats = {
  days: 7,
  from: '2026-10-28',
  keys: [
    {
      id: 'key-1',
      name: 'Sistem notifikasi produksi',
      prefix: 'AbCdEfGh',
      status: 'active',
      last_used_at: null,
      received: 120,
      queued: 100,
      devices: 180,
      no_recipient: 15,
      duplicate: 4,
      invalid: 1,
      posts: 0,
      posts_rejected: 0,
      push: { sent: 170, failed: 10, invalid: 2, expired: 1, pending: 0 },
    },
  ],
  daily: [{ day: '2026-11-03', received: 120, queued: 100, no_recipient: 15, posts: 0 }],
  linked: { accounts: 3, profiles: 2 },
}

const broadcastBase: IntegrationBroadcast = {
  id: 'bc-1',
  key: { id: 'key-1', name: 'Sistem notifikasi produksi', prefix: 'AbCdEfGh' },
  message_id: 'market-close-20261103',
  kind: 'market',
  title: { id: 'Pasar tutup lebih awal', en: 'Market closes early' },
  category: 'important',
  channels: ['inbox', 'push'],
  target: { type: 'all' },
  status: 'done',
  targeted: 1500,
  recipients: 1400,
  devices: 2100,
  inbox: 1350,
  capped: 0,
  pref_skipped: 50,
  opened: 700,
  tapped: 245,
  open_rate: 50,
  tap_rate: 17.5,
  error: null,
  created_at: '2026-11-03T02:00:00.000Z',
  started_at: '2026-11-03T02:00:01.000Z',
  finished_at: '2026-11-03T02:00:09.000Z',
}

const research: AccountRef = {
  id: 'acc-1',
  username: 'olt_research',
  display_name: 'OLT Research',
  avatar_url: null,
}

function renderSection(agent = monitorFixture) {
  return renderWithProviders(
    <>
      <IntegrationKeysSection />
      <Toaster />
    </>,
    agent,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(integrationKeysApi.list).mockResolvedValue([notifyKey])
  vi.mocked(integrationKeysApi.stats).mockResolvedValue(stats)
  vi.mocked(integrationKeysApi.officialAccounts).mockResolvedValue([research])
  vi.mocked(integrationKeysApi.statsDaily).mockResolvedValue([])
  vi.mocked(integrationKeysApi.broadcasts).mockResolvedValue([])
})

describe('IntegrationKeysSection', () => {
  it('lists keys with scopes, allowed IPs, status, and per-key statistics', async () => {
    renderSection()

    const list = await screen.findByRole('table', { name: 'API key' })
    const row = within(list).getByRole('row', { name: /Sistem notifikasi produksi/ })
    expect(within(row).getByText('oik_AbCdEfGh…')).toBeInTheDocument()
    expect(within(row).getByText('Notifikasi per rekening')).toBeInTheDocument()
    expect(within(row).getByText('10.20.0.0/16')).toBeInTheDocument()
    expect(within(row).getByText('Aktif')).toBeInTheDocument()
    expect(within(row).getByText('10.20.1.5')).toBeInTheDocument()

    const perKey = await screen.findByRole('table', { name: 'Statistik per API key' })
    expect(within(perKey).getByText('180')).toBeInTheDocument()
    expect(screen.getByText('94% berhasil')).toBeInTheDocument()
    expect(
      screen.getByText(/https:\/\/api\.olt\.test\/integration\/v1\/notify\/messages/),
    ).toBeInTheDocument()
  })

  it('validates the form, then shows the new key only once and never caches it', async () => {
    const user = userEvent.setup()
    vi.mocked(integrationKeysApi.create).mockResolvedValue({
      key: { ...notifyKey, id: 'key-2', name: 'Sistem notifikasi baru' },
      secret: SECRET,
    })
    const { client } = renderSection()

    await user.click(screen.getByRole('button', { name: 'Buat API key' }))
    const dialog = await screen.findByRole('dialog', { name: 'Buat API key' })
    await user.clear(within(dialog).getByLabelText('Batas request per menit'))
    await user.type(within(dialog).getByLabelText('Batas request per menit'), '0')
    await user.type(within(dialog).getByLabelText('IP atau CIDR yang diizinkan'), '10.0.0.0/40')
    await user.click(within(dialog).getByRole('button', { name: 'Buat API key' }))

    expect(within(dialog).getByText('Isi nama key.')).toBeVisible()
    expect(within(dialog).getByText('Isi angka bulat 1–100.000.')).toBeVisible()
    expect(within(dialog).getByText('Alamat tidak valid: 10.0.0.0/40')).toBeVisible()
    expect(integrationKeysApi.create).not.toHaveBeenCalled()

    await user.type(within(dialog).getByLabelText('Nama key'), 'Sistem notifikasi baru')
    await user.clear(within(dialog).getByLabelText('Batas request per menit'))
    await user.type(within(dialog).getByLabelText('Batas request per menit'), '1200')
    await user.clear(within(dialog).getByLabelText('IP atau CIDR yang diizinkan'))
    await user.type(within(dialog).getByLabelText('IP atau CIDR yang diizinkan'), '203.0.113.7')
    await user.click(within(dialog).getByRole('button', { name: 'Buat API key' }))

    await waitFor(() =>
      expect(integrationKeysApi.create).toHaveBeenCalledWith({
        name: 'Sistem notifikasi baru',
        scopes: ['notify'],
        official_account_id: null,
        allowed_cidrs: ['203.0.113.7'],
        rate_limit_per_minute: 1200,
        enabled: true,
      }),
    )
    const secret = await screen.findByRole('dialog', { name: 'API key dibuat' })
    expect(within(secret).getByText(SECRET)).toBeInTheDocument()
    expect(within(secret).getByRole('alert')).toHaveTextContent('Jangan tempel di kode')
    const done = within(secret).getByRole('button', { name: 'Selesai' })
    expect(done).toBeDisabled()

    await user.keyboard('{Escape}')
    expect(screen.getByRole('dialog', { name: 'API key dibuat' })).toBeInTheDocument()

    await user.click(within(secret).getByRole('button', { name: 'Salin' }))
    expect(await navigator.clipboard.readText()).toBe(SECRET)
    await user.click(within(secret).getByRole('checkbox', { name: /sudah menyimpan key/ }))
    await user.click(done)

    await waitFor(() => expect(screen.queryByText(SECRET)).not.toBeInTheDocument())
    const cached = JSON.stringify([
      client
        .getQueryCache()
        .getAll()
        .map((query) => query.state.data),
      client
        .getMutationCache()
        .getAll()
        .map((mutation) => mutation.state.data),
    ])
    expect(cached).not.toContain(SECRET)
  })

  it('creates a read-only system health key and shows how to call it with the new key', async () => {
    const user = userEvent.setup()
    vi.mocked(integrationKeysApi.create).mockResolvedValue({
      key: { ...notifyKey, id: 'key-3', name: 'Dasbor kantor', scopes: ['health_read'], allowed_cidrs: [] },
      secret: SECRET,
    })
    renderSection()

    await user.click(await screen.findByRole('radio', { name: 'Kesehatan sistem' }))
    const card = await screen.findByRole('list', { name: 'API kesehatan sistem' })
    expect(
      within(card).getByText('GET https://api.olt.test/integration/v1/system/health'),
    ).toBeInTheDocument()
    expect(within(card).getByText('GET https://api.olt.test/integration/v1/system/nodes')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Buat API key' }))
    const dialog = await screen.findByRole('dialog', { name: 'Buat API key' })
    await user.type(within(dialog).getByLabelText('Nama key'), 'Dasbor kantor')
    await user.click(within(dialog).getByRole('checkbox', { name: /^Notifikasi per rekening/ }))
    await user.click(within(dialog).getByRole('checkbox', { name: /^Baca kesehatan sistem/ }))
    expect(within(dialog).getByText(/hanya baca; tidak bisa menandai alert/i)).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Buat API key' }))

    await waitFor(() =>
      expect(integrationKeysApi.create).toHaveBeenCalledWith(
        expect.objectContaining({ scopes: ['health_read'] }),
      ),
    )
    const secret = await screen.findByRole('dialog', { name: 'API key dibuat' })
    const usage = within(secret).getByRole('region', { name: 'Cara memakai key ini' })
    expect(
      within(usage).getByText('GET https://api.olt.test/integration/v1/system/nodes'),
    ).toBeInTheDocument()
    const command = `"https://api.olt.test/integration/v1/system/health" -H "Authorization: Bearer ${SECRET}"`
    expect(within(usage).getByText(`curl -sS ${command}`)).toBeInTheDocument()
    expect(within(usage).getByText(`curl.exe -sS ${command}`)).toBeInTheDocument()
    expect(within(usage).getByText(/sudah terisi, tinggal salin/)).toBeInTheDocument()
    expect(
      within(usage).getByText(/alamat internal probe, lokasi backup, dan detail kanal alert/),
    ).toBeInTheDocument()
  })

  it('shows a ready example without the anon key and hides broadcasts for a health-only key', async () => {
    const user = userEvent.setup()
    vi.mocked(integrationKeysApi.list).mockResolvedValue([
      notifyKey,
      { ...notifyKey, id: 'key-4', name: 'monitoring-key', scopes: ['health_read'] },
    ])
    renderSection()

    await screen.findByText('monitoring-key')
    expect(screen.getByRole('button', { name: 'Broadcast Sistem notifikasi produksi' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Broadcast monitoring-key' })).not.toBeInTheDocument()
    expect(screen.getByText(/integration\/v1\/notify\/messages/)).not.toHaveTextContent('apikey')
    await user.click(screen.getByRole('radio', { name: 'Kesehatan sistem' }))
    expect(
      screen.getByText(
        'curl.exe -sS "https://api.olt.test/integration/v1/system/health" -H "Authorization: Bearer <API_KEY>"',
      ),
    ).toBeInTheDocument()
    expect(screen.queryByText(/apikey:/)).not.toBeInTheDocument()
  })

  it('separates notification statistics from the system health guide', async () => {
    const user = userEvent.setup()
    renderSection()

    const views = await screen.findByRole('region', { name: 'Panduan dan statistik' })
    expect(within(views).getByRole('radio', { name: 'Notifikasi & bot' })).toBeChecked()
    expect(await within(views).findByText('Statistik notifikasi & bot')).toBeInTheDocument()
    expect(within(views).getByText('Contoh pemanggilan API')).toBeInTheDocument()
    expect(within(views).queryByText('API kesehatan sistem')).not.toBeInTheDocument()

    await user.click(within(views).getByRole('radio', { name: 'Kesehatan sistem' }))
    expect(within(views).getByText('API kesehatan sistem')).toBeInTheDocument()
    expect(within(views).getByText(/tidak punya statistik pengiriman/)).toBeInTheDocument()
    expect(within(views).queryByText('Statistik notifikasi & bot')).not.toBeInTheDocument()
    expect(within(views).queryByText('Contoh pemanggilan API')).not.toBeInTheDocument()
  })

  it('deletes a revoked key after confirmation and offers delete only for revoked keys', async () => {
    const user = userEvent.setup()
    const revokedKey: IntegrationKey = {
      ...notifyKey,
      id: 'key-old',
      name: 'Key lama',
      status: 'revoked',
      revoked_at: '2026-11-20T01:00:00.000Z',
      revoked_by: { id: 'adi', name: 'Adi' },
      revoke_reason: 'Sistem lama dimatikan',
    }
    vi.mocked(integrationKeysApi.list).mockResolvedValue([notifyKey, revokedKey])
    vi.mocked(integrationKeysApi.remove).mockResolvedValue({ id: 'key-old', deleted: true })
    renderSection()

    await screen.findByText('Key lama')
    expect(screen.queryByRole('button', { name: 'Hapus Sistem notifikasi produksi' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ubah Key lama' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Hapus Key lama' }))
    const confirm = await screen.findByRole('alertdialog', { name: 'Hapus API key Key lama?' })
    expect(within(confirm).getByText(/jejak audit tetap tersimpan/)).toBeInTheDocument()
    await user.click(within(confirm).getByRole('button', { name: 'Batal' }))
    expect(integrationKeysApi.remove).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Hapus Key lama' }))
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Hapus' }))
    await waitFor(() => expect(integrationKeysApi.remove).toHaveBeenCalledWith('key-old'))
    expect(await screen.findByText('API key Key lama dihapus')).toBeInTheDocument()
  })

  it('shows the research guide with both endpoints, the limits, and a link to Komunitas', async () => {
    const user = userEvent.setup()
    renderSection()

    const views = await screen.findByRole('region', { name: 'Panduan dan statistik' })
    await user.click(within(views).getByRole('radio', { name: 'Riset' }))
    expect(within(views).getByText('API riset')).toBeInTheDocument()
    expect(within(views).getByText(/dipantau di Komunitas → Riset/)).toBeInTheDocument()
    const endpoints = within(views).getByRole('list', { name: 'API riset' })
    expect(
      within(endpoints).getByText('POST https://api.olt.test/integration/v1/research'),
    ).toBeInTheDocument()
    expect(
      within(endpoints).getByText('GET https://api.olt.test/integration/v1/research/{id}'),
    ).toBeInTheDocument()
    expect(within(views).getByText('Maksimal 8 MiB per file.')).toBeInTheDocument()
    expect(within(views).getByText('Maksimal 120 file per key per jam.')).toBeInTheDocument()
    expect(within(views).getByText(/Maksimal 2 unggahan diproses bersamaan/)).toBeInTheDocument()
    expect(
      within(views).getByText(
        'curl.exe -sS -X POST "https://api.olt.test/integration/v1/research" -H "Authorization: Bearer <API_KEY>" -H "Content-Type: application/zip" --data-binary "@instance.zip"',
      ),
    ).toBeInTheDocument()
    expect(within(views).getByRole('link', { name: 'Buka Komunitas → Riset' })).toHaveAttribute(
      'href',
      '/community?tab=research',
    )
    expect(within(views).queryByText('Statistik notifikasi & bot')).not.toBeInTheDocument()
  })

  it('creates a research key and shows ready upload examples with the new key', async () => {
    const user = userEvent.setup()
    vi.mocked(integrationKeysApi.create).mockResolvedValue({
      key: { ...notifyKey, id: 'key-5', name: 'Data laporan OLT', scopes: ['research'] },
      secret: SECRET,
    })
    renderSection()

    await user.click(await screen.findByRole('button', { name: 'Buat API key' }))
    const dialog = await screen.findByRole('dialog', { name: 'Buat API key' })
    await user.type(within(dialog).getByLabelText('Nama key'), 'Data laporan OLT')
    await user.click(within(dialog).getByRole('checkbox', { name: /^Notifikasi per rekening/ }))
    await user.click(within(dialog).getByRole('checkbox', { name: /^Kirim riset/ }))
    expect(within(dialog).getByText(/instance\.zip XBRL dari IDX/)).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Buat API key' }))

    await waitFor(() =>
      expect(integrationKeysApi.create).toHaveBeenCalledWith(
        expect.objectContaining({ scopes: ['research'] }),
      ),
    )
    const secret = await screen.findByRole('dialog', { name: 'API key dibuat' })
    const usage = within(secret).getByRole('region', { name: 'Cara mengirim riset' })
    const head = `-sS -X POST "https://api.olt.test/integration/v1/research" -H "Authorization: Bearer ${SECRET}" -H "Content-Type: application/zip"`
    expect(within(usage).getByText(`curl ${head} --data-binary @instance.zip`)).toBeInTheDocument()
    expect(within(usage).getByText(`curl.exe ${head} --data-binary "@instance.zip"`)).toBeInTheDocument()
    expect(within(usage).getByText(/sudah terisi/)).toBeInTheDocument()
    expect(within(secret).queryByRole('region', { name: 'Cara memakai key ini' })).not.toBeInTheDocument()
  })

  it('shows the daily price guide with the endpoint and a link to Jejak ide', async () => {
    const user = userEvent.setup()
    renderSection()

    const views = await screen.findByRole('region', { name: 'Panduan dan statistik' })
    await user.click(within(views).getByRole('radio', { name: 'Harga harian' }))
    expect(within(views).getByText('API harga harian')).toBeInTheDocument()
    const endpoints = within(views).getByRole('list', { name: 'API harga harian' })
    expect(
      within(endpoints).getByText('POST https://api.olt.test/integration/v1/market/daily-prices'),
    ).toBeInTheDocument()
    expect(within(views).getByText(/Maksimal 1\.000 baris per request/)).toBeInTheDocument()
    expect(within(views).getByRole('link', { name: 'Buka Komunitas → Jejak ide' })).toHaveAttribute(
      'href',
      '/community?tab=ideas',
    )
  })

  it('creates a daily price key and shows ready examples with the new key', async () => {
    const user = userEvent.setup()
    vi.mocked(integrationKeysApi.create).mockResolvedValue({
      key: { ...notifyKey, id: 'key-6', name: 'Harga harian OLT', scopes: ['market_data'] },
      secret: SECRET,
    })
    renderSection()

    await user.click(await screen.findByRole('button', { name: 'Buat API key' }))
    const dialog = await screen.findByRole('dialog', { name: 'Buat API key' })
    await user.type(within(dialog).getByLabelText('Nama key'), 'Harga harian OLT')
    await user.click(within(dialog).getByRole('checkbox', { name: /^Notifikasi per rekening/ }))
    await user.click(within(dialog).getByRole('checkbox', { name: /^Kirim harga harian/ }))
    expect(within(dialog).getByText(/harga penutupan harian \(OHLC\) semua saham/)).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Buat API key' }))

    await waitFor(() =>
      expect(integrationKeysApi.create).toHaveBeenCalledWith(
        expect.objectContaining({ scopes: ['market_data'] }),
      ),
    )
    const secret = await screen.findByRole('dialog', { name: 'API key dibuat' })
    const usage = within(secret).getByRole('region', { name: 'Cara mengirim harga harian' })
    const head = `-sS -X POST "https://api.olt.test/integration/v1/market/daily-prices" -H "Authorization: Bearer ${SECRET}" -H "Content-Type: application/json"`
    expect(within(usage).getByText(`curl.exe ${head} --data-binary "@prices.json"`)).toBeInTheDocument()
    expect(within(usage).getByText(/sudah terisi/)).toBeInTheDocument()
    expect(within(secret).queryByRole('region', { name: 'Cara mengirim riset' })).not.toBeInTheDocument()
  })

  it('loads the API documentation view on demand with every endpoint', async () => {
    const user = userEvent.setup()
    renderSection()

    const views = await screen.findByRole('region', { name: 'Panduan dan statistik' })
    expect(within(views).queryByRole('heading', { name: 'Dokumentasi API' })).not.toBeInTheDocument()
    await user.click(within(views).getByRole('radio', { name: 'Dokumentasi API' }))
    expect(
      await within(views).findByRole('heading', { name: 'Dokumentasi API' }, { timeout: 5_000 }),
    ).toBeInTheDocument()
    expect(within(views).getByText(/Rujukan semua endpoint integrasi/)).toBeInTheDocument()
    expect(within(views).getByRole('region', { name: 'Harga harian' })).toBeInTheDocument()
    expect(within(views).queryByText('Statistik notifikasi & bot')).not.toBeInTheDocument()
  })

  it('shows no health usage for a key without the health scope', async () => {
    const user = userEvent.setup()
    vi.mocked(integrationKeysApi.create).mockResolvedValue({ key: notifyKey, secret: SECRET })
    renderSection()

    await user.click(await screen.findByRole('button', { name: 'Buat API key' }))
    const dialog = await screen.findByRole('dialog', { name: 'Buat API key' })
    await user.type(within(dialog).getByLabelText('Nama key'), 'Sistem notifikasi')
    await user.click(within(dialog).getByRole('button', { name: 'Buat API key' }))
    const secret = await screen.findByRole('dialog', { name: 'API key dibuat' })
    expect(within(secret).queryByRole('region', { name: 'Cara memakai key ini' })).not.toBeInTheDocument()
  })

  it('requires an official account for bot posts, listed without any community permission', async () => {
    const user = userEvent.setup()
    vi.mocked(integrationKeysApi.create).mockResolvedValue({ key: notifyKey, secret: SECRET })
    renderSection()

    await user.click(screen.getByRole('button', { name: 'Buat API key' }))
    const dialog = await screen.findByRole('dialog', { name: 'Buat API key' })
    await user.type(within(dialog).getByLabelText('Nama key'), 'Bot berita')
    await user.click(within(dialog).getByRole('checkbox', { name: /^Notifikasi per rekening/ }))
    await user.click(within(dialog).getByRole('checkbox', { name: /Postingan bot/ }))
    await user.click(within(dialog).getByRole('button', { name: 'Buat API key' }))
    expect(within(dialog).getByText('Pilih akun resmi untuk izin Postingan bot.')).toBeVisible()

    await user.click(within(dialog).getByRole('combobox', { name: 'Akun resmi untuk bot' }))
    await user.click(await screen.findByRole('option', { name: /OLT Research/ }))
    await user.click(within(dialog).getByRole('button', { name: 'Buat API key' }))

    await waitFor(() =>
      expect(integrationKeysApi.create).toHaveBeenCalledWith(
        expect.objectContaining({ scopes: ['bot_post'], official_account_id: 'acc-1' }),
      ),
    )
  })

  it('selects per-account notifications together with mass notifications and warns about the reach', async () => {
    const user = userEvent.setup()
    vi.mocked(integrationKeysApi.create).mockResolvedValue({ key: notifyKey, secret: SECRET })
    renderSection()

    await user.click(screen.getByRole('button', { name: 'Buat API key' }))
    const dialog = await screen.findByRole('dialog', { name: 'Buat API key' })
    await user.type(within(dialog).getByLabelText('Nama key'), 'Broadcast pasar')
    const notify = within(dialog).getByRole('checkbox', { name: /^Notifikasi per rekening/ })
    const broadcast = within(dialog).getByRole('checkbox', { name: /^Notifikasi massal/ })
    await user.click(notify)
    expect(notify).not.toBeChecked()

    await user.click(broadcast)
    expect(broadcast).toBeChecked()
    expect(notify).toBeChecked()
    expect(within(dialog).getByText(/bisa mengirim notifikasi ke SEMUA pengguna/)).toBeVisible()

    await user.click(notify)
    expect(broadcast).not.toBeChecked()
    expect(within(dialog).queryByText(/bisa mengirim notifikasi ke SEMUA pengguna/)).not.toBeInTheDocument()

    await user.click(broadcast)
    await user.click(within(dialog).getByRole('button', { name: 'Buat API key' }))
    await waitFor(() =>
      expect(integrationKeysApi.create).toHaveBeenCalledWith(
        expect.objectContaining({ scopes: ['notify', 'notify_broadcast'] }),
      ),
    )
  })

  it('lists the broadcasts of a key with target, status, and counters', async () => {
    const user = userEvent.setup()
    vi.mocked(integrationKeysApi.list).mockResolvedValue([
      { ...notifyKey, scopes: ['notify', 'notify_broadcast'] },
    ])
    vi.mocked(integrationKeysApi.broadcasts).mockResolvedValue([
      {
        ...broadcastBase,
        id: 'bc-2',
        message_id: 'promo-20261103',
        title: 'Promo biaya transaksi',
        category: 'promo',
        channels: ['push'],
        target: { type: 'olt_user_ids', count: 3 },
        status: 'failed',
        recipients: 0,
        opened: 0,
        tapped: 0,
        open_rate: null,
        tap_rate: null,
        error: 'fcm_unavailable',
      },
      broadcastBase,
    ])
    renderSection()

    const list = await screen.findByRole('table', { name: 'API key' })
    const row = within(list).getByRole('row', { name: /Sistem notifikasi produksi/ })
    expect(within(row).getByText('Notifikasi massal')).toBeInTheDocument()

    await user.click(within(row).getByRole('button', { name: 'Broadcast Sistem notifikasi produksi' }))
    const dialog = await screen.findByRole('dialog', { name: 'Broadcast Sistem notifikasi produksi' })
    const items = await within(dialog).findAllByRole('listitem')
    expect(integrationKeysApi.broadcasts).toHaveBeenCalledWith('key-1')
    expect(items).toHaveLength(2)

    const [failed, done] = items as [HTMLElement, HTMLElement]
    expect(within(failed).getByText('Promo biaya transaksi')).toBeVisible()
    expect(within(failed).getByText('Gagal')).toBeVisible()
    expect(within(failed).getByText('3 user OLT')).toBeVisible()
    expect(within(failed).getByText('Galat: fcm_unavailable')).toBeVisible()

    expect(within(done).getByText('Pasar tutup lebih awal')).toBeVisible()
    expect(within(done).getByText('market-close-20261103')).toBeVisible()
    expect(within(done).getByText('Selesai')).toBeVisible()
    expect(within(done).getByText('Penting')).toBeVisible()
    expect(within(done).getByText('Kotak masuk, Push')).toBeVisible()
    expect(within(done).getByText('Semua pengguna')).toBeVisible()
    expect(within(done).getByText('1.500')).toBeVisible()
    expect(within(done).getByText('2.100')).toBeVisible()
    expect(within(done).getByText('Dibuka').nextElementSibling).toHaveTextContent('700 (50%)')
    expect(within(done).getByText('Diketuk').nextElementSibling).toHaveTextContent('245 (17,5%)')
    expect(within(failed).getByText('Dibuka').nextElementSibling).toHaveTextContent(/^0$/)
    expect(within(done).queryByText(/Galat/)).not.toBeInTheDocument()
  })

  it('shows an empty broadcast list', async () => {
    const user = userEvent.setup()
    renderSection()

    await user.click(await screen.findByRole('button', { name: 'Broadcast Sistem notifikasi produksi' }))
    const dialog = await screen.findByRole('dialog', { name: 'Broadcast Sistem notifikasi produksi' })
    expect(await within(dialog).findByText('Belum ada broadcast dari key ini.')).toBeVisible()
  })

  it('explains when the official accounts cannot be loaded', async () => {
    const user = userEvent.setup()
    vi.mocked(integrationKeysApi.officialAccounts).mockRejectedValue(
      new ApiError('unavailable', undefined, 503),
    )
    renderSection()

    await user.click(screen.getByRole('button', { name: 'Buat API key' }))
    const dialog = await screen.findByRole('dialog', { name: 'Buat API key' })
    await user.click(within(dialog).getByRole('checkbox', { name: /Postingan bot/ }))
    expect(await within(dialog).findByText(/Daftar akun resmi gagal dimuat/)).toBeVisible()
  })

  it('charts the daily series of a single key', async () => {
    const user = userEvent.setup()
    vi.mocked(integrationKeysApi.statsDaily).mockResolvedValue([
      {
        key_id: 'key-1',
        name: 'Sistem notifikasi produksi',
        prefix: 'AbCdEfGh',
        days: [
          {
            day: '2026-11-03',
            received: 120,
            queued: 100,
            devices: 180,
            no_recipient: 15,
            duplicate: 4,
            invalid: 1,
            posts: 0,
            posts_rejected: 0,
          },
        ],
      },
    ])
    renderSection()

    const chooser = await screen.findByRole('combobox', { name: 'Grafik untuk' })
    expect(chooser).toHaveTextContent('Semua key')
    expect(integrationKeysApi.statsDaily).not.toHaveBeenCalled()
    await user.click(chooser)
    await user.click(await screen.findByRole('option', { name: /Sistem notifikasi produksi/ }))
    await waitFor(() => expect(integrationKeysApi.statsDaily).toHaveBeenCalledWith(7, 'key-1'))
    expect(
      screen.getByRole('figure', {
        name: 'Pesan dan postingan bot per hari untuk Sistem notifikasi produksi',
      }),
    ).toBeInTheDocument()
  })

  it('revokes a key only with a reason and maps server errors', async () => {
    const user = userEvent.setup()
    vi.mocked(integrationKeysApi.revoke)
      .mockRejectedValueOnce(new ApiError('key_revoked', 'API key yang sudah dicabut tidak bisa diubah', 409))
      .mockResolvedValueOnce({ ...notifyKey, status: 'revoked' })
    renderSection()

    await user.click(await screen.findByRole('button', { name: 'Cabut Sistem notifikasi produksi' }))
    const dialog = screen.getByRole('dialog', { name: 'Cabut API key Sistem notifikasi produksi?' })
    await user.type(within(dialog).getByLabelText('Alasan pencabutan'), 'abc')
    await user.click(within(dialog).getByRole('button', { name: 'Cabut' }))
    expect(integrationKeysApi.revoke).not.toHaveBeenCalled()

    await user.type(within(dialog).getByLabelText('Alasan pencabutan'), ' rotasi key')
    await user.click(within(dialog).getByRole('button', { name: 'Cabut' }))
    expect(await screen.findByText('API key yang sudah dicabut tidak bisa diubah.')).toBeVisible()

    await user.click(within(dialog).getByRole('button', { name: 'Cabut' }))
    await waitFor(() => expect(integrationKeysApi.revoke).toHaveBeenLastCalledWith('key-1', 'abc rotasi key'))
  })
})
