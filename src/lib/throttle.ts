export type RefetchThrottle = {
  request: (delayMs?: number) => void
  hold: (delayMs: number) => void
  stop: () => void
}

export function createRefetchThrottle(run: () => void, windowMs: number): RefetchThrottle {
  let last = Number.NEGATIVE_INFINITY
  let due = Number.POSITIVE_INFINITY
  let timer: number | undefined

  const fire = () => {
    timer = undefined
    due = Number.POSITIVE_INFINITY
    last = Date.now()
    run()
  }

  const schedule = (time: number) => {
    window.clearTimeout(timer)
    due = time
    timer = window.setTimeout(fire, Math.max(0, time - Date.now()))
  }

  const target = (delayMs: number) => Math.max(Date.now() + delayMs, last + windowMs)

  return {
    request: (delayMs = 0) => {
      const time = target(delayMs)
      if (time < due) schedule(time)
    },
    hold: (delayMs) => schedule(target(delayMs)),
    stop: () => {
      window.clearTimeout(timer)
      timer = undefined
      due = Number.POSITIVE_INFINITY
    },
  }
}
