import { describe, expect, it } from 'vitest'
import { mergeCartLines, normalizeCartLines, parseLocalCart, serializeLocalCart } from '../src/domain/cart.js'
import { isConfigurableOffer, productPath, resolveDeliveryKind, resolveStockBadgeState } from '../src/domain/catalog-helpers.js'
import { canonicalUuid, idPrefix, isCheckoutAwaitingPayment, shortRef } from '../src/core/references.js'
import { activeSocialLinks } from '../src/core/social-links.js'

describe('shared cart helpers', () => {
  it('deduplicates, clamps, and caps cart lines', () => {
    const parsed = parseLocalCart(JSON.stringify([
      { skuId: ' sku-1 ', quantity: 2 },
      { skuId: 'sku-1', quantity: 3 },
      { skuId: '', quantity: 5 },
      { skuId: 'sku-2', quantity: 200 },
    ]))
    expect(parsed).toEqual([
      { skuId: 'sku-1', quantity: 5 },
      { skuId: 'sku-2', quantity: 100 },
    ])
    expect(serializeLocalCart(parsed)).toBe(JSON.stringify(parsed))
  })

  it('merges cart lines with max limit and reserved slot caps', () => {
    const first = mergeCartLines([], 'sku-1', 3, 5, 9)
    expect(first).toEqual({ lines: [{ skuId: 'sku-1', quantity: 3 }], added: 3 })
    const full = mergeCartLines(first.lines, 'sku-2', 1, 5, 9)
    expect(full.reason).toBe('full')
    const capped = mergeCartLines(first.lines, 'sku-1', 10, 5, 9)
    expect(capped).toEqual({ lines: [{ skuId: 'sku-1', quantity: 5 }], added: 2 })
    const atLimit = mergeCartLines(capped.lines, 'sku-1', 1, 5, 9)
    expect(atLimit.reason).toBe('limit')
  })

  it('returns empty array for malformed input', () => {
    expect(parseLocalCart('{bad')).toEqual([])
    expect(normalizeCartLines(null)).toEqual([])
  })
})

describe('shared references and social links', () => {
  it('formats short refs and parses id prefixes', () => {
    expect(shortRef('3f9a1c2b-1111-2222-3333-444455556666')).toBe('3F9A1C2B')
    expect(idPrefix('#3F9A1C2B')).toBe('3f9a1c2b')
    expect(idPrefix('P-3f9a1c2b')).toBe('3f9a1c2b')
    expect(idPrefix('not-an-id')).toBeNull()
    expect(isCheckoutAwaitingPayment({ state: 'OPEN' })).toBe(true)
    expect(isCheckoutAwaitingPayment({ state: 'AWAITING_PAYMENT' })).toBe(true)
    expect(isCheckoutAwaitingPayment({ state: 'EXPIRED' })).toBe(false)
  })

  it('reads UUIDs and their prefixes with or without hyphens', () => {
    const id = '3f9a1c2b-4e5d-4a6b-8c7d-0123456789ab'
    for (const pasted of [id, id.toUpperCase(), id.replace(/-/g, ''), id.replace(/-/g, '').toUpperCase(),
      ` ${id} `, `{${id}}`, `urn:uuid:${id}`, `#${id}`, `P-${id.replace(/-/g, '')}`]) {
      expect(canonicalUuid(pasted)).toBe(id)
      expect(idPrefix(pasted)).toBe(id)
    }
    expect(idPrefix('3F9A1C')).toBe('3f9a1c')
    expect(idPrefix('3f9a1c2b4e')).toBe('3f9a1c2b-4e')
    expect(idPrefix('3f9a1c2b-4e5d4a')).toBe('3f9a1c2b-4e5d-4a')
    expect(idPrefix('3f9a1c2b4e5d4a6b8c7d0123')).toBe('3f9a1c2b-4e5d-4a6b-8c7d-0123')
    expect(canonicalUuid('3f9a1c2b4e')).toBeNull()
    for (const rejected of ['3f9a1', 'abc-', '-abcdef', 'abc--def0', 'ghijklmn', `${id.replace(/-/g, '')}0`, 'not-an-id', '']) {
      expect(idPrefix(rejected)).toBeNull()
      expect(canonicalUuid(rejected)).toBeNull()
    }
  })

  it('lists active social links in canonical order', () => {
    expect(activeSocialLinks({ github: 'https://github.com/misebako', telegram: 'https://t.me/misebako' })).toEqual([
      { id: 'telegram', label: 'Telegram', href: 'https://t.me/misebako' },
      { id: 'github', label: 'GitHub', href: 'https://github.com/misebako' },
    ])
    expect(activeSocialLinks(null)).toEqual([])
  })
})

describe('shared catalog derivation helpers', () => {
  it('builds canonical product paths', () => {
    expect(productPath({ skuId: 'sku 1', productId: 'prod-1' })).toBe('/products/p/prod-1?sku=sku%201')
    expect(productPath({ skuId: 'sku-1', productId: 'prod-1' }, false)).toBe('/products/p/prod-1')
    expect(productPath({ skuId: 'sku-1', productId: null })).toBe('/products/sku-1')
  })

  it('resolves configurable status, delivery kind, and stock badge state', () => {
    expect(isConfigurableOffer({ pricingMode: 'INPUT', fulfillmentMode: 'REDEEM_CODE' })).toBe(true)
    expect(isConfigurableOffer({ pricingMode: 'FIXED', fulfillmentMode: 'DIRECT' })).toBe(true)
    expect(isConfigurableOffer({ pricingMode: 'FIXED', fulfillmentMode: 'REDEEM_CODE', quoteForm: [] })).toBe(false)

    expect(resolveDeliveryKind({ fulfillmentMode: 'REDEEM_CODE', availableCount: 0, allowBackorder: false })).toBeNull()
    expect(resolveDeliveryKind({ fulfillmentMode: 'MANUAL', availableCount: 5, allowBackorder: false })).toBe('manual')
    expect(resolveDeliveryKind({ fulfillmentMode: 'REDEEM_CODE', availableCount: 0, allowBackorder: true })).toBe('backorder')
    expect(resolveDeliveryKind({ fulfillmentMode: 'REDEEM_CODE', availableCount: null, allowBackorder: false })).toBe('supplier')
    expect(resolveDeliveryKind({ fulfillmentMode: 'REDEEM_CODE', availableCount: 3, allowBackorder: false })).toBe('instant')

    expect(resolveStockBadgeState({
      inStock: true,
      availableCount: 4,
      allowBackorder: false,
      fulfillmentMode: 'REDEEM_CODE',
    }, Date.now())).toEqual({ remaining: 4 })
  })
})
