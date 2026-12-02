export const CART_ITEM_LIMIT = 100

export interface CatalogVariantLike {
  skuId: string
  productId: string | null
  optionKey?: string | null
  variantRank?: number
  purchaseMode?: 'REDEEM_CODE' | 'PLUGIN'
  pricingMode?: 'FIXED' | 'INPUT'
  fulfillmentMode?: 'REDEEM_CODE' | 'DIRECT' | 'MANUAL'
  inStock: boolean
  availableCount: number | null
  allowBackorder: boolean
  merchantFixedPrice?: boolean
  priceUntil?: string | null
  priceUnavailable?: boolean
}

/** Check whether a fixed-price external SKU offer is expired or below cost floor. */
export function isOfferStale(
  item: Pick<CatalogVariantLike, 'pricingMode' | 'availableCount' | 'merchantFixedPrice' | 'priceUntil' | 'priceUnavailable'>,
  nowMs: number,
): boolean {
  if (item.priceUnavailable) return true
  if ((item.pricingMode ?? 'FIXED') !== 'FIXED') return false
  if (item.availableCount !== null) return false
  if (item.merchantFixedPrice) return false
  if (!item.priceUntil) return true
  const ts = Date.parse(item.priceUntil)
  return !Number.isFinite(ts) || ts <= nowMs
}

/** Determine whether a SKU currently has sellable availability. */
export function isOfferAvailable(
  item: Pick<CatalogVariantLike, 'inStock' | 'availableCount' | 'allowBackorder' | 'priceUnavailable'>,
): boolean {
  if (item.priceUnavailable) return false
  return item.allowBackorder || item.inStock || (item.availableCount !== null && item.availableCount > 0)
}

/** Maximum per-line order quantity supported by a SKU (`1` for form/plugin SKUs, up to 100 otherwise). */
export function getOfferQuantityLimit(
  item: Pick<CatalogVariantLike, 'purchaseMode' | 'inStock' | 'availableCount' | 'allowBackorder' | 'priceUnavailable'>,
): number {
  if (item.priceUnavailable) return 0
  if (item.purchaseMode === 'PLUGIN') {
    return isOfferAvailable(item) ? 1 : 0
  }
  if (item.allowBackorder) return CART_ITEM_LIMIT
  if (item.availableCount === null) return item.inStock ? CART_ITEM_LIMIT : 0
  return Math.max(0, Math.min(CART_ITEM_LIMIT, item.availableCount))
}

/** Sort variants within a product group by `(variantRank asc, catalogOrder asc)`. */
export function sortProductVariants<T extends Pick<CatalogVariantLike, 'skuId' | 'variantRank'>>(variants: readonly T[]): T[] {
  const indexMap = new Map(variants.map((item, index) => [item.skuId, index]))
  return [...variants].sort((a, b) => {
    const rankA = a.variantRank ?? 0
    const rankB = b.variantRank ?? 0
    if (rankA !== rankB) return rankA - rankB
    return (indexMap.get(a.skuId) ?? 0) - (indexMap.get(b.skuId) ?? 0)
  })
}

/**
 * Collapse SKUs sharing a `productId` into a single card per product, preferring available
 * variants -> `REDEEM_CODE` purchaseMode on equal rank -> lowest `variantRank`.
 */
export function collapseProductRepresentatives<T extends CatalogVariantLike>(items: readonly T[]): T[] {
  const indexMap = new Map(items.map((item, index) => [item.skuId, index]))
  const bestByProduct = new Map<string, T>()

  for (const item of items) {
    if (!item.productId) continue
    const prev = bestByProduct.get(item.productId)
    if (!prev) {
      bestByProduct.set(item.productId, item)
      continue
    }
    const prevAvail = isOfferAvailable(prev)
    const nextAvail = isOfferAvailable(item)
    if (nextAvail !== prevAvail) {
      if (nextAvail) bestByProduct.set(item.productId, item)
      continue
    }
    const prevOption = prev.optionKey ?? prev.skuId
    const nextOption = item.optionKey ?? item.skuId
    if (prevOption === nextOption && prev.purchaseMode !== item.purchaseMode) {
      if ((item.purchaseMode ?? 'REDEEM_CODE') === 'REDEEM_CODE') {
        bestByProduct.set(item.productId, item)
      }
      continue
    }
    const prevRank = prev.variantRank ?? 0
    const nextRank = item.variantRank ?? 0
    const prevIdx = indexMap.get(prev.skuId) ?? 0
    const nextIdx = indexMap.get(item.skuId) ?? 0
    if (nextRank < prevRank || (nextRank === prevRank && nextIdx < prevIdx)) {
      bestByProduct.set(item.productId, item)
    }
  }

  const emittedProducts = new Set<string>()
  const result: T[] = []
  for (const item of items) {
    if (!item.productId) {
      result.push(item)
      continue
    }
    if (emittedProducts.has(item.productId)) continue
    emittedProducts.add(item.productId)
    const chosen = bestByProduct.get(item.productId)
    if (chosen) result.push(chosen)
  }
  return result
}

/** Split product variants into top-level option buttons and purchase-mode buttons for the active option. */
export function splitVariantOptionsAndModes<
  T extends Pick<CatalogVariantLike, 'skuId' | 'optionKey' | 'purchaseMode' | 'variantRank'>,
>(variants: readonly T[], activeOptionKey: string): { options: T[]; modes: T[] } {
  const sorted = sortProductVariants(variants)
  const optionsMap = new Map<string, T>()
  for (const variant of sorted) {
    const key = variant.optionKey ?? variant.skuId
    const prev = optionsMap.get(key)
    if (!prev || ((prev.purchaseMode ?? 'REDEEM_CODE') !== 'REDEEM_CODE' && (variant.purchaseMode ?? 'REDEEM_CODE') === 'REDEEM_CODE')) {
      optionsMap.set(key, variant)
    }
  }
  const modes = sorted.filter(variant => (variant.optionKey ?? variant.skuId) === activeOptionKey)
  return {
    options: [...optionsMap.values()],
    modes,
  }
}

/** Build the canonical storefront path for a product variant or standalone SKU. */
export function productPath(item: { skuId: string; productId?: string | null }, selected = true): string {
  if (item.productId) {
    return `/products/p/${encodeURIComponent(item.productId)}${selected ? `?sku=${encodeURIComponent(item.skuId)}` : ''}`
  }
  return `/products/${encodeURIComponent(item.skuId)}`
}

/** True when an offer requires dynamic configuration / quote inputs or direct delivery details before checkout. */
export function isConfigurableOffer(
  item: Pick<CatalogVariantLike, 'pricingMode' | 'fulfillmentMode'> & { quoteForm?: readonly unknown[] | null },
): boolean {
  return Boolean((item.quoteForm && item.quoteForm.length > 0) || item.pricingMode === 'INPUT' || item.fulfillmentMode === 'DIRECT')
}

export type OfferDeliveryKind = 'instant' | 'manual' | 'supplier' | 'backorder'

/**
 * How the buyer receives the item.
 * Returns `null` when it is sold out with no backorder (nothing will be delivered).
 */
export function resolveDeliveryKind(
  item: Pick<CatalogVariantLike, 'fulfillmentMode' | 'availableCount' | 'allowBackorder'>,
): OfferDeliveryKind | null {
  if (item.availableCount === 0 && !item.allowBackorder) return null
  if (item.fulfillmentMode === 'MANUAL') return 'manual'
  if (item.availableCount === 0 && item.allowBackorder) return 'backorder'
  if (item.availableCount === null) return 'supplier'
  return 'instant'
}

export type OfferStockBadgeState =
  | 'stalePriceLabel'
  | 'outOfStock'
  | 'manual'
  | 'backorder'
  | 'inStock'
  | { remaining: number }

export function resolveStockBadgeState(
  item: Pick<
    CatalogVariantLike,
    'inStock' | 'availableCount' | 'allowBackorder' | 'pricingMode' | 'merchantFixedPrice' | 'priceUntil' | 'priceUnavailable' | 'fulfillmentMode'
  >,
  nowMs: number | null,
): OfferStockBadgeState {
  if (item.priceUnavailable || (nowMs !== null && isOfferStale(item, nowMs))) return 'stalePriceLabel'
  if (!isOfferAvailable(item)) return 'outOfStock'
  if (item.fulfillmentMode === 'MANUAL') return 'manual'
  if (item.availableCount !== null && item.availableCount > 0) return { remaining: item.availableCount }
  if (item.allowBackorder) return 'backorder'
  return 'inStock'
}
