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

export type OrderItemDisplayState<State extends string> = State | 'NEEDS_INPUT' | 'REFUND_REQUESTED' | 'CANCEL_REQUESTED'

export function orderItemDisplayState<State extends string>(order: {
  status: State; needsInput?: ResellerOrderNeedsInput | null; refundState?: string | null; cancelRequested?: boolean
}): OrderItemDisplayState<State> {
  if (order.refundState === 'REQUESTED') return 'REFUND_REQUESTED'
  if (order.cancelRequested && (order.status === 'PENDING' || order.status === 'WAITING')) return 'CANCEL_REQUESTED'
  if (isAwaitingInput(order)) return 'NEEDS_INPUT'
  return order.status
}

const summaryRank: Record<string, number> = {
  NEEDS_INPUT: 0, REFUND_REQUESTED: 1, CANCEL_REQUESTED: 2, DELIVERED: 4, REFUNDED: 5, RELEASED: 6,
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
