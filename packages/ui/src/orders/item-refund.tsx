'use client'

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Alert, Button, Checkbox, Group, ScrollArea, Stack, Text, Title } from '@mantine/core'
import { formatMoney } from '@misebako/sdk/money'
import type { ResellerRefundItemState, ResellerRefundOptionsResponse } from '@misebako/sdk/schemas'
import { useOptionalMisebakoMessages } from '../primitives/messages.js'
import { StatusBadge, type StatusTone } from '../primitives/status-badge.js'

/** State of one delivered item that has a badge. `available` and `unknown` show none. */
export type RefundItemBadgeState = Exclude<ResellerRefundItemState, 'available' | 'unknown'>

export interface ItemRefundPickerLabels {
  title: string
  hint: string
  item: (position: number) => string
  states: Record<RefundItemBadgeState, string>
  selectAll: string
  clear: string
  refund: string
  back: string
  total: (amount: string) => string
  loading: string
  unchecked: string
  lookupFailed: string
  nothingLeft: string
  declined: string
  closed: string
}

export interface ItemRefundPickerProps {
  /** Refund options from the host; `undefined` while loading. */
  options: ResellerRefundOptionsResponse | undefined
  /** The options could not be loaded; the buyer may still refund every item left. */
  failed?: boolean
  locale: string
  labels?: Partial<ItemRefundPickerLabels>
  /** Optional short hint per position, such as the last characters of a code (`••••7Q2K`). */
  itemHints?: readonly (string | undefined)[]
  busy?: boolean
  /** Keeps Refund disabled, such as while a form around the picker is incomplete. */
  disabled?: boolean
  /** Shown above the list, such as a reason field the host needs with the request. */
  children?: ReactNode
  error?: ReactNode
  /** Called with the chosen positions, or `undefined` to refund every item not refunded yet. */
  onRefund: (items: number[] | undefined) => Promise<void> | void
  onBack: () => void
}

/** Badge tone for a delivered item's refund state. */
export function refundItemStateTone(state: RefundItemBadgeState): StatusTone {
  switch (state) {
    case 'refunded':
      return 'neutral'
    case 'refund_pending':
      return 'warning'
    case 'in_use':
      return 'progress'
    case 'used':
    default:
      return 'neutral'
  }
}

/** Positions the buyer may choose: unused items, or items the supplier could not report on. */
export function selectableRefundItems(options: Pick<ResellerRefundOptionsResponse, 'items'>): number[] {
  return options.items.filter(item => item.state === 'available' || item.state === 'unknown').map(item => item.index)
}

/** Sum of the chosen items' refund amounts in minor units. */
export function refundSelectionTotal(options: Pick<ResellerRefundOptionsResponse, 'items'>, selected: Iterable<number>): bigint {
  const chosen = new Set(selected)
  return options.items.reduce((sum, item) => (chosen.has(item.index) ? sum + BigInt(item.amountMinor) : sum), 0n)
}

/** Masks all but the last four characters of a delivered code for the picker. */
export function maskRefundItemHint(code: string): string {
  const trimmed = code.trim()
  return trimmed.length <= 4 ? trimmed : `••••${trimmed.slice(-4)}`
}

/** Shared buyer refund panel: choose delivered items, see the live total, and confirm. */
export function ItemRefundPicker({
  options,
  failed = false,
  locale,
  labels: overrides,
  itemHints,
  busy = false,
  disabled = false,
  children,
  error,
  onRefund,
  onBack,
}: ItemRefundPickerProps) {
  const copy = useOptionalMisebakoMessages()?.itemRefund
  const labels: ItemRefundPickerLabels = {
    title: overrides?.title ?? copy?.title ?? 'Choose Items to Refund',
    hint: overrides?.hint ?? copy?.hint ?? "Used items can't be refunded. Refunded items stop working and can't be restored.",
    item: overrides?.item ?? copy?.item ?? (position => `Item ${position}`),
    states: overrides?.states ?? copy?.states ?? { used: 'Used', in_use: 'In Use', refund_pending: 'Refund Pending', refunded: 'Refunded' },
    selectAll: overrides?.selectAll ?? copy?.selectAll ?? 'Select All',
    clear: overrides?.clear ?? copy?.clear ?? 'Clear',
    refund: overrides?.refund ?? copy?.refund ?? 'Refund',
    back: overrides?.back ?? copy?.back ?? 'Back',
    total: overrides?.total ?? copy?.total ?? (amount => `${amount} will be refunded to your balance.`),
    loading: overrides?.loading ?? copy?.loading ?? 'Checking your items.',
    unchecked: overrides?.unchecked ?? copy?.unchecked ?? 'Unable to check which items were used. If one you choose was used, nothing will be refunded.',
    lookupFailed: overrides?.lookupFailed ?? copy?.lookupFailed ?? 'Unable to check your items right now. If you continue, every item not refunded yet will be refunded, unless one was used.',
    nothingLeft: overrides?.nothingLeft ?? copy?.nothingLeft ?? "Every item was used or refunded, so there's nothing left to refund.",
    declined: overrides?.declined ?? copy?.declined ?? 'An item you chose was used before the refund went through, so nothing was refunded. Try again with the remaining items.',
    closed: overrides?.closed ?? copy?.closed ?? "This item can't be refunded again. Contact support if something's wrong.",
  }

  const selectable = useMemo(() => (options ? selectableRefundItems(options) : []), [options])
  const [selected, setSelected] = useState<Set<number>>(() => new Set(selectable))
  useEffect(() => setSelected(new Set(selectable)), [selectable])

  const actions = (refund?: { disabled?: boolean; onClick: () => void }) => (
    <Group gap="xs" wrap="wrap">
      {refund && (
        <Button color="danger" loading={busy} disabled={disabled || refund.disabled} onClick={refund.onClick}>
          {labels.refund}
        </Button>
      )}
      <Button variant="default" disabled={busy} onClick={onBack}>
        {labels.back}
      </Button>
    </Group>
  )
  const errorAlert = error ? <Alert color="danger" role="alert">{error}</Alert> : null

  if (failed) {
    return (
      <Stack gap="xs">
        <Alert color="warning" role="status">{labels.lookupFailed}</Alert>
        {children}
        {errorAlert}
        {actions({ onClick: () => void onRefund(undefined) })}
      </Stack>
    )
  }
  if (!options) {
    return (
      <Stack gap="xs" aria-busy="true">
        <Text size="sm" c="dimmed" role="status">{labels.loading}</Text>
        {actions()}
      </Stack>
    )
  }
  if (options.mode === 'none') {
    return (
      <Stack gap="xs">
        <Alert color="neutral" role="status">{options.blocked === 'closed' ? labels.closed : labels.nothingLeft}</Alert>
        {actions()}
      </Stack>
    )
  }

  const declined = options.lastDeclined ? <Alert color="warning" role="status">{labels.declined}</Alert> : null

  if (options.mode === 'order' || options.items.length <= 1) {
    const total = options.items.reduce((sum, item) => sum + BigInt(item.amountMinor), 0n)
    return (
      <Stack gap="xs">
        {declined}
        <Alert color="danger" role="note">
          <Stack gap={4}>
            <Text size="sm">{labels.hint}</Text>
            {total > 0n && <Text size="sm" fw={600}>{labels.total(formatMoney(total, options.currency, locale))}</Text>}
          </Stack>
        </Alert>
        {children}
        {errorAlert}
        {actions({ onClick: () => void onRefund(undefined) })}
      </Stack>
    )
  }

  const total = refundSelectionTotal(options, selected)
  const toggle = (index: number, checked: boolean) =>
    setSelected(prev => {
      const next = new Set(prev)
      if (checked) next.add(index)
      else next.delete(index)
      return next
    })
  const rows = (
    <Stack gap={6}>
      {options.items.map(item => {
        const choosable = item.state === 'available' || item.state === 'unknown'
        const hint = itemHints?.[item.index]
        const label = (
          <Group gap="xs" wrap="nowrap" justify="space-between" style={{ flex: 1 }}>
            <Group gap="xs" wrap="nowrap" style={{ minWidth: 0 }}>
              <Text size="sm" fw={500}>{labels.item(item.index + 1)}</Text>
              {hint && <Text size="sm" c="dimmed" ff="monospace" truncate>{hint}</Text>}
            </Group>
            {choosable ? (
              <Text size="sm" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatMoney(BigInt(item.amountMinor), options.currency, locale)}
              </Text>
            ) : (
              <StatusBadge tone={refundItemStateTone(item.state as RefundItemBadgeState)}>
                {labels.states[item.state as RefundItemBadgeState]}
              </StatusBadge>
            )}
          </Group>
        )
        return (
          <Checkbox
            key={item.index}
            checked={choosable && selected.has(item.index)}
            disabled={!choosable || busy}
            onChange={event => toggle(item.index, event.currentTarget.checked)}
            label={label}
            styles={{ body: { alignItems: 'center' }, labelWrapper: { flex: 1 } }}
          />
        )
      })}
    </Stack>
  )

  return (
    <Stack gap="sm">
      <Stack gap={4}>
        <Title order={4} size="h5">{labels.title}</Title>
        <Text size="sm" c="dimmed">{labels.hint}</Text>
      </Stack>
      {declined}
      {!options.checked && <Alert color="warning" role="status">{labels.unchecked}</Alert>}
      {children}
      {selectable.length > 3 && (
        <Group gap="xs">
          <Button size="compact-xs" variant="subtle" disabled={busy} onClick={() => setSelected(new Set(selectable))}>
            {labels.selectAll}
          </Button>
          <Button size="compact-xs" variant="subtle" disabled={busy} onClick={() => setSelected(new Set())}>
            {labels.clear}
          </Button>
        </Group>
      )}
      {options.items.length > 8 ? <ScrollArea.Autosize mah={320} type="auto" offsetScrollbars>{rows}</ScrollArea.Autosize> : rows}
      <Text size="sm" fw={600} aria-live="polite">
        {selected.size > 0 ? labels.total(formatMoney(total, options.currency, locale)) : ''}
      </Text>
      {errorAlert}
      {actions({ disabled: selected.size === 0, onClick: () => void onRefund([...selected].sort((a, b) => a - b)) })}
    </Stack>
  )
}
