import { z } from 'zod'
import { resellerOrderStates, resellerShortagePolicies } from './common.js'

export const resellerOrderNeedsInputSchema = z.object({
  fieldKey: z.string(),
  hint: z.string(),
  reason: z.string().nullable(),
  /** The supplier's name for the field, in the buyer's language, when it has one. */
  label: z.string().optional(),
})
export type ResellerOrderNeedsInput = z.infer<typeof resellerOrderNeedsInputSchema>

export const resellerOrderInputUpdateSchema = z.object({
  fieldKey: z.string(),
  /** Why the last replacement was rejected, or null when none was. */
  reason: z.string().nullable(),
  label: z.string().optional(),
  hint: z.string().optional(),
})
export type ResellerOrderInputUpdate = z.infer<typeof resellerOrderInputUpdateSchema>

/**
 * A step only the buyer can take while the supplier keeps processing, such as payment verification. Open `url` in a
 * new tab with no referrer or opener: it is the supplier's page and carries the buyer's credential in its fragment.
 * `label` (the button) and `hint` (what to do) are the supplier plugin's wording in the requested locale; show them
 * as plain text.
 */
export const resellerOrderBuyerActionSchema = z.object({
  url: z.string().max(1024).regex(/^https:\/\/[^/?#@\\\s]+\/[^?#\s]*(?:\?[^#\s]*)?#[^\s]{16,}$/),
  expiresAt: z.iso.datetime({ offset: true }).optional(),
  label: z.string().min(1).max(200),
  hint: z.string().min(1).max(200),
})
export type ResellerOrderBuyerAction = z.infer<typeof resellerOrderBuyerActionSchema>

export const resellerOrderSummarySchema = z.object({
  id: z.uuid(),
  orderId: z.uuid().optional(),
  skuId: z.string(),
  title: z.string(),
  quantity: z.int(),
  totalMinor: z.string().regex(/^\d+$/),
  currency: z.string().length(3),
  status: z.enum(resellerOrderStates),
  refundState: z.string(),
  refundUntil: z.iso.datetime().optional(),
  refundClosedAt: z.iso.datetime().optional(),
  reason: z.string().nullable(),
  createdAt: z.iso.datetime(),
  hasDelivery: z.boolean(),
  fulfillmentMode: z.enum(['REDEEM_CODE', 'DIRECT', 'MANUAL']),
  external: z.boolean(),
  policy: z.enum(resellerShortagePolicies),
  deadline: z.iso.datetime().nullable(),
  cancelRequested: z.boolean(),
  cartLabel: z.string().nullable(),
  accountMask: z.string().nullable(),
  promoCode: z.string().nullable(),
  originalTotalMinor: z.string().regex(/^\d+$/).nullable(),
  discountMinor: z.string().regex(/^\d+$/).nullable(),
  partialRefundedMinor: z.string().regex(/^\d+$/),
  partialRefundCount: z.int().min(0),
  /** Zero-based positions under Delivered Items that were refunded and no longer work. Absent from older hosts. */
  refundedItems: z.array(z.int().min(0)).optional(),
  needsInput: resellerOrderNeedsInputSchema.nullable(),
  /** An optional replacement the supplier accepts while the order keeps processing; never set while `needsInput` is. */
  inputUpdate: resellerOrderInputUpdateSchema.optional(),
  /**
   * A step the buyer must complete on the supplier's page. Absent from older hosts. One this SDK cannot read, such as
   * from a newer host, is dropped rather than failing the whole order.
   */
  buyerAction: resellerOrderBuyerActionSchema.optional().catch(undefined),
})
export type ResellerOrderSummary = z.infer<typeof resellerOrderSummarySchema>

const checkoutSummarySchema = z.object({
  id: z.uuid(),
  createdAt: z.iso.datetime(),
  totalMinor: z.string().regex(/^\d+$/),
  currency: z.string().length(3),
  items: z.array(z.object({ skuId: z.string().optional(), title: z.string(), quantity: z.int().positive() })).min(1),
})
export const resellerPendingCheckoutSchema = checkoutSummarySchema.extend({
  orderId: z.uuid().optional(),
  state: z.enum(['OPEN', 'AWAITING_PAYMENT']),
  checkoutUrl: z.url({ protocol: /^https?$/ }),
})
export type ResellerPendingCheckout = z.infer<typeof resellerPendingCheckoutSchema>

export const resellerRefundStatusSchema = z.enum(['PENDING', 'WALLET', 'ORIGINAL', 'MIXED'])
export type ResellerRefundStatus = z.infer<typeof resellerRefundStatusSchema>

export const resellerCheckoutRecordSchema = checkoutSummarySchema.extend({
  refundStatus: resellerRefundStatusSchema.optional(),
  orderId: z.uuid(),
  state: z.enum(['AWAITING_PAYMENT', 'EXPIRED', 'CANCELLED', 'FALLBACK_WALLET', 'RESELLER_SETTLE_FAILED']),
})
export type ResellerCheckoutRecord = z.infer<typeof resellerCheckoutRecordSchema>

export const resellerOrderGroupSchema = z.object({
  id: z.uuid(),
  createdAt: z.iso.datetime(),
  currency: z.string().length(3),
  totalMinor: z.string().regex(/^\d+$/),
  itemIds: z.array(z.uuid()).min(1),
})
export type ResellerOrderGroup = z.infer<typeof resellerOrderGroupSchema>

/**
 * My Orders tabs: every order, checkouts to pay, items waiting on the buyer, items in progress, and items by final
 * status. Hosts without `counts.actionRequired` do not know ACTION_REQUIRED.
 */
export const resellerOrderTabSchema = z.enum(['ALL', 'AWAITING', 'ACTION_REQUIRED', 'OPEN', 'DELIVERED', 'RELEASED', 'REFUNDED'])
export type ResellerOrderTab = z.infer<typeof resellerOrderTabSchema>
export const resellerOrderPageSize = 20

export const resellerBuyerOrdersResponseSchema = z.object({
  email: z.email(),
  walletAvailableMinor: z.string().regex(/^\d+$/).nullable(),
  currency: z.string().length(3),
  orders: z.array(resellerOrderSummarySchema),
  orderGroups: z.array(resellerOrderGroupSchema).optional(),
  pendingCheckouts: z.array(resellerPendingCheckoutSchema).optional(),
  checkoutHistory: z.array(resellerCheckoutRecordSchema).optional(),
  /** Set when the request asked for a page: which tab and page this is (a page past the end returns the last). */
  tab: resellerOrderTabSchema.optional(),
  page: z.int().positive().optional(),
  totalPages: z.int().positive().optional(),
  /** Orders on the To Pay, Action Required and Processing tabs. `actionRequired` is absent from older hosts. */
  counts: z.object({ awaiting: z.int().nonnegative(), actionRequired: z.int().nonnegative().optional(), open: z.int().nonnegative() }).optional(),
  /** The order that `order` named, when it is on this page. */
  linkedOrder: z.uuid().optional(),
  /** Set when a page was asked for with `q`: how many orders on the tab match it. */
  matches: z.int().nonnegative().optional(),
})
export type ResellerBuyerOrdersResponse = z.infer<typeof resellerBuyerOrdersResponseSchema>

export const resellerOrderDetailResponseSchema = z.object({
  order: resellerOrderSummarySchema,
  deliveries: z.array(z.string()).nullable(),
  walletAvailableMinor: z.string().regex(/^\d+$/).nullable(),
  currency: z.string().length(3),
})
export type ResellerOrderDetailResponse = z.infer<typeof resellerOrderDetailResponseSchema>

export const resellerOrderCredentialInputSchema = z.strictObject({
  fieldKey: z.string().min(1).max(32),
  value: z.string().min(1),
})
export type ResellerOrderCredentialInput = z.infer<typeof resellerOrderCredentialInputSchema>

/** Delivered item state for the refund picker. `unknown` means the supplier could not be asked. */
export const resellerRefundItemStateSchema = z.enum(['available', 'used', 'in_use', 'refund_pending', 'refunded', 'unknown'])
export type ResellerRefundItemState = z.infer<typeof resellerRefundItemStateSchema>

/** What the buyer can refund now: choose items, refund the whole item, or nothing (with the reason). */
export const resellerRefundOptionsResponseSchema = z.object({
  mode: z.enum(['items', 'order', 'none']),
  blocked: z.enum(['closed', 'pending', 'refunded', 'expired', 'unavailable']).optional(),
  currency: z.string().length(3),
  quantity: z.int().min(1),
  checked: z.boolean(),
  lastDeclined: z.boolean(),
  refundedMinor: z.string().regex(/^\d+$/),
  items: z.array(z.object({ index: z.int().min(0), state: resellerRefundItemStateSchema, amountMinor: z.string().regex(/^\d+$/) })),
})
export type ResellerRefundOptionsResponse = z.infer<typeof resellerRefundOptionsResponseSchema>

/** Refund request body: chosen item positions, or none to refund every item not refunded yet. */
export const resellerRefundInputSchema = z.strictObject({
  items: z.array(z.int().min(0).max(99)).min(1).max(100).refine(items => new Set(items).size === items.length, 'Duplicate items').optional(),
})
export type ResellerRefundInput = z.infer<typeof resellerRefundInputSchema>

export const resellerOrderMutationResponseSchema = z.object({
  order: resellerOrderSummarySchema,
})
export type ResellerOrderMutationResponse = z.infer<typeof resellerOrderMutationResponseSchema>

const minorAmount = z.string().regex(/^\d+$/)
const refundCurrency = z.string().regex(/^[A-Z]{3}$/)
export const resellerOriginalRefundInputSchema = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('request'), amountMinor: z.string().regex(/^[1-9]\d{0,18}$/).optional(), previousCase: z.uuid().optional() }),
  z.strictObject({ action: z.literal('withdraw'), caseId: z.uuid() }),
])
export type ResellerOriginalRefundInput = z.infer<typeof resellerOriginalRefundInputSchema>

export const resellerOriginalRefundResponseSchema = z.object({
  details: z.object({
    state: z.enum(['AVAILABLE', 'PENDING', 'APPROVED', 'PROCESSING', 'SUCCEEDED', 'FAILED', 'REJECTED', 'WITHDRAWN']),
    caseId: z.uuid().optional(), closesOrder: z.boolean().optional(), currency: refundCurrency, wireCurrency: refundCurrency,
    available: minorAmount, principal: minorAmount, gross: minorAmount, paid: minorAmount, minimum: minorAmount.optional(),
    amount: minorAmount.optional(), wireAmount: minorAmount.optional(),
  }).nullable(),
})
export type ResellerOriginalRefundResponse = z.infer<typeof resellerOriginalRefundResponseSchema>
