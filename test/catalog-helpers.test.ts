import { describe, expect, it } from 'vitest'
import {
  collapseProductRepresentatives,
  getOfferQuantityLimit,
  isOfferAvailable,
  isOfferStale,
  splitVariantOptionsAndModes,
  type CatalogVariantLike,
} from '../src/domain/catalog-helpers.js'

function makeVariant(overrides: Partial<CatalogVariantLike> = {}): CatalogVariantLike {
  return {
    skuId: 'sku-1',
    productId: 'prod-1',
    optionKey: 'opt-1',
    variantRank: 0,
    purchaseMode: 'REDEEM_CODE',
    pricingMode: 'FIXED',
    fulfillmentMode: 'REDEEM_CODE',
    inStock: true,
    availableCount: 5,
    allowBackorder: false,
    merchantFixedPrice: true,
    priceUntil: null,
    priceUnavailable: false,
    ...overrides,
  }
}

describe('@misebako/sdk catalog-helpers', () => {
  it('computes staleness, availability, and quantity limits matching main storefront', () => {
    const now = 1_700_000_000_000
    expect(isOfferStale(makeVariant({ availableCount: null, merchantFixedPrice: false, priceUntil: null }), now)).toBe(true)
    expect(isOfferStale(makeVariant({ availableCount: null, merchantFixedPrice: false, priceUntil: new Date(now + 60_000).toISOString() }), now)).toBe(false)
    expect(isOfferStale(makeVariant({ pricingMode: 'INPUT', availableCount: null, merchantFixedPrice: false, priceUntil: null }), now)).toBe(false)
    expect(isOfferStale(makeVariant({ priceUnavailable: true }), now)).toBe(true)

    expect(isOfferAvailable(makeVariant({ inStock: false, availableCount: 0, allowBackorder: false }))).toBe(false)
    expect(isOfferAvailable(makeVariant({ inStock: false, availableCount: 0, allowBackorder: true }))).toBe(true)
    expect(isOfferAvailable(makeVariant({ priceUnavailable: true }))).toBe(false)

    expect(getOfferQuantityLimit(makeVariant({ purchaseMode: 'PLUGIN', availableCount: null, inStock: true }))).toBe(1)
    expect(getOfferQuantityLimit(makeVariant({ purchaseMode: 'REDEEM_CODE', availableCount: 7 }))).toBe(7)
    expect(getOfferQuantityLimit(makeVariant({ purchaseMode: 'REDEEM_CODE', availableCount: null, inStock: true }))).toBe(100)
  })

  it('collapses product representatives and splits variant options & modes', () => {
    const items = [
      makeVariant({ skuId: 'p1-plug-opt1', productId: 'prod-1', optionKey: '1m', variantRank: 0, purchaseMode: 'PLUGIN' }),
      makeVariant({ skuId: 'p1-code-opt1', productId: 'prod-1', optionKey: '1m', variantRank: 0, purchaseMode: 'REDEEM_CODE' }),
      makeVariant({ skuId: 'p1-code-opt2', productId: 'prod-1', optionKey: '3m', variantRank: 1, purchaseMode: 'REDEEM_CODE' }),
      makeVariant({ skuId: 'standalone', productId: null, optionKey: null, variantRank: 0 }),
    ]

    const reps = collapseProductRepresentatives(items)
    expect(reps.map(r => r.skuId)).toEqual(['p1-code-opt1', 'standalone'])

    const { options, modes } = splitVariantOptionsAndModes(items.slice(0, 3), '1m')
    expect(options.map(o => o.skuId)).toEqual(['p1-code-opt1', 'p1-code-opt2'])
    expect(modes.map(m => m.skuId)).toEqual(['p1-plug-opt1', 'p1-code-opt1'])
  })
})
