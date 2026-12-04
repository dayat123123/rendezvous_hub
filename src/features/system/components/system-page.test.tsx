import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { monitorFixture } from '@/test/fixtures'
import { renderWithProviders } from '@/test/render'

import { healthTabs, systemTabs } from '../types'
import { SystemTabs } from './system-page'

vi.mock('./map-tab', () => ({ MapTab: () => <p>map-tab</p> }))
vi.mock('./status-tab', () => ({ StatusTab: () => <p>status-tab</p> }))
vi.mock('./database-tab', () => ({ DatabaseTab: () => <p>database-tab</p> }))
vi.mock('./healer-tab', () => ({ HealerTab: () => <p>healer-tab</p> }))
vi.mock('./backup-tab', () => ({ BackupTab: () => <p>backup-tab</p> }))
vi.mock('./alerts-tab', () => ({ AlertsTab: () => <p>alerts-tab</p> }))

describe('SystemTabs', () => {
  it('renders the selected tab', () => {
    renderWithProviders(<SystemTabs tabs={systemTabs} tab="backup" onSelect={vi.fn()} />, monitorFixture)
    expect(screen.getByText('backup-tab')).toBeVisible()
    expect(screen.getByRole('tab', { name: 'Backup' })).toHaveAttribute('aria-selected', 'true')
  })

  it('no longer offers a Relay Trade tab', () => {
    renderWithProviders(<SystemTabs tabs={systemTabs} tab="map" onSelect={vi.fn()} />, monitorFixture)
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'Peta layanan',
      'Status',
      'Database',
      'Restart otomatis',
      'Backup',
      'Alert',
    ])
  })

  it('moves between tabs with the arrow keys', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    renderWithProviders(<SystemTabs tabs={healthTabs} tab="map" onSelect={onSelect} />, monitorFixture)
    screen.getByRole('tab', { name: 'Peta layanan' }).focus()
    await user.keyboard('{ArrowLeft}')
    expect(onSelect).toHaveBeenCalledWith('healer')
  })
})
