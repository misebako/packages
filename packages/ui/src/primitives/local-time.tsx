'use client'

import { useSyncExternalStore } from 'react'

export type LocalTimeStyle = 'datetime' | 'precise' | 'date'

const styles: Record<LocalTimeStyle, Intl.DateTimeFormatOptions> = {
  /** Date and minute: default for orders and buyer history. */
  datetime: { dateStyle: 'medium', timeStyle: 'short' },
  /** Date and second, where exact ordering matters. */
  precise: { dateStyle: 'medium', timeStyle: 'medium' },
  date: { dateStyle: 'medium' },
}

const subscribe = () => () => {}

export interface LocalTimeProps {
  /** ISO-8601 instant string. */
  iso: string
  /** BCP-47 locale used for formatting, e.g. `en-US`, `zh-CN`, `zh-HK`. */
  locale: string
  /** Display precision. Defaults to `'datetime'` (date + hour and minute). */
  style?: LocalTimeStyle
  /**
   * Fixed IANA time zone override. When omitted, server render and hydration
   * format in UTC so markup matches, then switch to the browser's local time zone.
   */
  timeZone?: string
}

/**
 * Formats an ISO-8601 instant in the viewer's local time zone without hydration
 * mismatches. Hovering shows the full date, time, and time zone name.
 */
export function LocalTime({ iso, locale, style = 'datetime', timeZone }: LocalTimeProps) {
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false)
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return <time dateTime={iso}>{iso}</time>
  const zone = timeZone ?? (hydrated ? undefined : 'UTC')
  const text = new Intl.DateTimeFormat(locale, { ...styles[style], timeZone: zone }).format(date)
  const full = new Intl.DateTimeFormat(locale, { dateStyle: 'full', timeStyle: 'long', timeZone: zone }).format(date)
  return <time dateTime={iso} title={full}>{text}</time>
}
