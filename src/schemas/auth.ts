import { z } from 'zod'
import { resellerLocales } from './common.js'

export const resellerAuthSendCodeInputSchema = z.strictObject({
  resellerId: z.uuid(),
  email: z.email().max(254),
  botCheckToken: z.string().max(4096).optional(),
  locale: z.enum(resellerLocales).optional(),
})
export type ResellerAuthSendCodeInput = z.infer<typeof resellerAuthSendCodeInputSchema>

export const resellerAuthSendCodeResponseSchema = z.object({
  ok: z.literal(true),
  expiresInSeconds: z.int(),
})
export type ResellerAuthSendCodeResponse = z.infer<typeof resellerAuthSendCodeResponseSchema>

export const resellerAuthVerifyCodeInputSchema = z.strictObject({
  resellerId: z.uuid(),
  email: z.email().max(254),
  code: z.string().regex(/^\d{6}$/),
})
export type ResellerAuthVerifyCodeInput = z.infer<typeof resellerAuthVerifyCodeInputSchema>

export const resellerAuthVerifyCodeResponseSchema = z.object({
  grant: z.string().min(16),
})
export type ResellerAuthVerifyCodeResponse = z.infer<typeof resellerAuthVerifyCodeResponseSchema>

export const resellerAuthExchangeInputSchema = z.strictObject({
  grant: z.string().min(16).max(512),
})
export type ResellerAuthExchangeInput = z.infer<typeof resellerAuthExchangeInputSchema>

export const resellerAuthSessionSchema = z.object({
  buyerToken: z.string(),
  email: z.email(),
  expiresAt: z.iso.datetime(),
})
export type ResellerAuthSession = z.infer<typeof resellerAuthSessionSchema>

export const resellerBuyerSessionItemSchema = z.object({
  id: z.uuid(),
  current: z.boolean(),
  createdAt: z.iso.datetime(),
  expiresAt: z.iso.datetime(),
})
export type ResellerBuyerSessionItem = z.infer<typeof resellerBuyerSessionItemSchema>

export const resellerBuyerProfileResponseSchema = z.object({
  email: z.email(),
  hasMainAccount: z.boolean(),
  walletAvailableMinor: z.string().regex(/^\d+$/).nullable(),
  currency: z.string().length(3),
  expiresAt: z.iso.datetime(),
  sessions: z.array(resellerBuyerSessionItemSchema),
})
export type ResellerBuyerProfileResponse = z.infer<typeof resellerBuyerProfileResponseSchema>

export const resellerAuthLogoutInputSchema = z.strictObject({
  scope: z.enum(['current', 'others', 'all', 'one']).default('current'),
  sessionId: z.uuid().optional(),
})
export type ResellerAuthLogoutInput = z.input<typeof resellerAuthLogoutInputSchema>

export const resellerAuthLogoutResponseSchema = z.object({
  signedOut: z.boolean(),
  revokedCount: z.int().min(0),
})
export type ResellerAuthLogoutResponse = z.infer<typeof resellerAuthLogoutResponseSchema>
