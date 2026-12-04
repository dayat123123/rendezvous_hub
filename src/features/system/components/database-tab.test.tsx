import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { monitorFixture } from '@/test/fixtures'
import { renderWithProviders } from '@/test/render'
import { Toaster } from '@/test/toast'

import { systemApi } from '../api'
import { historyMegabytes, signedBytes, tableFlags } from '../logic'
import type { DatabaseCapacity, QueryStats } from '../types'
import { DatabaseTab } from './database-tab'

vi.mock('../api', () => ({
  systemApi: {
    capacity: vi.fn(),
    queries: vi.fn(),
    resetQueries: vi.fn(),
  },
}))

vi.mock('@/components/series-chart', () => ({
  SeriesChart: ({ label }: { label: string }) => <figure aria-label={label} />,
}))

const GB = 1024 ** 3

const capacity: DatabaseCapacity = {
  captured_at: '2026-12-03T05:13:00.000Z',
  database: { size_bytes: 12 * GB, growth_7d_bytes: 2 * GB, growth_30d_bytes: null },
  history: [
    { day: '2026-12-02', bytes: 10 * GB },
    { day: '2026-12-03', bytes: 12 * GB },
  ],
  tables: [
    {
      schema: 'public',
      name: 'messages',
      total_bytes: 8 * GB,
      table_bytes: 6 * GB,
      index_bytes: 2 * GB,
      rows: 60_000_000,
      growth_7d_bytes: 6 * GB,
      growth_30d_bytes: null,
      rows_growth_7d: 1_000_000,
      dead_rows: 1200,
      last_autovacuum: '2026-12-03T01:00:00.000Z',
    },
    {
      schema: 'public',
      name: 'posts',
      total_bytes: GB,
      table_bytes: GB,
      index_bytes: 0,
      rows: 50_000,
      growth_7d_bytes: null,
      growth_30d_bytes: null,
      rows_growth_7d: null,
      dead_rows: null,
      last_autovacuum: null,
    },
  ],
  thresholds: { rows_warn: 50_000_000, table_growth_7d_bytes: 5 * GB },
}

const stats: QueryStats = {
  available: true,
  stats_since: '2026-12-01T00:00:00.000Z',
  total_exec_ms: 100_000,
  queries: [
    {
      query_id: '42',
      query: 'select * from public.get_feed($1)',
      role: 'authenticated',
      calls: 1500,
      total_ms: 60_000,
      mean_ms: 40,
      max_ms: 900,
      rows: 3000,
      share: 0.6,
      cache_hit_ratio: 0.99,
    },
  ],
}

describe('database tab logic', () => {
  it('formats growth with a sign', () => {
    expect(signedBytes(null)).toBe('–')
    expect(signedBytes(2 * GB)).toMatch(/^\+2/)
    expect(signedBytes(-2 * GB)).toMatch(/^−2/)
  })

  it('converts history to whole megabytes', () => {
    expect(historyMegabytes([{ day: '2026-12-03', bytes: 1.6 * 1048576 }])).toEqual([
      { day: '2026-12-03', megabytes: 2 },
    ])
  })

  it('flags large and fast-growing tables', () => {
    expect(tableFlags({ rows: 60_000_000, growth_7d_bytes: null }, capacity.thresholds)).toEqual({
      large: true,
      fast: false,
    })
    expect(tableFlags({ rows: 1, growth_7d_bytes: 6 * GB }, capacity.thresholds)).toEqual({
      large: false,
      fast: true,
    })
  })
})

describe('DatabaseTab', () => {
  beforeEach(() => {
    vi.mocked(systemApi.capacity).mockResolvedValue(capacity)
    vi.mocked(systemApi.queries).mockResolvedValue(stats)
    vi.mocked(systemApi.resetQueries).mockResolvedValue({ ...stats, queries: [] })
  })

  it('shows the database size, largest tables, and their warnings', async () => {
    renderWithProviders(<DatabaseTab />, monitorFixture)
    expect(await screen.findByText('Tabel terbesar')).toBeVisible()
    const row = screen.getByText('messages').closest('tr')
    expect(row).not.toBeNull()
    expect(within(row as HTMLElement).getByText('Sangat besar')).toBeVisible()
    expect(within(row as HTMLElement).getByText('Tumbuh cepat')).toBeVisible()
    const posts = screen.getByText('posts').closest('tr') as HTMLElement
    expect(within(posts).queryByText('Sangat besar')).toBeNull()
    expect(screen.getByRole('figure', { name: 'Ukuran database per hari' })).toBeInTheDocument()
  })

  it('lists the heaviest queries and switches the sort', async () => {
    const user = userEvent.setup()
    renderWithProviders(<DatabaseTab />, monitorFixture)
    expect(await screen.findByText('select * from public.get_feed($1)')).toBeVisible()
    expect(systemApi.queries).toHaveBeenCalledWith('total')
    await user.click(screen.getByRole('radio', { name: 'Rata-rata' }))
    await waitFor(() => expect(systemApi.queries).toHaveBeenCalledWith('mean'))
  })

  it('asks before resetting query statistics', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <>
        <DatabaseTab />
        <Toaster />
      </>,
      monitorFixture,
    )
    await screen.findByText('select * from public.get_feed($1)')
    await user.click(screen.getByRole('button', { name: 'Atur ulang statistik' }))
    const dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Atur ulang statistik' }))
    await waitFor(() => expect(systemApi.resetQueries).toHaveBeenCalledTimes(1))
    expect(await screen.findByText('Statistik query diatur ulang.')).toBeVisible()
  })

  it('explains when query statistics are not enabled', async () => {
    vi.mocked(systemApi.queries).mockResolvedValue({ ...stats, available: false, queries: [] })
    renderWithProviders(<DatabaseTab />, monitorFixture)
    expect(await screen.findByText('Statistik query tidak aktif di database ini.')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Atur ulang statistik' })).toBeDisabled()
  })
})
