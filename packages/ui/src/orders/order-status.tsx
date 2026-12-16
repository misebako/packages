'use client'

import { type FormEvent } from 'react'
import { Alert, Button, Group, Stack, Text, Textarea } from '@mantine/core'
import { credentialDefaultMaxChars } from '@misebako/sdk/quote-form'
import type { ResellerOrderNeedsInput } from '@misebako/sdk/schemas'
import { orderStateTone, statusToneColor } from '../primitives/status-badge.js'

/** Map order states to consistent Mantine badge colors across Misebako and Noren. */
export function orderStateColor(status: string): string {
  return statusToneColor[orderStateTone(status)]
}

/** Check whether an active in-progress order is waiting on buyer credential input. */
export function isAwaitingInput(order: { needsInput?: ResellerOrderNeedsInput | null; status: string }): boolean {
  return Boolean(order.needsInput) && (order.status === 'PENDING' || order.status === 'WAITING')
}

/** A step on a page outside the store that only the buyer can take, in the supplier's own words. The URL is the buyer's credential. */
export interface OrderBuyerAction {
  url: string
  /** ISO time after which the link no longer works. */
  expiresAt?: string
  /** The button that opens the supplier's page. */
  label: string
  /** One sentence saying what to do there. */
  hint: string
}

/**
 * What an order waits on the buyer for: details only they can give (`input`), or a step on another page (`external`).
 * Optional credential replacements are not required actions, so they never appear here.
 */
export type OrderRequiredAction = { type: 'input' } | ({ type: 'external' } & OrderBuyerAction)

type ActionFields = {
  status: string
  needsInput?: ResellerOrderNeedsInput | null
  buyerAction?: OrderBuyerAction | null
  refundState?: string | null
  cancelRequested?: boolean
}

/** `action` while its link still works at `now`; an expired link is never shown. */
export function liveBuyerAction<Action extends OrderBuyerAction>(action: Action | null | undefined, now = Date.now()): Action | undefined {
  if (!action) return undefined
  if (action.expiresAt === undefined) return action
  const until = Date.parse(action.expiresAt)
  return Number.isFinite(until) && until > now ? action : undefined
}

/**
 * The step a still-processing order waits on the buyer for, or undefined. Required input wins over an external step,
 * since fulfillment is paused until it arrives. A refund or cancellation request takes the order out of the buyer's hands.
 */
export function orderRequiredAction(order: ActionFields, now = Date.now()): OrderRequiredAction | undefined {
  if (order.status !== 'PENDING' && order.status !== 'WAITING') return undefined
  if (order.refundState === 'REQUESTED' || order.cancelRequested) return undefined
  if (order.needsInput) return { type: 'input' }
  const action = liveBuyerAction(order.buyerAction, now)
  if (!action) return undefined
  return { type: 'external', url: action.url, ...(action.expiresAt !== undefined && { expiresAt: action.expiresAt }), label: action.label, hint: action.hint }
}

/** The soonest time a shown external step expires, so a page can drop the link and check again right then. */
export function nextBuyerActionExpiry(orders: readonly ActionFields[], now = Date.now()): number | undefined {
  let soonest: number | undefined
  for (const order of orders) {
    const action = orderRequiredAction(order, now)
    if (action?.type !== 'external' || action.expiresAt === undefined) continue
    const until = Date.parse(action.expiresAt)
    if (soonest === undefined || until < soonest) soonest = until
  }
  return soonest
}

/** An order item's state as the buyer sees it. `ACTION_REQUIRED` means the order waits on the buyer, not the supplier. */
export type OrderItemDisplayState<State extends string> = State | 'ACTION_REQUIRED' | 'REFUND_REQUESTED' | 'CANCEL_REQUESTED'

export function orderItemDisplayState<State extends string>(order: ActionFields & { status: State }, now = Date.now()): OrderItemDisplayState<State> {
  if (order.refundState === 'REQUESTED') return 'REFUND_REQUESTED'
  if (order.cancelRequested && (order.status === 'PENDING' || order.status === 'WAITING')) return 'CANCEL_REQUESTED'
  if (orderRequiredAction(order, now)) return 'ACTION_REQUIRED'
  return order.status
}

const summaryRank: Record<string, number> = {
  ACTION_REQUIRED: 0, REFUND_REQUESTED: 1, CANCEL_REQUESTED: 2, DELIVERED: 4, REFUNDED: 5, RELEASED: 6,
}

/**
 * One state for a whole order: the item state most in need of the buyer, else the least finished.
 * `partial` is set while some items are delivered and others still move, for a "1 of 2 Delivered" label.
 */
export function orderSummaryState<State extends string>(states: readonly State[]): {
  state: State | undefined; delivered: number; total: number; partial: boolean
} {
  const rank = (state: string) => summaryRank[state] ?? 3
  const state = states.reduce<State | undefined>((best, next) => best === undefined || rank(next) < rank(best) ? next : best, undefined)
  const delivered = states.filter(next => next === 'DELIVERED').length
  return { state, delivered, total: states.length, partial: state !== undefined && rank(state) === 3 && delivered > 0 }
}

export interface NeedsInputFormProps {
  needsInput: ResellerOrderNeedsInput
  value: string
  onChange: (value: string) => void
  onSubmit: (event: FormEvent) => void
  busy?: boolean
  labels: {
    title: string
    label: string
    note: string
    submit: string
    toggleSecret?: string
  }
}

/** Shared orange alert + credential form when direct fulfillment pauses waiting for OTP / secondary verification. */
export function NeedsInputForm({
  needsInput,
  value,
  onChange,
  onSubmit,
  busy = false,
  labels,
}: NeedsInputFormProps) {
  return (
    <form onSubmit={onSubmit}>
      <Alert color="warning" title={labels.title}>
        <Stack gap="sm">
          <Text size="sm" style={{ overflowWrap: 'anywhere', whiteSpace: 'pre-line' }}>
            {needsInput.hint}
          </Text>
          <Textarea
            label={labels.label}
            description={labels.note}
            error={needsInput.reason || undefined}
            required
            maxLength={credentialDefaultMaxChars}
            autoComplete="off"
            spellCheck={false}
            autosize
            minRows={3}
            maxRows={8}
            styles={{ input: { fontFamily: 'var(--mantine-font-family-monospace)' } }}
            value={value}
            disabled={busy}
            onChange={event => onChange(event.currentTarget.value)}
          />
          <Group>
            <Button type="submit" loading={busy} disabled={!value.trim() || value.length > credentialDefaultMaxChars}>
              {labels.submit}
            </Button>
          </Group>
        </Stack>
      </Alert>
    </form>
  )
}

export interface OrderActionConfirmProps {
  warning: string
  confirmLabel: string
  keepLabel: string
  submittingLabel?: string
  busy?: boolean
  onConfirm: () => void
  onCancel: () => void
}

/** Shared inline cancel / refund confirmation warning box. */
export function OrderActionConfirm({
  warning,
  confirmLabel,
  keepLabel,
  submittingLabel,
  busy = false,
  onConfirm,
  onCancel,
}: OrderActionConfirmProps) {
  return (
    <Stack gap="xs">
      <Alert color="danger">{warning}</Alert>
      <Group gap="xs" wrap="wrap">
        <Button color="danger" loading={busy} onClick={onConfirm}>
          {busy && submittingLabel ? submittingLabel : confirmLabel}
        </Button>
        <Button variant="default" disabled={busy} onClick={onCancel}>
          {keepLabel}
        </Button>
      </Group>
    </Stack>
  )
}
