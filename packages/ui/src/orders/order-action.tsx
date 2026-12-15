'use client'

import { useEffect, useState } from 'react'
import { Alert, Button, Group, Stack, Text, VisuallyHidden } from '@mantine/core'
import { ExternalLink } from 'lucide-react'
import type { SharedActionRequiredMessages } from '@misebako/i18n'
import { nextBuyerActionExpiry, orderRequiredAction, type OrderBuyerAction, type OrderRequiredAction } from './order-status.js'
import { LocalTime } from '../primitives/local-time.js'

type ClockFields = Parameters<typeof nextBuyerActionExpiry>[0][number]

/**
 * The current time, ticking over when the soonest shown buyer step expires (and each minute while one is shown, so
 * a remaining time stays current). Pass the result as `now` so an expired link drops out without a reload.
 */
export function useBuyerActionClock(orders: readonly ClockFields[]): number {
  const [now, setNow] = useState(() => Date.now())
  const next = nextBuyerActionExpiry(orders, now)
  useEffect(() => {
    if (next === undefined) return
    const wait = Math.max(0, Math.min(next - Date.now(), 60_000)) + 50
    const timer = setTimeout(() => setNow(Date.now()), wait)
    return () => clearTimeout(timer)
  }, [next, now])
  return now
}

/** What the buyer has to do, in one sentence. */
export function orderActionHint(action: OrderRequiredAction, messages: SharedActionRequiredMessages): string {
  if (action.type === 'input') return messages.hint.input
  return action.kind === 'payment_verification' ? messages.hint.payment_verification : messages.hint.other
}

/** "in 25 minutes", "in 2 hours" or "in 3 days", from `now` to `until`, in `locale`. */
export function relativeUntil(until: number, now: number, locale: string): string {
  const minutes = Math.max(1, Math.ceil((until - now) / 60_000))
  const format = new Intl.RelativeTimeFormat(locale, { numeric: 'always' })
  if (minutes < 90) return format.format(minutes, 'minute')
  const hours = Math.round(minutes / 60)
  return hours < 48 ? format.format(hours, 'hour') : format.format(Math.round(hours / 24), 'day')
}

export interface OrderActionButtonProps {
  action: OrderRequiredAction
  messages: SharedActionRequiredMessages
  /** Opens the order's input form; without it, required input shows no button. */
  onUpdate?: () => void
  size?: 'xs' | 'sm' | 'md'
  fullWidth?: boolean
}

/**
 * The order's primary call to action while it waits on the buyer. An external step opens the supplier's page in a
 * new tab without handing it this page (`noopener noreferrer`); its link is the buyer's credential, so it is only
 * ever rendered as this link.
 */
export function OrderActionButton({ action, messages, onUpdate, size = 'sm', fullWidth }: OrderActionButtonProps) {
  if (action.type === 'input') {
    return onUpdate ? <Button color="warning" size={size} fullWidth={fullWidth} onClick={onUpdate}>{messages.update}</Button> : null
  }
  const label = action.kind === 'payment_verification' ? messages.verify : messages.continue
  return (
    <Button component="a" href={action.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" color="warning" size={size}
      fullWidth={fullWidth} rightSection={<ExternalLink size={14} aria-hidden />}>
      {label}<VisuallyHidden> {messages.newTab}</VisuallyHidden>
    </Button>
  )
}

export interface OrderActionPanelProps {
  action: OrderRequiredAction
  messages: SharedActionRequiredMessages
  locale: string
  now: number
  /** When the input must arrive by, for required input; the step's own expiry is used for external steps. */
  deadline?: string | null
  onUpdate?: () => void
  /** Shown under the hint, such as the required-input form. */
  children?: React.ReactNode
}

/**
 * The top of an order's details while it waits on the buyer: what to do, by when, and the button that does it.
 * Required only; an optional credential replacement is shown elsewhere, marked Optional.
 */
export function OrderActionPanel({ action, messages, locale, now, deadline, onUpdate, children }: OrderActionPanelProps) {
  const until = action.type === 'external' ? action.expiresAt : deadline ?? undefined
  const untilMs = until ? Date.parse(until) : NaN
  return (
    <Alert color="warning" variant="light" title={messages.tab} role="status">
      <Stack gap="sm">
        <Text size="sm">{orderActionHint(action, messages)}</Text>
        {Number.isFinite(untilMs) && untilMs > now && (
          <Text size="sm" c="dimmed">
            {messages.completeBy}: <LocalTime iso={until!} locale={locale} /> · {messages.expiresIn(relativeUntil(untilMs, now, locale))}
          </Text>
        )}
        {children}
        {(action.type === 'external' || (onUpdate && !children)) && (
          <Group><OrderActionButton action={action} messages={messages} onUpdate={onUpdate} /></Group>
        )}
      </Stack>
    </Alert>
  )
}

export { orderRequiredAction, type OrderBuyerAction, type OrderRequiredAction }
