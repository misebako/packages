import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  autoRefreshDelay,
  orderAutoRefreshSchedule,
  startAutoRefresh,
  type AutoRefreshEnvironment,
} from '../src/primitives/auto-refresh-core.js'

function fakePage() {
  let hidden = false
  const resume = new Set<() => void>()
  const hide = new Set<() => void>()
  const env: AutoRefreshEnvironment = {
    hidden: () => hidden,
    onResume(listener) { resume.add(listener); return () => resume.delete(listener) },
    onHide(listener) { hide.add(listener); return () => hide.delete(listener) },
    setTimeout: (callback, ms) => setTimeout(callback, ms),
    clearTimeout: handle => clearTimeout(handle as ReturnType<typeof setTimeout>),
  }
  return {
    env,
    hide() { hidden = true; for (const listener of hide) listener() },
    show() { hidden = false; for (const listener of resume) listener() },
    listeners: () => resume.size + hide.size,
  }
}

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

describe('autoRefreshDelay', () => {
  it('walks the steps and repeats the last one', () => {
    expect(autoRefreshDelay(orderAutoRefreshSchedule, 0)).toBe(3_000)
    expect(autoRefreshDelay(orderAutoRefreshSchedule, 3)).toBe(3_000)
    expect(autoRefreshDelay(orderAutoRefreshSchedule, 4)).toBe(5_000)
    expect(autoRefreshDelay(orderAutoRefreshSchedule, 10)).toBe(8_000)
    expect(autoRefreshDelay(orderAutoRefreshSchedule, 18)).toBe(12_000)
    expect(autoRefreshDelay(orderAutoRefreshSchedule, 33)).toBe(30_000)
    expect(autoRefreshDelay(orderAutoRefreshSchedule, 53)).toBe(60_000)
    expect(autoRefreshDelay(orderAutoRefreshSchedule, 5_000)).toBe(60_000)
    expect(autoRefreshDelay(20_000, 99)).toBe(20_000)
  })
})

describe('startAutoRefresh', () => {
  it('slows down while nothing changes and speeds up again after a change', async () => {
    const page = fakePage()
    const results = [false, false, false, false, true, false]
    const poll = vi.fn(async () => results.shift() ?? false)
    const controller = startAutoRefresh({ poll, schedule: [{ ms: 1_000, times: 4 }, { ms: 5_000 }] }, page.env)

    expect(poll).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(4_000)
    expect(poll).toHaveBeenCalledTimes(4)
    await vi.advanceTimersByTimeAsync(4_999)
    expect(poll).toHaveBeenCalledTimes(4)
    await vi.advanceTimersByTimeAsync(1)
    expect(poll).toHaveBeenCalledTimes(5) // the fifth check reports a change
    await vi.advanceTimersByTimeAsync(1_000)
    expect(poll).toHaveBeenCalledTimes(6)
    controller.stop()
  })

  it('stops while hidden and checks at once when shown again', async () => {
    const page = fakePage()
    const poll = vi.fn(async () => false)
    const controller = startAutoRefresh({ poll, schedule: 1_000 }, page.env)

    page.hide()
    await vi.advanceTimersByTimeAsync(10_000)
    expect(poll).not.toHaveBeenCalled()
    page.show()
    await vi.advanceTimersByTimeAsync(0)
    expect(poll).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1_000)
    expect(poll).toHaveBeenCalledTimes(2)
    controller.stop()
  })

  it('never runs two checks at once', async () => {
    const page = fakePage()
    let finish: (() => void) | undefined
    const poll = vi.fn(() => new Promise<boolean>(resolve => { finish = () => resolve(false) }))
    const controller = startAutoRefresh({ poll, schedule: 1_000 }, page.env)

    await vi.advanceTimersByTimeAsync(1_000)
    expect(poll).toHaveBeenCalledTimes(1)
    page.show()
    void controller.now()
    await vi.advanceTimersByTimeAsync(5_000)
    expect(poll).toHaveBeenCalledTimes(1)
    finish?.()
    await vi.advanceTimersByTimeAsync(1_000)
    expect(poll).toHaveBeenCalledTimes(2)
    controller.stop()
  })

  it('coalesces resume events during an in-flight check and ignores stale completions after stop', async () => {
    const page = fakePage()
    let finish!: () => void
    const poll = vi.fn(() => new Promise<void>(resolve => { finish = resolve }))
    const controller = startAutoRefresh({ poll, schedule: 60_000 }, page.env)
    const active = controller.now()
    page.hide()
    page.show()
    page.show()
    expect(poll).toHaveBeenCalledTimes(1)
    finish()
    await active
    expect(poll).toHaveBeenCalledTimes(2)
    page.show()
    controller.stop()
    finish()
    await vi.advanceTimersByTimeAsync(120_000)
    expect(poll).toHaveBeenCalledTimes(2)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('clears timers offline and waits for a visible, online page before resuming', async () => {
    const browser = Object.assign(new EventTarget(), { setTimeout, clearTimeout })
    const page = Object.assign(new EventTarget(), { visibilityState: 'visible' })
    const network = { onLine: true }
    vi.stubGlobal('window', browser)
    vi.stubGlobal('document', page)
    vi.stubGlobal('navigator', network)
    const poll = vi.fn(async () => false)
    const controller = startAutoRefresh({ poll, schedule: 1000 })
    network.onLine = false
    browser.dispatchEvent(new Event('offline'))
    await controller.now()
    await vi.advanceTimersByTimeAsync(5000)
    expect(poll).not.toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(0)
    page.visibilityState = 'hidden'
    network.onLine = true
    browser.dispatchEvent(new Event('online'))
    expect(poll).not.toHaveBeenCalled()
    page.visibilityState = 'visible'
    page.dispatchEvent(new Event('visibilitychange'))
    expect(poll).toHaveBeenCalledTimes(1)
    controller.stop()
  })

  it('counts a failed check as no change and keeps going', async () => {
    const page = fakePage()
    const poll = vi.fn(async () => { throw new Error('offline') })
    const controller = startAutoRefresh({ poll, schedule: [{ ms: 1_000, times: 1 }, { ms: 3_000 }] }, page.env)

    await vi.advanceTimersByTimeAsync(1_000)
    expect(poll).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(2_999)
    expect(poll).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(poll).toHaveBeenCalledTimes(2)
    controller.stop()
  })

  it('holds checks while paused and resumes when the pause ends', async () => {
    const page = fakePage()
    let paused = true
    const poll = vi.fn(async () => false)
    const controller = startAutoRefresh({ poll, schedule: 1_000, paused: () => paused }, page.env)

    await vi.advanceTimersByTimeAsync(5_000)
    expect(poll).not.toHaveBeenCalled()
    paused = false
    await vi.advanceTimersByTimeAsync(1_000)
    expect(poll).toHaveBeenCalledTimes(1)
    controller.stop()
  })

  it('reports checking and cleans up on stop', async () => {
    const page = fakePage()
    const states: boolean[] = []
    let signal: AbortSignal | undefined
    const poll = vi.fn(async (abort: AbortSignal) => { signal = abort; return false })
    const controller = startAutoRefresh({ poll, schedule: 1_000, onChecking: state => states.push(state) }, page.env)

    await vi.advanceTimersByTimeAsync(1_000)
    expect(states).toEqual([true, false])
    controller.stop()
    expect(signal?.aborted).toBe(true)
    expect(page.listeners()).toBe(0)
    await vi.advanceTimersByTimeAsync(10_000)
    expect(poll).toHaveBeenCalledTimes(1)
  })
})
