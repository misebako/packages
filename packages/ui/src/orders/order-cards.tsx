'use client'

import { useId, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react'
import { Button, Group, Text } from '@mantine/core'
import { ChevronDown } from 'lucide-react'
import { statusToneColor, type StatusTone } from '../primitives/status-badge.js'

/*
 * Buyer order history, one card per order. The card answers what a buyer scans for without opening
 * anything: what they bought, what it cost, when, where it stands and what to do next. An order with
 * several items lists them behind a toggle, each with its own action. A card waiting on the buyer
 * (payment, input) gets an edge in its status color so it stands out in a long list.
 */

export interface OrderCardStatus {
  tone: StatusTone
  label: ReactNode
  /** Short line under the status, such as what the buyer has to do or where a refund went. */
  hint?: ReactNode
}

export interface OrderCardItem {
  key: string
  /** Product name; a string renders as bold text, or pass a link. */
  title: ReactNode
  /** Badges beside the title, such as "Claimed". */
  badges?: ReactNode
  /** Dimmed facts under the title, such as the quantity. Shown with space between, not separators. */
  meta?: readonly ReactNode[]
  note?: ReactNode
  amount?: ReactNode
  /** Leave out when it matches the order's status. */
  status?: OrderCardStatus | null
  action?: ReactNode
}

export interface OrderCardData {
  key: string
  /** The first product's name; a string renders as bold text, or pass a link. */
  title: ReactNode
  /** After the title when the order has more products, such as "+ 2 more". */
  more?: ReactNode
  amount: ReactNode
  /** Dimmed facts under the title: date and time, order number, item count. Shown with space between, not separators. */
  meta: readonly ReactNode[]
  status: OrderCardStatus
  /** Extra lines under the status, such as refund progress. */
  note?: ReactNode
  actions?: ReactNode
  /** Waiting on the buyer: draws an edge in the status color. */
  attention?: boolean
  /** Closed without a sale, such as an expired checkout: the name and amount dim. */
  muted?: boolean
  /** The order's items, listed behind a toggle. Pass them only when there are two or more. */
  items?: readonly OrderCardItem[]
  defaultExpanded?: boolean
}

export interface OrderCardsProps {
  /** Accessible name for the list, such as "My Orders". */
  label: string
  orders: readonly OrderCardData[]
  /** Toggle text for an order's items, such as "Show 3 Items" and "Hide Items". */
  toggle: { show: (count: number) => string; hide: string }
}

const toneStyle = (tone: StatusTone) => ({ '--order-card-tone': `var(--mantine-color-${statusToneColor[tone]}-text)` }) as CSSProperties

const has = (node: ReactNode) => node !== undefined && node !== null && node !== false && node !== ''

function Meta({ parts }: { parts?: readonly ReactNode[] }) {
  const shown = parts?.filter(has) ?? []
  return shown.length ? <span className="order-card-meta">{shown.map((part, index) => <span key={index}>{part}</span>)}</span> : null
}

/** Status as a dot and colored text; progress keeps a hollow dot like StatusBadge, so state is never color alone. */
export function OrderCardStatusText({ status, size = 'sm' }: { status: OrderCardStatus; size?: 'sm' | 'xs' }) {
  return (
    <span className="order-card-status" data-size={size}>
      <span className="order-card-state misebako-status-badge" data-tone={status.tone} style={toneStyle(status.tone)}>
        <span className="misebako-status-dot" aria-hidden="true" />
        {status.label}
      </span>
      {has(status.hint) && <span className="order-card-hint">{status.hint}</span>}
    </span>
  )
}

const title = (node: ReactNode) => typeof node === 'string' ? <span className="order-card-name">{node}</span> : node

export function OrderCards({ label, orders, toggle }: OrderCardsProps) {
  return (
    <ul className="order-cards" aria-label={label}>
      {orders.map(order => <OrderCard key={order.key} order={order} toggle={toggle} />)}
    </ul>
  )
}

function OrderCard({ order, toggle }: { order: OrderCardData; toggle: OrderCardsProps['toggle'] }) {
  const [expanded, setExpanded] = useState(order.defaultExpanded ?? false)
  const id = useId()
  const items = order.items?.length ? order.items : null
  return (
    <li className="order-card" data-attention={order.attention || undefined} data-muted={order.muted || undefined}
      style={order.attention ? { '--order-card-edge': `var(--mantine-color-${statusToneColor[order.status.tone]}-filled)` } as CSSProperties : undefined}>
      <div className="order-card-main">
        <div className="order-card-heading">
          {title(order.title)}
          {has(order.more) && <span className="order-card-more">{order.more}</span>}
        </div>
        <span className="order-card-amount">{order.amount}</span>
        <Meta parts={order.meta} />
        <div className="order-card-footer">
          <div className="order-card-status-block">
            <OrderCardStatusText status={order.status} />
            {order.note}
          </div>
          {has(order.actions) && <div className="order-card-actions">{order.actions}</div>}
        </div>
      </div>
      {items && <>
        <button type="button" className="order-card-toggle" aria-expanded={expanded} aria-controls={`${id}-items`}
          onClick={() => setExpanded(value => !value)}>
          <ChevronDown size={14} aria-hidden className="order-card-chevron" />
          {expanded ? toggle.hide : toggle.show(items.length)}
        </button>
        <ul id={`${id}-items`} className="order-card-items" hidden={!expanded}>
          {items.map(item => <li key={item.key} className="order-card-item">
            <div className="order-card-item-text">
              <div className="order-card-item-title">{title(item.title)}{item.badges}</div>
              <Meta parts={item.meta} />
              {item.status && <OrderCardStatusText status={item.status} size="xs" />}
              {item.note}
            </div>
            {has(item.amount) && <span className="order-card-item-amount">{item.amount}</span>}
            {has(item.action) && <div className="order-card-actions">{item.action}</div>}
          </li>)}
        </ul>
      </>}
    </li>
  )
}

export interface OrderTabItem {
  key: string
  label: ReactNode
  /** Shown beside the label when above zero, highlighted when `attention` is set. */
  count?: number
  attention?: boolean
  active: boolean
  /** A link tab, for filters kept in the URL. */
  href?: string
  /** A button tab, for filters kept in page state. */
  onSelect?: () => void
}

/** Status filter for an order list: an underlined row of tabs that scrolls sideways on phones. */
export function OrderTabs({ label, items, locale }: { label: string; items: readonly OrderTabItem[]; locale?: string }) {
  return (
    <nav aria-label={label} className="order-tabs">
      {items.map(item => {
        const content = <>
          <span>{item.label}</span>
          {item.count ? <span className="order-tab-count" data-attention={item.attention || undefined}>{item.count.toLocaleString(locale)}</span> : null}
        </>
        return item.href
          ? <a key={item.key} href={item.href} className="order-tab" aria-current={item.active ? 'page' : undefined}
              onClick={item.onSelect && navigate(item.onSelect)}>{content}</a>
          : <button key={item.key} type="button" className="order-tab" aria-pressed={item.active} onClick={item.onSelect}>{content}</button>
      })}
    </nav>
  )
}

/** A plain click runs `onSelect` (client navigation); a click meant for a new tab or window keeps the link's default. */
function navigate(onSelect: () => void) {
  return (event: MouseEvent) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    onSelect()
  }
}

export interface OrderPagerProps {
  label: string
  page: number
  totalPages: number
  /** Such as "Page 2 of 5". */
  pageLabel: (page: number, total: number) => string
  previous: string
  next: string
  href: (page: number) => string
  onSelect?: (page: number) => void
}

/** Previous and Next under an order list; nothing when everything fits on one page. */
export function OrderPager({ label, page, totalPages, pageLabel, previous, next, href, onSelect }: OrderPagerProps) {
  if (totalPages <= 1) return null
  const link = (target: number, text: string) => (
    <Button component="a" href={href(target)} variant="default" size="sm"
      onClick={onSelect && navigate(() => onSelect(target))}>{text}</Button>
  )
  return (
    <Group component="nav" aria-label={label} justify="space-between">
      <Text size="sm" c="dimmed" style={{ fontVariantNumeric: 'tabular-nums' }}>{pageLabel(page, totalPages)}</Text>
      <Group gap="xs">
        {page > 1 && link(page - 1, previous)}
        {page < totalPages && link(page + 1, next)}
      </Group>
    </Group>
  )
}
