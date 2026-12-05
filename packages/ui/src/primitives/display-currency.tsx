'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { formatConversion, formatPrice } from '@misebako/sdk/money'
import type { CheckoutAmountsRate } from '../checkout/checkout-amounts.js'

export interface FormattedDisplayPrice {
  primary: string
  base: string
  isConverted: boolean
}

export interface DisplayCurrencyRate extends CheckoutAmountsRate {
  expiresAt: string
  source?: string
}

export interface DisplayCurrencyContextValue {
  /** Store base settlement currency (e.g. 'USD'). */
  baseCurrency: string
  /** User's requested target currency (explicit preference or regional fallback), or null if unset. */
  targetCurrency: string | null
  /** Effective selected display currency (falls back to `baseCurrency` when no live rate matches target). */
  selectedCurrency: string
  /** All currencies listed in the RegionMenu. */
  currencies: string[]
  /** Live, non-expired FX rates excluding `baseCurrency`. */
  rates: DisplayCurrencyRate[]
  /** Active live rate for `selectedCurrency`, or null when displaying `baseCurrency`. */
  activeRate: DisplayCurrencyRate | null
  /** True when `targetCurrency` differs from `baseCurrency` and no live rate is available for it. */
  missingRate: boolean
  /** Update the selected display currency and notify `onSelectCurrency`. */
  chooseCurrency: (currency: string) => void
}

export interface DisplayCurrencyProviderProps {
  baseCurrency: string
  /** Initial user-preferred currency (e.g. from cookie). */
  initialCurrency?: string | null
  /** Optional regional fallback currency when `initialCurrency` is null. */
  fallbackCurrency?: string | null
  currencies: readonly string[]
  rates: readonly DisplayCurrencyRate[]
  /** Server render timestamp in ms to avoid SSR hydration drift. */
  renderedAt?: number
  /** Optional callback invoked when the user chooses a valid currency (e.g. persist cookie & refresh). */
  onSelectCurrency?: (currency: string) => void
  children: ReactNode
}

const DisplayCurrencyContext = createContext<DisplayCurrencyContextValue | null>(null)

/** Filter non-expired FX rates excluding the store base currency. */
export function filterLiveDisplayRates(
  rates: readonly DisplayCurrencyRate[],
  baseCurrency: string,
  nowMs: number,
): DisplayCurrencyRate[] {
  return rates.filter(rate => rate.currency !== baseCurrency && Date.parse(rate.expiresAt) > nowMs)
}

/** Resolve the effective display currency given a target preference, store base currency, and live rates. */
export function resolveDisplayCurrency(
  targetCurrency: string | null | undefined,
  baseCurrency: string,
  liveRates: readonly DisplayCurrencyRate[],
): { selectedCurrency: string; activeRate: DisplayCurrencyRate | null; missingRate: boolean } {
  if (!targetCurrency || targetCurrency === baseCurrency) {
    return { selectedCurrency: baseCurrency, activeRate: null, missingRate: false }
  }
  const activeRate = liveRates.find(rate => rate.currency === targetCurrency) ?? null
  if (!activeRate) {
    return { selectedCurrency: baseCurrency, activeRate: null, missingRate: true }
  }
  return { selectedCurrency: activeRate.currency, activeRate, missingRate: false }
}

/** Shared display-currency provider with automatic FX rate expiry scheduling. */
export function DisplayCurrencyProvider({
  baseCurrency,
  initialCurrency = null,
  fallbackCurrency = null,
  currencies,
  rates,
  renderedAt,
  onSelectCurrency,
  children,
}: DisplayCurrencyProviderProps) {
  const [preferred, setPreferred] = useState<string | null>(initialCurrency)
  const [clock, setClock] = useState<number>(() => renderedAt ?? Date.now())
  const onSelectCurrencyRef = useRef(onSelectCurrency)
  onSelectCurrencyRef.current = onSelectCurrency

  useEffect(() => {
    setPreferred(initialCurrency)
  }, [initialCurrency])

  const now = renderedAt !== undefined ? Math.max(renderedAt, clock) : clock

  const liveRates = useMemo(
    () => filterLiveDisplayRates(rates, baseCurrency, now),
    [rates, baseCurrency, now],
  )

  const earliestExpiry = useMemo(
    () => liveRates.reduce((min, rate) => Math.min(min, Date.parse(rate.expiresAt)), Infinity),
    [liveRates],
  )

  useEffect(() => {
    if (!Number.isFinite(earliestExpiry)) return
    let timer: ReturnType<typeof setTimeout> | null = null

    const clearTimer = () => {
      if (!timer) return
      clearTimeout(timer)
      timer = null
    }
    const schedule = () => {
      clearTimer()
      if (typeof document !== 'undefined' && document.hidden) return
      const delay = Math.min(2_147_483_647, Math.max(1, earliestExpiry - Date.now()))
      timer = setTimeout(() => setClock(Date.now()), delay)
    }
    const onVisibility = () => {
      if (document.hidden) {
        clearTimer()
      } else if (Date.now() >= earliestExpiry) {
        setClock(Date.now())
      } else {
        schedule()
      }
    }

    schedule()
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibility)
    }
    return () => {
      clearTimer()
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibility)
      }
    }
  }, [earliestExpiry, clock])

  const targetCurrency = preferred ?? fallbackCurrency ?? null
  const { selectedCurrency, activeRate, missingRate } = useMemo(
    () => resolveDisplayCurrency(targetCurrency, baseCurrency, liveRates),
    [targetCurrency, baseCurrency, liveRates],
  )

  const chooseCurrency = useCallback(
    (value: string) => {
      const currentNow = Date.now()
      if (value !== baseCurrency && !liveRates.some(rate => rate.currency === value && Date.parse(rate.expiresAt) > currentNow)) {
        return
      }
      setPreferred(value)
      onSelectCurrencyRef.current?.(value)
    },
    [baseCurrency, liveRates],
  )

  const menuCurrencies = useMemo(() => [...currencies], [currencies])

  const value = useMemo<DisplayCurrencyContextValue>(
    () => ({
      baseCurrency,
      targetCurrency,
      selectedCurrency,
      currencies: menuCurrencies,
      rates: liveRates,
      activeRate,
      missingRate,
      chooseCurrency,
    }),
    [baseCurrency, targetCurrency, selectedCurrency, menuCurrencies, liveRates, activeRate, missingRate, chooseCurrency],
  )

  return (
    <DisplayCurrencyContext.Provider value={value}>
      {children}
    </DisplayCurrencyContext.Provider>
  )
}

/** Read the active display currency state; throws if rendered outside `DisplayCurrencyProvider`. */
export function useDisplayCurrency(): DisplayCurrencyContextValue {
  const ctx = useContext(DisplayCurrencyContext)
  if (!ctx) throw new Error('DisplayCurrencyProvider is required')
  return ctx
}

/** Read the active display currency state, or `null` if rendered outside `DisplayCurrencyProvider`. */
export function useOptionalDisplayCurrency(): DisplayCurrencyContextValue | null {
  return useContext(DisplayCurrencyContext)
}

/** Return a memoized helper that formats minor-unit amounts in the active display currency (with base fallback). */
export function useFormattedDisplayPrice(locale: string) {
  const ctx = useOptionalDisplayCurrency()
  return useCallback(
    (minor: string | bigint, sourceCurrency = ctx?.baseCurrency ?? 'USD'): FormattedDisplayPrice => {
      const amount = typeof minor === 'bigint' ? minor : BigInt(minor)
      const baseText = formatPrice(amount, sourceCurrency, locale)
      if (ctx && sourceCurrency === ctx.baseCurrency && ctx.activeRate) {
        return {
          primary: formatConversion(amount, sourceCurrency, {
            currency: ctx.activeRate.currency,
            factorE8: ctx.activeRate.factorE8,
            rounding: ctx.activeRate.rounding,
          }, locale),
          base: baseText,
          isConverted: true,
        }
      }
      return { primary: baseText, base: baseText, isConverted: false }
    },
    [ctx, locale],
  )
}
