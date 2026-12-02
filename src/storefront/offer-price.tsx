'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { Badge, Group, Stack, Text, type TextProps } from '@mantine/core'
import { formatConversion, formatMoney, formatPrice } from '@misebako/sdk/money'
import type { CheckoutAmountsRate } from '../checkout/checkout-amounts.js'

/**
 * Ticks once a second so live offer expiry timestamps stay current.
 * Pass `renderedAt` (server render timestamp in ms) to avoid SSR hydration drift;
 * omit it to start as `null` until mounted on the client.
 */
export function useOfferClock(renderedAt: number, intervalMs?: number): number
export function useOfferClock(renderedAt?: undefined, intervalMs?: number): number | null
export function useOfferClock(renderedAt?: number, intervalMs = 1000): number | null {
  const [now, setNow] = useState<number | null>(() => renderedAt ?? null)

  useEffect(() => {
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(timer)
  }, [intervalMs])

  return now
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
