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
  fulfillmentMode: z.enum(['REDEEM_CODE', 'DIRECT', 'MANUAL']).default('REDEEM_CODE'),
  external: z.boolean().default(false),
  policy: z.enum(resellerShortagePolicies).default('WAIT'),
  deadline: z.iso.datetime().nullable().default(null),
  cancelRequested: z.boolean().default(false),
  cartLabel: z.string().nullable().default(null),
  accountMask: z.string().nullable().default(null),
  promoCode: z.string().nullable().default(null),
  originalTotalMinor: z.string().regex(/^\d+$/).nullable().default(null),
  discountMinor: z.string().regex(/^\d+$/).nullable().default(null),
  partialRefundedMinor: z.string().regex(/^\d+$/).default('0'),
  partialRefundCount: z.int().min(0).default(0),
  needsInput: resellerOrderNeedsInputSchema.nullable().default(null),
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
