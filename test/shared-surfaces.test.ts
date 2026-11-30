import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { HelpArticleCards, ProductCardPrice, StockBadge } from '../src/storefront/catalog.js'
import { CartRemoveButton } from '../src/checkout/cart.js'
import { navCurrent } from '../src/layout/store-chrome.js'
import { OrderTable } from '../src/orders/order-table.js'

describe('shared storefront surfaces', () => {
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

  it('colors stock badges by tone', () => {
    expect(StockBadge({ children: '3 Left' }).props.color).toBeUndefined()
    expect(StockBadge({ tone: 'unavailable', children: 'Sold Out' }).props.color).toBe('gray')
    expect(StockBadge({ tone: 'stale', children: 'Price Expired' }).props.color).toBe('orange')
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
    expect(remove.props.color).toBe('red')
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
    expect(serialized).toContain('Read Article')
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
})
