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

export const resellerOrderSummarySchema = z.object({
  id: z.uuid(),
  skuId: z.string(),
  title: z.string(),
  quantity: z.int(),
  totalMinor: z.string().regex(/^\d+$/),
  currency: z.string().length(3),
  status: z.enum(resellerOrderStates),
  refundState: z.string(),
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
  needsInput: resellerOrderNeedsInputSchema.nullable(),
  /** An optional replacement the supplier accepts while the order keeps processing; never set while `needsInput` is. */
  inputUpdate: resellerOrderInputUpdateSchema.optional(),
})
export type ResellerOrderSummary = z.infer<typeof resellerOrderSummarySchema>

export const resellerPendingCheckoutSchema = z.object({
  id: z.uuid(),
  state: z.enum(['OPEN', 'AWAITING_PAYMENT']),
  createdAt: z.iso.datetime(),
  totalMinor: z.string().regex(/^\d+$/),
  currency: z.string().length(3),
  items: z.array(z.object({ title: z.string(), quantity: z.int().positive() })).min(1),
  checkoutUrl: z.url({ protocol: /^https?$/ }),
})
export type ResellerPendingCheckout = z.infer<typeof resellerPendingCheckoutSchema>

export const resellerBuyerOrdersResponseSchema = z.object({
  email: z.email(),
  walletAvailableMinor: z.string().regex(/^\d+$/).nullable(),
  currency: z.string().length(3),
  orders: z.array(resellerOrderSummarySchema),
  pendingCheckouts: z.array(resellerPendingCheckoutSchema).optional(),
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

export const resellerOrderMutationResponseSchema = z.object({
  order: resellerOrderSummarySchema,
})
export type ResellerOrderMutationResponse = z.infer<typeof resellerOrderMutationResponseSchema>

const minorAmount = z.string().regex(/^\d+$/)
export const resellerOriginalRefundInputSchema = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('request'), amountMinor: z.string().regex(/^[1-9]\d{0,18}$/).optional(), previousCase: z.uuid().optional() }),
  z.strictObject({ action: z.literal('withdraw'), caseId: z.uuid() }),
])
export type ResellerOriginalRefundInput = z.infer<typeof resellerOriginalRefundInputSchema>

export const resellerOriginalRefundResponseSchema = z.object({
  details: z.object({
    state: z.enum(['AVAILABLE', 'PENDING', 'APPROVED', 'PROCESSING', 'SUCCEEDED', 'FAILED', 'REJECTED', 'WITHDRAWN']),
    caseId: z.uuid().optional(), closesOrder: z.boolean().optional(), currency: z.string().length(3), wireCurrency: z.string().length(3),
    available: minorAmount, principal: minorAmount, gross: minorAmount, paid: minorAmount, minimum: minorAmount.optional(),
    amount: minorAmount.optional(), wireAmount: minorAmount.optional(),
  }).nullable(),
})
export type ResellerOriginalRefundResponse = z.infer<typeof resellerOriginalRefundResponseSchema>
