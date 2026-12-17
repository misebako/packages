import { z } from 'zod'
import { resellerLocales } from './common.js'

/**
 * What lowered a checkout line's price, in the order the pricing layers apply:
 * product promotion, wholesale tier, member discount, exclusive account price, promo code,
 * then `other` for any remainder no layer claims.
 */
export const checkoutDiscountKinds = ['sale', 'wholesale', 'member', 'account', 'promo', 'other'] as const
export type CheckoutDiscountKind = typeof checkoutDiscountKinds[number]

/** One discount actually applied at checkout. `code` names the promo code for `promo` rows. */
export const checkoutDiscountSchema = z.object({
  kind: z.enum(checkoutDiscountKinds),
  amountMinor: z.string().regex(/^\d+$/),
  code: z.string().optional(),
})
export type CheckoutDiscount = z.infer<typeof checkoutDiscountSchema>

export const resellerPriceRequestCreateInputSchema = z.strictObject({
  skuId: z.string().min(1).max(128),
  inputs: z.record(z.string(), z.string()),
  locale: z.enum(resellerLocales).optional(),
  promoCode: z.string().trim().min(1).max(48).optional(),
})
export type ResellerPriceRequestCreateInput = z.infer<typeof resellerPriceRequestCreateInputSchema>

export const resellerPriceRequestCreateResponseSchema = z.object({
  id: z.string(),
  expiresAt: z.iso.datetime(),
})
export type ResellerPriceRequestCreateResponse = z.infer<typeof resellerPriceRequestCreateResponseSchema>

export const resellerQuotedSnapshotSchema = z.object({
  id: z.string(),
  priceRequestId: z.string(),
  skuId: z.string(),
  title: z.string(),
  quantity: z.literal(1),
  unitMinor: z.string().regex(/^\d+$/),
  total: z.string().regex(/^\d+$/),
  originalTotalMinor: z.string().regex(/^\d+$/).optional(),
  promoCode: z.string().optional(),
  savingsMinor: z.string().regex(/^\d+$/).optional(),
  currency: z.string().length(3),
  expiresAt: z.iso.datetime(),
  fulfillmentMode: z.enum(['REDEEM_CODE', 'DIRECT', 'MANUAL']),
  cartLabel: z.string().nullable().default(null),
  accountMask: z.string().nullable().default(null),
  eligibilitySummary: z.string().nullable().default(null),
  available: z.boolean().default(true),
})
export type ResellerQuotedSnapshot = z.infer<typeof resellerQuotedSnapshotSchema>

export const resellerPriceRequestStatusResponseSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('pending') }),
  z.object({ status: z.literal('expired') }),
  z.object({ status: z.literal('declined'), code: z.string().optional() }),
  z.object({ status: z.literal('quoted'), quote: resellerQuotedSnapshotSchema }),
])
export type ResellerPriceRequestStatusResponse = z.infer<typeof resellerPriceRequestStatusResponseSchema>

export const resellerConfiguredCartResponseSchema = z.object({
  items: z.array(resellerQuotedSnapshotSchema),
})
export type ResellerConfiguredCartResponse = z.infer<typeof resellerConfiguredCartResponseSchema>

export const resellerConfiguredCartEditInputSchema = z.strictObject({
  priceRequestId: z.string().min(1).max(128),
  save: z.boolean(),
  replacePriceRequestId: z.string().min(1).max(128).optional(),
})
export type ResellerConfiguredCartEditInput = z.infer<typeof resellerConfiguredCartEditInputSchema>

export const resellerCheckoutLineInputSchema = z
  .strictObject({
    skuId: z.string().min(1).max(128),
    quantity: z.int().min(1).max(100),
    priceRequestId: z.string().min(1).max(128).optional(),
  })
  .refine(line => !line.priceRequestId || line.quantity === 1, {
    message: 'Configured priceRequestId line must have quantity 1',
  })
export type ResellerCheckoutLineInput = z.infer<typeof resellerCheckoutLineInputSchema>

export const resellerCheckoutCreateInputSchema = z.strictObject({
  items: z.array(resellerCheckoutLineInputSchema).min(1).max(10),
  email: z.email().max(254).optional(),
  buyerToken: z.string().min(10).max(512).optional(),
  promoCode: z.string().trim().min(1).max(48).optional(),
  referralCode: z.string().trim().min(1).max(64).optional(),
  locale: z.enum(resellerLocales).optional(),
  currency: z.string().regex(/^[A-Z]{3}$/).optional(),
  returnUrl: z.url(),
})
export type ResellerCheckoutCreateInput = z.infer<typeof resellerCheckoutCreateInputSchema>

export const resellerCheckoutCreateResponseSchema = z.object({
  checkoutToken: z.string(),
  checkoutUrl: z.url(),
  expiresAt: z.iso.datetime(),
})
export type ResellerCheckoutCreateResponse = z.infer<typeof resellerCheckoutCreateResponseSchema>

export const resellerPromoPreviewInputSchema = z.strictObject({
  items: z.array(resellerCheckoutLineInputSchema).min(1).max(10),
  promoCode: z.string().trim().min(1).max(48),
  email: z.email().max(254).optional(),
  buyerToken: z.string().min(10).max(512).optional(),
})
export type ResellerPromoPreviewInput = z.infer<typeof resellerPromoPreviewInputSchema>

export const resellerPromoPreviewResponseSchema = z.object({
  promoCode: z.string(),
  discountMinor: z.string().regex(/^\d+$/),
  totalMinor: z.string().regex(/^\d+$/),
  originalTotalMinor: z.string().regex(/^\d+$/),
  currency: z.string().length(3),
  affiliateCode: z.string().nullable().default(null),
})
export type ResellerPromoPreviewResponse = z.infer<typeof resellerPromoPreviewResponseSchema>
