import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { DRAFT_SAVE_MS, useDraft } from './hooks'

const stored = (ticketId: string) => window.localStorage.getItem(`cs-console.draft.a1.${ticketId}.reply`)

describe('useDraft', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    window.localStorage.clear()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('saves the draft once typing pauses instead of on every keystroke', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem')
    const { result } = renderHook(() => useDraft('a1', 't1', 'reply'))

    for (const text of ['H', 'Ha', 'Hal', 'Halo']) act(() => result.current[1](text))
    expect(stored('t1')).toBeNull()

    act(() => void vi.advanceTimersByTime(DRAFT_SAVE_MS))
    expect(stored('t1')).toBe('Halo')
    expect(setItem.mock.calls.filter(([key]) => key === 'cs-console.draft.a1.t1.reply')).toHaveLength(1)
    setItem.mockRestore()
  })

  it('writes an unsaved draft when the composer closes', () => {
    const { result, unmount } = renderHook(() => useDraft('a1', 't1', 'reply'))

    act(() => result.current[1]('Belum tersimpan'))
    unmount()

    expect(stored('t1')).toBe('Belum tersimpan')
  })

  it('keeps the draft of the previous ticket when switching tickets quickly', () => {
    window.localStorage.setItem('cs-console.draft.a1.t2.reply', 'Draf tiket dua')
    const { result, rerender } = renderHook(({ ticketId }) => useDraft('a1', ticketId, 'reply'), {
      initialProps: { ticketId: 't1' },
    })

    act(() => result.current[1]('Draf tiket satu'))
    rerender({ ticketId: 't2' })

    expect(stored('t1')).toBe('Draf tiket satu')
    expect(result.current[0]).toBe('Draf tiket dua')
  })

  it('clears the saved draft right away', () => {
    window.localStorage.setItem('cs-console.draft.a1.t1.reply', 'Lama')
    const { result, unmount } = renderHook(() => useDraft('a1', 't1', 'reply'))

    act(() => result.current[2]())
    expect(stored('t1')).toBeNull()
    unmount()
    expect(stored('t1')).toBeNull()
  })
})
