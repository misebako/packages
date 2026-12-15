'use client'

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Group, Loader, Switch } from '@mantine/core'
import { useOptionalMisebakoMessages } from './messages.js'
import { orderAutoRefreshSchedule, startAutoRefresh, type AutoRefreshSchedule } from './auto-refresh-core.js'

export {
  autoRefreshDelay,
  orderAutoRefreshSchedule,
  startAutoRefresh,
  type AutoRefreshController,
  type AutoRefreshEnvironment,
  type AutoRefreshOptions,
  type AutoRefreshSchedule,
  type AutoRefreshStep,
} from './auto-refresh-core.js'

const listeners = new Map<string, Set<() => void>>()
/** Choices made while the browser refuses storage, kept for this page's lifetime only. */
const unsaved = new Map<string, boolean>()

/** Whether auto refresh is on for `storageKey` in this browser. On unless the user switched it off. */
export function readAutoRefreshPreference(storageKey: string): boolean {
  if (typeof window === 'undefined') return true
  if (unsaved.has(storageKey)) return unsaved.get(storageKey)!
  try {
    return window.localStorage.getItem(storageKey) !== 'off'
  } catch {
    return true
  }
}

export function saveAutoRefreshPreference(storageKey: string, enabled: boolean): void {
  if (typeof window === 'undefined') return
  try {
    if (enabled) window.localStorage.removeItem(storageKey)
    else window.localStorage.setItem(storageKey, 'off')
    unsaved.delete(storageKey)
  } catch {
    unsaved.set(storageKey, enabled)
  }
  notify(storageKey)
}

function notify(key: string) {
  for (const listener of listeners.get(key) ?? []) listener()
}

function storageChanged(event: StorageEvent) {
  if (event.storageArea !== window.localStorage) return
  if (event.key === null) {
    for (const key of listeners.keys()) notify(key)
  } else notify(event.key)
}

function subscribe(key: string, listener: () => void) {
  if (!listeners.size) window.addEventListener('storage', storageChanged)
  const group = listeners.get(key) ?? new Set<() => void>()
  listeners.set(key, group)
  group.add(listener)
  return () => {
    group.delete(listener)
    if (!group.size) listeners.delete(key)
    if (!listeners.size) window.removeEventListener('storage', storageChanged)
  }
}

/**
 * The saved on/off choice, shared by every tab in this browser. The server renders it as on, and the browser
 * reads the saved choice right after hydration, so the page never disagrees with its server HTML.
 */
export function useAutoRefreshPreference(storageKey: string): [boolean, (enabled: boolean) => void] {
  const onChange = useCallback((listener: () => void) => subscribe(storageKey, listener), [storageKey])
  const enabled = useSyncExternalStore(onChange, () => readAutoRefreshPreference(storageKey), () => true)
  const setEnabled = useCallback((next: boolean) => saveAutoRefreshPreference(storageKey, next), [storageKey])
  return [enabled, setEnabled]
}

/** True while a modal, drawer or popover dialog is open, so a refresh never closes or disturbs it. */
function dialogOpen() {
  if (typeof document === 'undefined') return false
  for (const el of document.querySelectorAll('[role="dialog"]')) {
    if (el.getAttribute('aria-hidden') !== 'true' && getComputedStyle(el).display !== 'none') return true
  }
  return false
}

/** True while the user is typing in a field, so a refresh does not reset what they are entering. */
export function editingField(): boolean {
  if (typeof document === 'undefined') return false
  const active = document.activeElement
  return active instanceof HTMLElement && (active.isContentEditable || active.matches('input:not([type="checkbox"], [type="radio"], [type="button"], [type="submit"]), textarea, select'))
}

export interface UseAutoRefreshOptions {
  /** LocalStorage key for the on/off choice, one per area, such as `misebako.autoRefresh.orders`. */
  storageKey: string
  /** False once nothing shown can still change, such as every order delivered; checks stop. */
  active: boolean
  /** Checks for news and applies it. Resolve `true` when something changed, so checks speed up again. */
  poll: (signal: AbortSignal) => Promise<boolean | void>
  /** Defaults to `orderAutoRefreshSchedule`. Pass a number for a fixed interval in milliseconds. */
  schedule?: AutoRefreshSchedule
  /**
   * Holds checks back, such as while a form is being filled in; a function is asked before each check. An open
   * modal dialog always holds them.
   */
  paused?: boolean | (() => boolean)
  /**
   * Keeps checking while a modal dialog is open, such as when the dialog shows something that can go stale, like a
   * link the buyer must follow. A function is asked before each check. `paused` still holds checks.
   */
  inDialog?: boolean | (() => boolean)
}

export interface AutoRefreshState {
  enabled: boolean
  setEnabled: (enabled: boolean) => void
  /** A check is running; the toggle shows a spinner. */
  checking: boolean
}

/**
 * Polls while the page is visible, auto refresh is on in this browser, and `active` holds. Hidden tabs stop
 * checking and check at once when shown again.
 */
export function useAutoRefresh({ storageKey, active, poll, schedule = orderAutoRefreshSchedule, paused = false, inDialog = false }: UseAutoRefreshOptions): AutoRefreshState {
  const [enabled, setEnabled] = useAutoRefreshPreference(storageKey)
  const [checking, setChecking] = useState(false)
  const pollRef = useRef(poll)
  const pausedRef = useRef(paused)
  const inDialogRef = useRef(inDialog)
  const scheduleRef = useRef(schedule)
  useEffect(() => {
    pollRef.current = poll
    pausedRef.current = paused
    inDialogRef.current = inDialog
    scheduleRef.current = schedule
  })
  // A schedule written inline is a new array each render; restart only when its contents change.
  const scheduleKey = typeof schedule === 'number' ? String(schedule) : JSON.stringify(schedule)

  useEffect(() => {
    if (!enabled || !active) return
    const controller = startAutoRefresh({
      poll: signal => pollRef.current(signal),
      schedule: scheduleRef.current,
      paused: () => (typeof pausedRef.current === 'function' ? pausedRef.current() : pausedRef.current)
        || (dialogOpen() && !(typeof inDialogRef.current === 'function' ? inDialogRef.current() : inDialogRef.current)),
      onChecking: setChecking,
    })
    return () => {
      controller.stop()
      setChecking(false)
    }
  }, [enabled, active, scheduleKey])

  return { enabled, setEnabled, checking }
}

export interface AutoRefreshToggleProps {
  enabled: boolean
  onChange: (enabled: boolean) => void
  /**
   * Pass a boolean to show a small spinner beside the switch while a check runs.
   * Omit it when an adjacent Refresh button shows the loading state instead.
   */
  checking?: boolean
  /** Falls back to `MisebakoMessagesProvider` `orders.autoRefresh`, then "Auto Refresh". */
  label?: string
}

/** A small "Auto Refresh" switch, optionally with a spinner while a check runs. */
export function AutoRefreshToggle({ enabled, onChange, checking, label }: AutoRefreshToggleProps) {
  const shared = useOptionalMisebakoMessages()?.orders.autoRefresh
  const toggle = (
    <Switch
      size="xs"
      checked={enabled}
      onChange={event => onChange(event.currentTarget.checked)}
      label={label ?? shared ?? 'Auto Refresh'}
      styles={{ label: { whiteSpace: 'nowrap' } }}
    />
  )
  if (checking === undefined) return toggle
  return (
    <Group gap={6} wrap="nowrap" align="center">
      {toggle}
      <span aria-hidden="true" style={{ display: 'inline-flex', width: 12, height: 12 }}>
        {enabled && checking && <Loader size={12} />}
      </span>
    </Group>
  )
}
