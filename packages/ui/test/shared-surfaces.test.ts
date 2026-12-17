import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MantineProvider } from '@mantine/core'
import { describe, expect, it } from 'vitest'
import { HelpArticleCards, ProductCardPrice, StockBadge } from '../src/storefront/catalog.js'
import { CartRemoveButton } from '../src/checkout/cart.js'
import { navCurrent } from '../src/layout/store-chrome.js'
import { AccountShell, accountNavCurrent } from '../src/layout/account-shell.js'
import { OrderTable } from '../src/orders/order-table.js'
import { OrderCards } from '../src/orders/order-cards.js'
import { liveBuyerAction, nextBuyerActionExpiry, orderItemDisplayState, orderRequiredAction, orderStateColor, orderSummaryState } from '../src/orders/order-status.js'
import { CheckoutLink } from '../src/orders/pending-checkout-table.js'
import { orderActionHint } from '../src/orders/order-action.js'

describe('shared storefront surfaces', () => {
  it('distinguishes buyer input and requests from waiting for stock', () => {
    const waiting = { status: 'WAITING', needsInput: { fieldKey: 'otp', hint: 'Code', reason: null } }
    expect(orderItemDisplayState(waiting)).toBe('ACTION_REQUIRED')
    expect(orderItemDisplayState({ ...waiting, needsInput: null })).toBe('WAITING')
    expect(orderItemDisplayState({ ...waiting, cancelRequested: true })).toBe('CANCEL_REQUESTED')
    expect(orderItemDisplayState({ ...waiting, cancelRequested: true, refundState: 'REQUESTED' })).toBe('REFUND_REQUESTED')
    expect(orderItemDisplayState({ ...waiting, status: 'DELIVERED', cancelRequested: true })).toBe('DELIVERED')
    expect(orderStateColor('ACTION_REQUIRED')).toBe('warning')
  })

  it('marks an order waiting on the buyer as Action Required, and only while the step can still help', () => {
    const now = Date.parse('2026-12-15T10:00:00Z')
    const url = 'https://supplier.example/verify#' + 'a'.repeat(32)
    const verify = { url, expiresAt: '2026-12-15T10:30:00Z', label: 'Verify', hint: 'Verify your payment on the supplier’s page.' }
    const pending = { status: 'PENDING', buyerAction: verify }
    expect(orderItemDisplayState(pending, now)).toBe('ACTION_REQUIRED')
    expect(orderRequiredAction(pending, now)).toEqual({ type: 'external', ...verify })
    // Expired at that moment, or with an unreadable time: the link is never shown.
    expect(orderItemDisplayState(pending, Date.parse(verify.expiresAt))).toBe('PENDING')
    expect(liveBuyerAction({ ...verify, expiresAt: 'soon' }, now)).toBeUndefined()
    expect(liveBuyerAction({ ...verify, expiresAt: undefined }, now)).toEqual({ ...verify, expiresAt: undefined })
    // A cancellation or refund request, or a finished order, is out of the buyer's hands.
    expect(orderItemDisplayState({ ...pending, cancelRequested: true }, now)).toBe('CANCEL_REQUESTED')
    expect(orderItemDisplayState({ ...pending, refundState: 'REQUESTED' }, now)).toBe('REFUND_REQUESTED')
    expect(orderRequiredAction({ ...pending, cancelRequested: true }, now)).toBeUndefined()
    expect(orderItemDisplayState({ ...pending, status: 'DELIVERED' }, now)).toBe('DELIVERED')
    // Required input wins: fulfillment is paused until it arrives. An optional replacement is not an action.
    expect(orderRequiredAction({ ...pending, needsInput: { fieldKey: 'otp', hint: '', reason: null } }, now)).toEqual({ type: 'input' })
    expect(orderItemDisplayState({ status: 'PENDING', inputUpdate: { fieldKey: 'token' } } as never, now)).toBe('PENDING')
    expect(nextBuyerActionExpiry([pending, { status: 'PENDING', buyerAction: { ...verify, expiresAt: '2026-12-15T10:10:00Z' } },
      { status: 'PENDING', buyerAction: { ...verify, expiresAt: '2026-12-15T09:00:00Z' } }, { status: 'WAITING' }], now))
      .toBe(Date.parse('2026-12-15T10:10:00Z'))
  })

  it('words a buyer step in the supplier plugin\'s words, and required input in the store\'s', () => {
    const url = 'https://supplier.example/verify#token-abcdefghijklmnop'
    const messages = { hint: { input: 'Update.' } } as never
    const step = orderRequiredAction({ status: 'PENDING', buyerAction: { url, label: 'Sign In', hint: 'Sign in on the supplier\'s page.' } })
    expect(step).toEqual({ type: 'external', url, label: 'Sign In', hint: 'Sign in on the supplier\'s page.' })
    expect(orderActionHint(step!, messages)).toBe('Sign in on the supplier\'s page.')
    expect(orderActionHint({ type: 'input' }, messages)).toBe('Update.')
  })

  it('describes a checkout link without lengthening its label', () => {
    const link = CheckoutLink({ href: '/checkout', children: 'Pay', description: 'Amount due: $9' })
    expect(link.props['aria-description']).toBe('Amount due: $9')
    expect(link.props.children).toBe('Pay')
  })

  it('keeps server-renderable modules free of a use client directive', () => {
    for (const file of ['storefront/catalog.js', 'checkout/cart.js', 'orders/order-table.js', 'layout/store-chrome.js', 'primitives/status-page.js']) {
      const code = readFileSync(resolve(import.meta.dirname, '..', 'dist', file), 'utf8')
      expect(code).not.toMatch(/^['"]use client['"]/)
      // Dot-style compound parts (Card.Section) break when a server component renders them.
      expect(code).not.toMatch(/_jsxs?\((Card|EmptyState|Grid|Table)\.[A-Z]/)
    }
  })

  it('marks the current nav link and its section', () => {
    expect(navCurrent('/', '/')).toBe('page')
    expect(navCurrent('/products', '/products')).toBe('page')
    expect(navCurrent('/products/abc', '/products')).toBe('location')
    expect(navCurrent('/help/faq', '/help')).toBe('location')
    expect(navCurrent('/about/team', '/about')).toBeUndefined()
    expect(navCurrent('/productsx', '/products')).toBeUndefined()
  })

  it('renders stock badges as status badges with a tone', () => {
    expect(StockBadge({ children: '3 Left' }).props.tone).toBe('success')
    expect(StockBadge({ tone: 'unavailable', children: 'Sold Out' }).props.tone).toBe('neutral')
    expect(StockBadge({ tone: 'stale', children: 'Price Expired' }).props.tone).toBe('warning')
  })

  it('reserves the price reference line so cards align', () => {
    const [, empty] = ProductCardPrice({ children: '$1', reference: null }).props.children
    expect(empty.props['aria-hidden']).toBe(true)
    expect(empty.props.children).toBe(' ')
    const [, filled] = ProductCardPrice({ children: '≈ ¥7', reference: '$1.00' }).props.children
    expect(filled.props['aria-hidden']).toBeUndefined()
    expect(filled.props.children).toBe('$1.00')
  })

  it('asks before removing configured cart items', () => {
    const plain = CartRemoveButton({ label: 'Remove: Item', onRemove: () => undefined })
    expect(plain.props['aria-label']).toBe('Remove: Item')
    const asking = CartRemoveButton({
      label: 'Remove: Item',
      onRemove: () => undefined,
      confirm: { confirming: true, onCancel: () => undefined, cancelLabel: 'Cancel', removeLabel: 'Remove', onConfirm: () => undefined },
    })
    const [cancel, remove] = asking.props.children
    expect(cancel.props.children).toBe('Cancel')
    expect(remove.props.color).toBe('danger')
  })

  it('renders help cards with encoded links and nothing for an empty list', () => {
    const labels = { featuredBadge: 'Featured', readMore: 'Read Article' }
    expect(HelpArticleCards({ articles: [], locale: 'en-US', labels })).toBeNull()
    const grid = HelpArticleCards({
      articles: [{ slug: 'a b', title: 'Guide', updatedAt: '2026-01-02T00:00:00Z', featuredRank: 1, category: { name: 'Basics' } }],
      locale: 'en-US',
      labels,
    })
    const serialized = JSON.stringify(grid)
    expect(serialized).toContain('/help/a%20b')
    expect(serialized).toContain('Featured')
    expect(serialized).not.toContain('Read Article')
  })

  it('names the order table and folds amount and status under the title on phones', () => {
    const table = OrderTable({
      label: 'My Orders',
      headers: { product: 'Product', amount: 'Amount', status: 'Status', actions: 'Actions' },
      rows: [{ key: '1', title: 'Item', compactSummary: '$1 / Delivered', amount: '$1', status: 'Delivered', action: 'View' }],
    })
    const serialized = JSON.stringify(table)
    expect(serialized).toContain('"aria-label":"My Orders"')
    expect(serialized).toContain('"hiddenFrom":"sm"')
  })

  it('keeps items in their order and allows unpaid and ungrouped history', () => {
    const table = OrderTable({
      label: 'My Orders',
      headers: { product: 'Product', amount: 'Amount', status: 'Status', actions: 'Actions' },
      groups: [
        { key: 'paid', heading: { title: 'Order #12345678', date: 'Dec 1', count: '2 Items', totalLabel: 'Total', total: '$9' },
          rows: ['A', 'B'].map(title => ({ key: title, title, amount: '$4.50', status: 'Delivered', action: 'View' })) },
        { key: 'expired', defaultExpanded: true, heading: { title: 'Order #87654321', date: 'Nov 30', totalLabel: 'Total', total: '$2' }, rows: [], empty: 'Expired' },
        { key: 'legacy', rows: [{ key: 'C', title: 'Unlinked Item', amount: '$1', status: 'Delivered', action: 'View' }] },
      ],
    })
    const markup = renderToStaticMarkup(createElement(MantineProvider, { children: table }))
    const sections = [...markup.matchAll(/<tbody\b[^>]*>([\s\S]*?)<\/tbody>/g)].map(match => match[1])
    expect(sections).toHaveLength(3)
    expect(sections[0]).toContain('scope="rowgroup"')
    expect(sections[0]).toMatch(/aria-label="Order #12345678" aria-expanded="false"/)
    expect(sections[0].match(/hidden=""/g)).toHaveLength(2)
    expect(sections[1]).toMatch(/aria-label="Order #87654321" aria-expanded="true"/)
    expect(sections[1]).toContain('Expired')
    expect(sections[2]).not.toContain('aria-expanded')
  })

  it('matches the account item a path belongs to, preferring the longest prefix', () => {
    const items = [
      { href: '/workspace' },
      { href: '/workspace/orders', match: ['/workspace/topups'] },
      { href: '/workspace/team' },
      { href: '/workspace/team/api-keys' },
    ]
    expect(accountNavCurrent('/workspace', items)).toEqual({ href: '/workspace', current: 'page' })
    expect(accountNavCurrent('/workspace/topups', items)).toEqual({ href: '/workspace/orders', current: 'location' })
    expect(accountNavCurrent('/workspace/team/history', items)).toEqual({ href: '/workspace/team', current: 'location' })
    expect(accountNavCurrent('/workspace/team/api-keys', items)).toEqual({ href: '/workspace/team/api-keys', current: 'page' })
    expect(accountNavCurrent('/workspaces', items)).toBeNull()
  })

  it('renders one labelled account navigation with grouped links', () => {
    const html = renderToStaticMarkup(createElement(MantineProvider, null, createElement(AccountShell, {
      navLabel: 'Account',
      groups: [
        { key: 'main', items: [{ href: '/workspace', label: 'Overview', current: 'page' }, { href: '/workspace/orders', label: 'My Orders', badge: 2 }] },
        { key: 'empty', label: 'Balance', items: [] },
        { key: 'account', label: 'Account', items: [{ href: '/account', label: 'Settings' }] },
      ],
    }, 'Body')))
    expect(html.match(/<nav /g)).toHaveLength(1)
    expect(html).toContain('aria-label="Account"')
    expect(html).toContain('<a href="/workspace" class="account-nav-link" aria-current="page">')
    expect(html).toContain('<span class="account-nav-badge">2</span>')
    expect(html).not.toContain('Balance')
    expect(html).toContain('role="group" aria-label="Account"')
  })

  it('shows each order on its card and lists items behind a toggle', () => {
    const toggle = { show: (count: number) => `Show ${count} Items`, hide: 'Hide Items' }
    const markup = renderToStaticMarkup(createElement(MantineProvider, null, createElement(OrderCards, {
      label: 'My Orders',
      toggle,
      orders: [
        { key: 'pay', title: 'Item A', amount: '$9', meta: ['Dec 1, 2:02 PM', '#12345678'],
          status: { tone: 'progress', label: 'Awaiting Payment', hint: 'Expires soon' }, actions: 'Pay', attention: true },
        { key: 'multi', title: 'Item B', more: '+ 1 more', amount: '$3', meta: ['Nov 30, 9:00 AM', '', '2 Items'],
          status: { tone: 'success', label: 'Delivered' }, items: [
            { key: 'B', title: 'Item B', amount: '$1', status: null, action: 'View' },
            { key: 'C', title: 'Item C', amount: '$2', status: { tone: 'warning', label: 'Action Needed' }, action: 'View' },
          ] },
        { key: 'expired', title: 'Item D', amount: '$2', meta: ['Nov 29'], status: { tone: 'neutral', label: 'Expired' }, muted: true },
      ],
    })))
    expect(markup).toContain('<ul class="order-cards" aria-label="My Orders">')
    expect(markup.match(/<li class="order-card"/g)).toHaveLength(3)
    expect(markup).toContain('data-attention="true"')
    expect(markup).toContain('data-muted="true"')
    expect(markup).toContain('Expires soon')
    // Facts sit side by side without separators, and empty ones are dropped.
    expect(markup).toContain('<span class="order-card-meta"><span>Nov 30, 9:00 AM</span><span>2 Items</span></span>')
    expect(markup).not.toContain('·')
    // Only the order with several items gets a toggle, closed until pressed.
    expect(markup.match(/aria-expanded=/g)).toHaveLength(1)
    const [, id] = markup.match(/aria-expanded="false" aria-controls="([^"]+)"/)!
    expect(markup).toContain(`id="${id}" class="order-card-items" hidden=""`)
    expect(markup).toContain('Show 2 Items')
    // An item repeats its status only when it differs from its order's.
    const items = markup.slice(markup.indexOf(`id="${id}"`))
    expect(items).toContain('Action Needed')
    expect(items.slice(0, items.indexOf('Item C'))).not.toContain('Delivered')
  })

  it('sums up an order from its items', () => {
    expect(orderSummaryState(['DELIVERED', 'ACTION_REQUIRED'])).toMatchObject({ state: 'ACTION_REQUIRED', delivered: 1, partial: false })
    expect(orderSummaryState(['REFUND_REQUESTED', 'PENDING', 'ACTION_REQUIRED']).state).toBe('ACTION_REQUIRED')
    expect(orderSummaryState(['DELIVERED', 'PENDING'])).toMatchObject({ state: 'PENDING', delivered: 1, total: 2, partial: true })
    expect(orderSummaryState(['DELIVERED', 'REFUNDED'])).toMatchObject({ state: 'DELIVERED', partial: false })
    expect(orderSummaryState(['RELEASED', 'REFUNDED']).state).toBe('REFUNDED')
    expect(orderSummaryState([]).state).toBeUndefined()
  })

})
