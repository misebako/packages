import type { ReactNode } from 'react'
import { Badge, type BadgeProps } from '@mantine/core'
import type { MisebakoTone } from '../theme/index.js'

/**
 * Semantic meaning of a status. Each tone is a theme color (see `MisebakoTone` in the
 * shared theme), so a color means the same thing on every screen:
 * - `success`: finished well (delivered, credited, active)
 * - `progress`: moving forward, nothing to do yet (pending, awaiting payment)
 * - `warning`: needs attention or a decision (refund requested, action required)
 * - `danger`: failed or blocked (declined, unknown, expired with loss)
 * - `neutral`: closed or inactive (released, archived, disabled)
 * - `info`: descriptive tag with no state meaning (source, channel)
 */
export type StatusTone = Exclude<MisebakoTone, 'promo'>

/** The theme color for each tone. Shared so tables, badges and dots agree. */
export const statusToneColor: Record<StatusTone, StatusTone> = {
  success: 'success',
  progress: 'progress',
  warning: 'warning',
  danger: 'danger',
  neutral: 'neutral',
  info: 'info',
}

export interface StatusBadgeProps extends Omit<BadgeProps, 'color' | 'variant' | 'leftSection'> {
  tone: StatusTone
  children: ReactNode
  /** Leading dot. On by default so state is never carried by color alone. */
  withDot?: boolean
}

/** Status pill with a fixed tone-to-color mapping and a shape cue (dot) for non-color readers. */
export function StatusBadge({ tone, children, withDot = true, size = 'sm', ...rest }: StatusBadgeProps) {
  return (
    <Badge
      {...rest}
      size={size}
      variant="light"
      color={statusToneColor[tone]}
      data-tone={tone}
      className={['misebako-status-badge', rest.className].filter(Boolean).join(' ')}
      leftSection={withDot ? <span className="misebako-status-dot" aria-hidden="true" /> : undefined}
    >
      {children}
    </Badge>
  )
}

/** Map an order lifecycle state to a tone. */
export function orderStateTone(status: string): StatusTone {
  switch (status) {
    case 'ACTION_REQUIRED':
    case 'NEEDS_INPUT':
    case 'CANCEL_REQUESTED':
    case 'REFUND_REQUESTED':
      return 'warning'
    case 'DELIVERED':
      return 'success'
    case 'REFUNDED':
    case 'RELEASED':
      return 'neutral'
    default:
      return 'progress'
  }
}

/** Map a checkout / payment order state (`Order.state`) to a tone. */
export function checkoutStateTone(state: string): StatusTone {
  switch (state) {
    case 'COMPLETED':
      return 'success'
    case 'FALLBACK_WALLET':
      return 'warning'
    case 'RESELLER_SETTLE_FAILED':
      return 'danger'
    case 'EXPIRED':
    case 'CANCELLED':
      return 'neutral'
    default:
      return 'progress'
  }
}
