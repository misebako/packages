'use client'

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Badge, Group, Stack, Text, type TextProps } from '@mantine/core'
import { formatConversion, formatMoney, formatPrice } from '@misebako/sdk/money'
import type { CheckoutAmountsRate } from '../checkout/checkout-amounts.js'

const MAX_TIMEOUT_MS = 2_147_483_647

/**
 * Parse deadline strings into sorted finite epoch timestamps (ms).
 * Deduplicates equal timestamps so callers only wait on distinct expiry edges.
 */
function parseDeadlines(deadlines: readonly (string | null | undefined)[] | undefined): number[] {
  if (!deadlines?.length) return []
  const parsed: number[] = []
  for (const raw of deadlines) {
    if (!raw) continue
    const ts = Date.parse(raw)
    if (Number.isFinite(ts)) parsed.push(ts)
  }
  parsed.sort((a, b) => a - b)
  return parsed
}

/**
 * Ticks on `intervalMs` while the tab is visible so live offer timestamps stay current.
 * Pass `renderedAt` (server render timestamp in ms) to avoid SSR hydration drift;
 * omit it to start as `null` until mounted on the client.
 */
export function useOfferClock(renderedAt: number, intervalMs?: number): number
export function useOfferClock(renderedAt?: undefined, intervalMs?: number): number | null
export function useOfferClock(renderedAt?: number, intervalMs = 1000): number | null {
  const [now, setNow] = useState<number | null>(() => renderedAt ?? null)

  useEffect(() => {
    setNow(Date.now())
    if (typeof document === 'undefined') return
    let timer: ReturnType<typeof setInterval> | null = null

    const start = () => {
      if (timer || document.hidden) return
      timer = setInterval(() => setNow(Date.now()), intervalMs)
    }
    const stop = () => {
      if (!timer) return
      clearInterval(timer)
      timer = null
    }
    const onVisibility = () => {
      if (document.hidden) {
        stop()
      } else {
        setNow(Date.now())
        start()
      }
    }

    start()
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      stop()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [intervalMs])

  return now
}

/**
 * Event-driven offer expiry clock: instead of polling every second, schedules a single
 * `setTimeout` at the earliest upcoming `priceUntil` deadline and pauses/resyncs on tab visibility.
 * When `deadlines` has no finite timestamps, zero timers or extra mount renders occur.
 */
export function useExpiryClock(renderedAt: number, deadlines?: readonly (string | null | undefined)[]): number
export function useExpiryClock(renderedAt?: undefined, deadlines?: readonly (string | null | undefined)[]): number | null
export function useExpiryClock(renderedAt?: number, deadlines?: readonly (string | null | undefined)[]): number | null {
  const [now, setNow] = useState<number | null>(() => renderedAt ?? null)
  const sortedDeadlines = useMemo(() => parseDeadlines(deadlines), [deadlines])

  useEffect(() => {
    if (!sortedDeadlines.length) return
    const current = Date.now()
    if (now === null || (renderedAt !== undefined && current > now)) {
      // Only sync mount timestamp once if an expiry deadline is actually armed.
      const hasPastOrNear = sortedDeadlines[0]! <= current
      if (hasPastOrNear || now === null) {
        setNow(current)
      }
    }

    if (typeof document === 'undefined') return
    let timer: ReturnType<typeof setTimeout> | null = null

    const clearTimer = () => {
      if (!timer) return
      clearTimeout(timer)
      timer = null
    }

    const scheduleNext = () => {
      clearTimer()
      if (document.hidden) return
      const refNow = Date.now()
      const next = sortedDeadlines.find(ts => ts > refNow)
      if (next === undefined) return
      const delay = Math.min(MAX_TIMEOUT_MS, Math.max(1, next - refNow))
      timer = setTimeout(() => {
        setNow(Date.now())
      }, delay)
    }

    const onVisibility = () => {
      if (document.hidden) {
        clearTimer()
      } else {
        setNow(Date.now())
        scheduleNext()
      }
    }

    scheduleNext()
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      clearTimer()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [sortedDeadlines, now, renderedAt])

  return now
}

export interface OfferCountdownProps {
  /** ISO deadline string; stops ticking automatically once reached. */
  expiresAt: string
  /** Optional server render timestamp in ms to align initial SSR output. */
  initialNow?: number
  /** Only tick every second once within this window (ms) of expiry; wait with a single timeout before that. */
  windowMs?: number
  render: (remainingMs: number) => ReactNode
}

/**
 * Isolated 1-second countdown leaf component. Only subscribes while visible and within `windowMs`.
 */
export function OfferCountdown({ expiresAt, initialNow, windowMs, render }: OfferCountdownProps) {
  const targetMs = Date.parse(expiresAt)
  const [now, setNow] = useState<number | null>(() => initialNow ?? null)

  useEffect(() => {
    if (!Number.isFinite(targetMs)) return
    setNow(Date.now())
    if (typeof document === 'undefined') return

    let timeoutId: ReturnType<typeof setTimeout> | null = null
    let intervalId: ReturnType<typeof setInterval> | null = null

    const clearAll = () => {
      if (timeoutId) { clearTimeout(timeoutId); timeoutId = null }
      if (intervalId) { clearInterval(intervalId); intervalId = null }
    }

    const arm = () => {
      clearAll()
      if (document.hidden) return
      const current = Date.now()
      const remaining = targetMs - current
      if (remaining <= 0) return

      if (windowMs !== undefined && remaining > windowMs) {
        const waitMs = Math.min(MAX_TIMEOUT_MS, Math.max(1, remaining - windowMs))
        timeoutId = setTimeout(() => {
          setNow(Date.now())
          arm()
        }, waitMs)
        return
      }

      intervalId = setInterval(() => {
        const ts = Date.now()
        setNow(ts)
        if (ts >= targetMs) clearAll()
      }, 1000)
    }

    const onVisibility = () => {
      if (document.hidden) {
        clearAll()
      } else {
        setNow(Date.now())
        arm()
      }
    }

    arm()
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      clearAll()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [targetMs, windowMs])

  if (!Number.isFinite(targetMs) || now === null) return null
  return <>{render(targetMs - now)}</>
}

export interface OfferPriceProps extends Omit<TextProps, 'children'> {
  minor: string | bigint
  compareAtMinor?: string | bigint | null
  currency: string
  locale: string
  rate?: CheckoutAmountsRate | null
  align?: 'flex-start' | 'flex-end'
  truncate?: boolean
  /** Render the original base-currency amount underneath when converted to a display currency (default true). */
  showBaseWhenConverted?: boolean
  /** Render a `-X%` savings badge when `compareAtMinor > minor` (default false). */
  showSavingsBadge?: boolean
  /** Extra badges rendered inline beside the price (e.g. exclusive, member, or sale badges). */
  badges?: ReactNode
  /** Optional expiry note rendered below the price (e.g. "Price valid until 14:30"). */
  priceUntilNote?: ReactNode
}

/** Shared storefront offer price with FX conversion, compare-at strikethrough, optional savings badge, and base reference. */
export function OfferPrice({
  minor,
  compareAtMinor,
  currency,
  locale,
  rate = null,
  size = 'lg',
  fw = 700,
  align = 'flex-start',
  truncate = false,
  showBaseWhenConverted = true,
  showSavingsBadge = false,
  badges,
  priceUntilNote,
  className,
  ...rest
}: OfferPriceProps) {
  const amountBig = typeof minor === 'bigint' ? minor : BigInt(minor)
  const compareBig = compareAtMinor !== undefined && compareAtMinor !== null
    ? (typeof compareAtMinor === 'bigint' ? compareAtMinor : BigInt(compareAtMinor))
    : null
  const showCompareAt = compareBig !== null && compareBig > amountBig
  const savingsPct = showCompareAt && compareBig > 0n
    ? Number(((compareBig - amountBig) * 100n) / compareBig)
    : 0

  const isConverted = Boolean(rate && rate.currency !== currency)
  const primaryText = isConverted && rate
    ? `≈ ${formatConversion(amountBig, currency, rate, locale)}`
    : formatPrice(amountBig, currency, locale)
  const compareText = showCompareAt
    ? (isConverted && rate
        ? formatConversion(compareBig, currency, rate, locale)
        : formatPrice(compareBig, currency, locale))
    : null
  const baseText = showBaseWhenConverted && isConverted
    ? formatMoney(amountBig, currency, locale)
    : null

  return (
    <Stack gap={0} align={align}>
      <Group gap={6} align="baseline" wrap="wrap" justify={align === 'flex-end' ? 'flex-end' : 'flex-start'}>
        <Text
          size={size}
          fw={fw}
          truncate={truncate}
          title={truncate ? primaryText : undefined}
          className={['tabular-nums', className].filter(Boolean).join(' ')}
          {...rest}
        >
          {primaryText}
        </Text>
        {compareText && (
          <Text component="del" size="xs" c="dimmed" className="tabular-nums">
            {compareText}
          </Text>
        )}
        {showSavingsBadge && savingsPct >= 1 && (
          <Badge size="xs" variant="light" color="promo">
            −{savingsPct}%
          </Badge>
        )}
        {badges}
      </Group>
      {baseText && (
        <Text
          size="xs"
          c="dimmed"
          truncate={truncate}
          title={truncate ? baseText : undefined}
          className="tabular-nums"
        >
          {baseText}
        </Text>
      )}
      {priceUntilNote && (
        <Text size="xs" c="dimmed" mt={2}>
          {priceUntilNote}
        </Text>
      )}
    </Stack>
  )
}
