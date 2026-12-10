/** `ms` repeated `times` checks in a row; the last step repeats for as long as polling runs. */
export interface AutoRefreshStep {
  ms: number
  times?: number
}

/** A fixed interval, or steps that slow down while nothing changes. */
export type AutoRefreshSchedule = number | readonly AutoRefreshStep[]

/**
 * Quick while an order is likely to move, then slower: about five minutes of 3–12 s checks,
 * ten minutes at 30 s, then once a minute.
 */
export const orderAutoRefreshSchedule: readonly AutoRefreshStep[] = [
  { ms: 3_000, times: 4 },
  { ms: 5_000, times: 6 },
  { ms: 8_000, times: 8 },
  { ms: 12_000, times: 15 },
  { ms: 30_000, times: 20 },
  { ms: 60_000 },
]

/** How long to wait before check number `attempt` (0-based). */
export function autoRefreshDelay(schedule: AutoRefreshSchedule, attempt: number): number {
  if (typeof schedule === 'number') return schedule
  let left = attempt
  for (const step of schedule) {
    if (step.times === undefined || left < step.times) return step.ms
    left -= step.times
  }
  return schedule[schedule.length - 1]?.ms ?? 60_000
}

/** What the controller needs from the page; tests pass a fake. */
export interface AutoRefreshEnvironment {
  hidden(): boolean
  /** Calls `listener` when the page is shown again or the network comes back. Returns a remover. */
  onResume(listener: () => void): () => void
  /** Calls `listener` when the page is hidden. Returns a remover. */
  onHide(listener: () => void): () => void
  setTimeout(callback: () => void, ms: number): unknown
  clearTimeout(handle: unknown): void
}

export interface AutoRefreshOptions {
  /** Checks for news. Resolve `true` when something changed, so checks speed up again. */
  poll(signal: AbortSignal): Promise<boolean | void>
  schedule: AutoRefreshSchedule
  /** While true, due checks wait for the next tick instead of running. */
  paused?(): boolean
  onChecking?(checking: boolean): void
}

export interface AutoRefreshController {
  /** Checks now, unless a check is already running, and restarts the schedule. */
  now(): Promise<void>
  stop(): void
}

export function browserAutoRefreshEnvironment(): AutoRefreshEnvironment {
  return {
    hidden: () => document.visibilityState === 'hidden',
    onResume(listener) {
      const visible = () => { if (document.visibilityState !== 'hidden') listener() }
      document.addEventListener('visibilitychange', visible)
      window.addEventListener('online', listener)
      return () => {
        document.removeEventListener('visibilitychange', visible)
        window.removeEventListener('online', listener)
      }
    },
    onHide(listener) {
      const hidden = () => { if (document.visibilityState === 'hidden') listener() }
      document.addEventListener('visibilitychange', hidden)
      return () => document.removeEventListener('visibilitychange', hidden)
    },
    setTimeout: (callback, ms) => window.setTimeout(callback, ms),
    clearTimeout: handle => window.clearTimeout(handle as number),
  }
}

/**
 * Polls on `schedule` while the page is visible. A hidden page stops checking; showing it again checks
 * at once and starts the schedule over. Checks never overlap, and an error counts as "no change", so a
 * failing server is asked less and less often.
 */
export function startAutoRefresh(options: AutoRefreshOptions, env: AutoRefreshEnvironment = browserAutoRefreshEnvironment()): AutoRefreshController {
  const controller = new AbortController()
  let attempt = 0
  let timer: unknown = null
  let running = false
  let stopped = false

  function clear() {
    if (timer !== null) env.clearTimeout(timer)
    timer = null
  }

  function schedule() {
    clear()
    if (stopped || env.hidden()) return
    timer = env.setTimeout(() => { timer = null; void tick() }, autoRefreshDelay(options.schedule, attempt))
  }

  async function tick() {
    if (stopped || env.hidden()) return
    if (options.paused?.()) { schedule(); return }
    await check()
  }

  async function check() {
    if (running || stopped) return
    clear()
    running = true
    options.onChecking?.(true)
    let changed = false
    try {
      changed = (await options.poll(controller.signal)) === true
    } catch {
      changed = false
    } finally {
      running = false
      if (!stopped) options.onChecking?.(false)
    }
    attempt = changed ? 0 : attempt + 1
    schedule()
  }

  const removeResume = env.onResume(() => {
    if (stopped || env.hidden()) return
    attempt = 0
    if (options.paused?.()) schedule()
    else void check()
  })
  const removeHide = env.onHide(clear)
  schedule()

  return {
    async now() {
      attempt = 0
      await check()
    },
    stop() {
      if (stopped) return
      stopped = true
      clear()
      removeResume()
      removeHide()
      controller.abort()
    },
  }
}
