import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import type * as SupabaseModule from '@/lib/supabase'
import { renderWithProviders } from '@/test/render'

import catalog from '../api-catalog.json'
import { ApiDocs } from './api-docs'

vi.mock('@/lib/supabase', async (importOriginal) => ({
  ...(await importOriginal<typeof SupabaseModule>()),
  appEnv: () => ({
    supabaseUrl: 'http://localhost:8000',
    publicApiUrl: 'https://api.olt.test',
    anonKey: 'anon-test',
  }),
}))

const sources = import.meta.glob<string>(['/src/**/*.{ts,tsx}', '!/src/**/*.test.{ts,tsx}'], {
  query: '?raw',
  import: 'default',
  eager: true,
})

const trigger = (summary: string) => screen.getByRole('button', { name: (name) => name.includes(summary) })

describe('ApiDocs', () => {
  it('lists every operation of the catalog grouped by tag', () => {
    renderWithProviders(<ApiDocs />)

    expect(
      screen.getByText(
        /Semua endpoint server-ke-server berada di bawah https:\/\/api\.olt\.test\/integration\/v1/,
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByText(new RegExp(`Versi katalog ${catalog.version.replace(/\./g, '\\.')}`)),
    ).toBeInTheDocument()
    for (const operation of catalog.operations) {
      const group = screen.getByRole('region', { name: operation.tag })
      expect(
        within(group).getByRole('button', { name: (name) => name.includes(operation.summary) }),
      ).toBeInTheDocument()
    }
    const [first] = catalog.operations
    expect(trigger(first?.summary ?? '')).toHaveAttribute('aria-expanded', 'true')
  })

  it('shows the market endpoint with its scope, errors, and copyable body and curl', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ApiDocs />)

    const market = trigger('Kirim harga harian (OHLC) saham')
    expect(market).toHaveAttribute('aria-expanded', 'false')
    await user.click(market)

    const group = screen.getByRole('region', { name: 'Harga harian' })
    expect(
      within(group).getByText('POST https://api.olt.test/integration/v1/market/daily-prices'),
    ).toBeInTheDocument()
    expect(within(group).getByText('Kirim harga harian')).toBeInTheDocument()
    expect(within(group).getByText('docs/integration/harga-pasar.md')).toBeInTheDocument()
    expect(within(group).getByRole('cell', { name: 'body_too_large' })).toBeInTheDocument()
    expect(within(group).getByRole('button', { name: 'Salin: Alamat endpoint' })).toBeInTheDocument()
    expect(within(group).getByRole('button', { name: 'Salin: Body request' })).toBeInTheDocument()

    await user.click(within(group).getByRole('button', { name: 'Salin: Contoh curl' }))
    const copied = await navigator.clipboard.readText()
    expect(copied).toContain('curl -sS -X POST "https://api.olt.test/integration/v1/market/daily-prices"')
    expect(copied).toContain('-H "Authorization: Bearer $INTEGRATION_KEY"')
    expect(copied).toContain(`-d '{"prices":[`)
  })

  it('shows the order activity endpoints and a 304 answer as not modified instead of an error', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ApiDocs />)

    const group = screen.getByRole('region', { name: 'Aktivitas order' })
    await user.click(
      within(group).getByRole('button', { name: (name) => name.includes('Daftar rekening trader') }),
    )
    expect(
      within(group).getByText('GET https://api.olt.test/integration/v1/orders/accounts'),
    ).toBeInTheDocument()
    expect(within(group).getAllByText('Aktivitas order', { selector: 'dd' })).not.toHaveLength(0)
    expect(within(group).getAllByText('(order_events)', { selector: 'code' })).not.toHaveLength(0)
    expect(within(group).getByText('Jawaban lain')).toBeInTheDocument()
    expect(within(group).getByText(/^Tidak berubah\./)).toBeInTheDocument()
    expect(within(group).queryByRole('cell', { name: '304' })).not.toBeInTheDocument()
    expect(within(group).getAllByRole('cell', { name: 'scope_forbidden, ip_not_allowed' })).not.toHaveLength(
      0,
    )
  })

  it('describes binary bodies and renders backtick code in descriptions', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ApiDocs />)

    await user.click(trigger('Kirim satu file laporan'))
    const group = screen.getByRole('region', { name: 'Riset' })
    expect(within(group).getByText(/^Body: file biner \(application\/zip\)/)).toBeInTheDocument()
    expect(within(group).getByText('.xbrl', { selector: 'code' })).toBeInTheDocument()
    expect(within(group).getByText(/--data-binary @instance\.zip/)).toBeInTheDocument()
  })

  it('filters the operations by tag', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ApiDocs />)

    await user.click(screen.getByRole('combobox', { name: 'Tampilkan' }))
    await user.click(await screen.findByRole('option', { name: /^Riset/ }))

    const research = catalog.operations.filter((operation) => operation.tag === 'Riset')
    const group = screen.getByRole('region', { name: 'Riset' })
    expect(within(group).getAllByRole('button', { expanded: true })).toHaveLength(1)
    expect(within(group).getAllByRole('button', { expanded: false })).toHaveLength(research.length - 1)
    expect(trigger(research[0]?.summary ?? '')).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getAllByRole('button', { expanded: false })).toHaveLength(research.length - 1)
    for (const other of catalog.operations.filter((operation) => operation.tag !== 'Riset')) {
      expect(screen.queryByRole('region', { name: other.tag })).not.toBeInTheDocument()
    }
  })

  it('is loaded lazily and keeps the catalog out of other modules', () => {
    const section = sources['/src/features/integration-keys/components/keys-section.tsx'] ?? ''
    expect(section).toMatch(/lazy\(\(\) => import\('\.\/api-docs'\)/)
    expect(section).not.toMatch(/from '\.\/api-docs'/)
    const importers = Object.entries(sources)
      .filter(([, source]) => source.includes('api-catalog.json'))
      .map(([path]) => path)
    expect(importers).toEqual(['/src/features/integration-keys/components/api-docs.tsx'])
  })
})
