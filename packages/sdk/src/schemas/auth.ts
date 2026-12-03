import { z } from 'zod'
import { resellerLocales } from './common.js'

export const resellerAuthSendCodeInputSchema = z.strictObject({
  resellerId: z.uuid(),
  email: z.email().max(254),
  botCheckToken: z.string().max(4096).optional(),
  locale: z.enum(resellerLocales).optional(),
  nextPath: z.string().min(1).max(256).optional(),
})
export type ResellerAuthSendCodeInput = z.infer<typeof resellerAuthSendCodeInputSchema>

export const resellerAuthSendCodeResponseSchema = z.discriminatedUnion('method', [
  z.object({
    ok: z.literal(true),
    method: z.literal('email'),
    expiresInSeconds: z.int(),
  }),
  z.object({
    ok: z.literal(true),
    method: z.literal('main_auth'),
    authorizeUrl: z.url(),
    expiresInSeconds: z.int(),
  }),
])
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

export const resellerAuthRememberResponseSchema = z.object({
  remembered: z.literal(true),
  expiresAt: z.iso.datetime(),
})
export type ResellerAuthRememberResponse = z.infer<typeof resellerAuthRememberResponseSchema>

export const resellerBuyerSessionItemSchema = z.object({
  id: z.uuid(),
  current: z.boolean(),
  createdAt: z.iso.datetime(),
  expiresAt: z.iso.datetime(),
})
export type ResellerBuyerSessionItem = z.infer<typeof resellerBuyerSessionItemSchema>

export const resellerPhoneChallengePurposes = ['bind', 'rebind_old', 'rebind_new'] as const
export type ResellerPhoneChallengePurpose = (typeof resellerPhoneChallengePurposes)[number]

export const resellerBuyerPhoneSummarySchema = z.object({
  verified: z.boolean(),
  mask: z.string().nullable(),
  callingCode: z.string().nullable(),
  verifiedAt: z.iso.datetime().nullable(),
  changedAt: z.iso.datetime().nullable().optional(),
})
export type ResellerBuyerPhoneSummary = z.infer<typeof resellerBuyerPhoneSummarySchema>

export const resellerBuyerDisplayProfileSchema = z.object({
  label: z.string(),
  customName: z.string().nullable(),
  initial: z.string(),
  hue: z.int().min(0).max(359),
  hash: z.string(),
})
export type ResellerBuyerDisplayProfile = z.infer<typeof resellerBuyerDisplayProfileSchema>

export const resellerBuyerProfileUpdateInputSchema = z.strictObject({
  name: z.string().trim().max(80).refine(
    value => !/[\u0000-\u001F\u007F]/.test(value),
    { message: 'invalid_name' },
  ),
})
export type ResellerBuyerProfileUpdateInput = z.infer<typeof resellerBuyerProfileUpdateInputSchema>

export const resellerBuyerProfileUpdateResponseSchema = z.object({
  profile: resellerBuyerDisplayProfileSchema,
  hasMainAccount: z.boolean(),
})
export type ResellerBuyerProfileUpdateResponse = z.infer<typeof resellerBuyerProfileUpdateResponseSchema>

export const resellerBuyerProfileResponseSchema = z.object({
  email: z.email(),
  profile: resellerBuyerDisplayProfileSchema.optional(),
  hasMainAccount: z.boolean(),
  mailboxVerified: z.boolean(),
  smsEnabled: z.boolean(),
  phone: resellerBuyerPhoneSummarySchema,
  walletAvailableMinor: z.string().regex(/^\d+$/).nullable(),
  currency: z.string().length(3),
  expiresAt: z.iso.datetime(),
  sessions: z.array(resellerBuyerSessionItemSchema),
})
export type ResellerBuyerProfileResponse = z.infer<typeof resellerBuyerProfileResponseSchema>

export const resellerPhoneConfigResponseSchema = z.object({
  enabled: z.boolean(),
  supportsAllCallingCodes: z.boolean(),
  supportedCallingCodes: z.array(z.string()),
  defaultCallingCode: z.string(),
  cooldownSeconds: z.int(),
  codeLength: z.int(),
  botCheckRequired: z.boolean(),
  phone: resellerBuyerPhoneSummarySchema,
})
export type ResellerPhoneConfigResponse = z.infer<typeof resellerPhoneConfigResponseSchema>

export const resellerPhoneSendInputSchema = z.strictObject({
  purpose: z.enum(resellerPhoneChallengePurposes),
  callingCode: z.string().trim().max(8).optional(),
  phoneNumber: z.string().trim().max(32).optional(),
  rebindTicket: z.string().trim().min(16).max(256).optional(),
  botCheckToken: z.string().trim().max(4096).optional(),
})
export type ResellerPhoneSendInput = z.infer<typeof resellerPhoneSendInputSchema>

export const resellerPhoneSendResponseSchema = z.object({
  challengeId: z.uuid(),
  purpose: z.enum(resellerPhoneChallengePurposes),
  phoneMask: z.string(),
  callingCode: z.string(),
  codeLength: z.int(),
  expiresAt: z.iso.datetime(),
  cooldownSeconds: z.int(),
})
export type ResellerPhoneSendResponse = z.infer<typeof resellerPhoneSendResponseSchema>

export const resellerPhoneVerifyInputSchema = z.strictObject({
  challengeId: z.uuid(),
  code: z.string().trim().regex(/^\d{4,8}$/),
  rebindTicket: z.string().trim().min(16).max(256).optional(),
})
export type ResellerPhoneVerifyInput = z.infer<typeof resellerPhoneVerifyInputSchema>

export const resellerPhoneVerifyResponseSchema = z.object({
  verified: z.literal(true),
  purpose: z.enum(resellerPhoneChallengePurposes),
  phoneMask: z.string(),
  callingCode: z.string(),
  verifiedAt: z.iso.datetime().optional(),
  rebindTicket: z.string().optional(),
  rebindTicketExpiresAt: z.iso.datetime().optional(),
})
export type ResellerPhoneVerifyResponse = z.infer<typeof resellerPhoneVerifyResponseSchema>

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
