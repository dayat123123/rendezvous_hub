import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createRefetchThrottle } from './throttle'

describe('createRefetchThrottle', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('runs the first request right away and folds a burst into one trailing run', () => {
    const run = vi.fn()
    const throttle = createRefetchThrottle(run, 2_500)

    throttle.request()
    vi.advanceTimersByTime(0)
    expect(run).toHaveBeenCalledTimes(1)

    for (let index = 0; index < 20; index += 1) {
      vi.advanceTimersByTime(100)
      throttle.request()
    }
    expect(run).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(500)
    expect(run).toHaveBeenCalledTimes(2)
    vi.advanceTimersByTime(10_000)
    expect(run).toHaveBeenCalledTimes(2)
  })

  it('keeps the earliest pending run when a later one is requested', () => {
    const run = vi.fn()
    const throttle = createRefetchThrottle(run, 2_500)

    throttle.request(15_000)
    throttle.request(0)
    vi.advanceTimersByTime(0)
    expect(run).toHaveBeenCalledTimes(1)

    throttle.request(0)
    throttle.request(15_000)
    vi.advanceTimersByTime(2_500)
    expect(run).toHaveBeenCalledTimes(2)
    vi.advanceTimersByTime(20_000)
    expect(run).toHaveBeenCalledTimes(2)
  })

  it('lets hold push a pending run back', () => {
    const run = vi.fn()
    const throttle = createRefetchThrottle(run, 2_500)

    throttle.request(250)
    throttle.hold(1_700)
    vi.advanceTimersByTime(1_000)
    expect(run).not.toHaveBeenCalled()
    vi.advanceTimersByTime(700)
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('drops the pending run on stop', () => {
    const run = vi.fn()
    const throttle = createRefetchThrottle(run, 2_500)

    throttle.request(1_000)
    throttle.stop()
    vi.advanceTimersByTime(5_000)
    expect(run).not.toHaveBeenCalled()
  })
})
