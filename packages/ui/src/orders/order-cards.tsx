'use client'

import { useId, useState, type ReactNode } from 'react'
import { Group, Text, UnstyledButton } from '@mantine/core'
import { ChevronRight } from 'lucide-react'
import type { OrderTableGroup, OrderTableRow } from './order-table.js'

/*
 * Buyer order history as one card per order, on every screen size. The closed card shows what a buyer
 * scans for (number, date, status, total); opening it lists the items, each on one line with its amount,
 * and its actions on their own line so long names and several buttons never squeeze each other.
 * Takes the same groups as OrderTable. Pass `status: null` on a row whose state matches its order.
 */

export interface OrderCardsProps {
  /** Accessible name for the list, such as "My Orders". */
  label: string
  groups: readonly OrderTableGroup[]
}

export function OrderCards({ label, groups }: OrderCardsProps) {
  return (
    <ul className="order-cards" aria-label={label}>
      {groups.map(group => <li key={group.key} className="order-card">
        {group.heading ? <OrderCard group={group} heading={group.heading} /> : <OrderItems group={group} />}
      </li>)}
    </ul>
  )
}

function OrderCard({ group, heading }: { group: OrderTableGroup; heading: NonNullable<OrderTableGroup['heading']> }) {
  const [expanded, setExpanded] = useState(group.defaultExpanded ?? false)
  const prefix = useId()
  return <>
    <UnstyledButton className="order-card-header" aria-expanded={expanded} aria-controls={`${prefix}-items`}
      aria-label={heading.title} aria-describedby={`${prefix}-summary ${prefix}-total`} onClick={() => setExpanded(value => !value)}>
      <ChevronRight className="order-card-chevron" size={16} aria-hidden data-expanded={expanded || undefined} />
      <span className="order-card-title">
        <Text span size="sm" fw={600} ff="monospace">{heading.title}</Text>
        <span id={`${prefix}-summary`} className="order-card-summary">
          <Text span size="xs" c="dimmed">{heading.date}</Text>
          {heading.count && <Text span size="xs" c="dimmed">{heading.count}</Text>}
          {heading.status}
        </span>
      </span>
      <Text span id={`${prefix}-total`} size="sm" className="order-card-total">
        <Text span size="xs" c="dimmed">{heading.totalLabel} </Text>
        <Text span fw={600}>{heading.total}</Text>
      </Text>
    </UnstyledButton>
    <div id={`${prefix}-items`} hidden={!expanded}><OrderItems group={group} /></div>
  </>
}

function OrderItems({ group }: { group: OrderTableGroup }) {
  if (!group.rows.length) return group.empty ? <Text className="order-card-empty" size="sm" c="dimmed">{group.empty}</Text> : null
  return <ul className="order-card-items">{group.rows.map(row => <OrderItem key={row.key} row={row} />)}</ul>
}

function OrderItem({ row }: { row: OrderTableRow }) {
  const has = (node: ReactNode) => node !== undefined && node !== null && node !== false && node !== ''
  return (
    <li className="order-card-item">
      <div className="order-card-item-main">
        <div className="order-card-item-text">
          <Group gap={6} wrap="wrap">
            {typeof row.title === 'string' ? <Text fw={600} size="sm">{row.title}</Text> : row.title}
            {row.badges}
          </Group>
          {has(row.meta) && <Text size="xs" c="dimmed">{row.meta}</Text>}
          {row.note}
        </div>
        <Text span size="sm" fw={500} className="order-card-amount">{row.amount}</Text>
      </div>
      {(has(row.status) || has(row.action)) && <div className="order-card-item-footer">
        <Group gap={6} wrap="wrap">{row.status}</Group>
        {has(row.action) && <Group gap="xs" wrap="wrap" justify="flex-end" className="order-card-actions">{row.action}</Group>}
      </div>}
    </li>
  )
}
