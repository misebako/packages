import { z } from 'zod'
import { resellerOrderStates, resellerShortagePolicies } from './common.js'

export const resellerOrderNeedsInputSchema = z.object({
  fieldKey: z.string(),
  hint: z.string(),
  reason: z.string().nullable(),
})
export type ResellerOrderNeedsInput = z.infer<typeof resellerOrderNeedsInputSchema>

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
})
export type ResellerOrderSummary = z.infer<typeof resellerOrderSummarySchema>

export const resellerBuyerOrdersResponseSchema = z.object({
  email: z.email(),
  walletAvailableMinor: z.string().regex(/^\d+$/).nullable(),
  currency: z.string().length(3),
  orders: z.array(resellerOrderSummarySchema),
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
  value: z.string().min(1).max(32768),
})
export type ResellerOrderCredentialInput = z.infer<typeof resellerOrderCredentialInputSchema>

export const resellerOrderMutationResponseSchema = z.object({
  order: resellerOrderSummarySchema,
})
export type ResellerOrderMutationResponse = z.infer<typeof resellerOrderMutationResponseSchema>
