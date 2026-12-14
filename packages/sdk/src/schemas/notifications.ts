import { z } from 'zod'

/**
 * Emails a person can turn off. Anything not listed (sign-in codes, balance adjustments, withdrawals) is always
 * sent. The low-balance alert has its own threshold settings and is not a preference.
 */
export const notificationKeys = [
  'order_placed',
  'order_updates',
  'gift_card_redeemed',
  'member_level_upgraded',
  'api_access_approved',
  'guest_claimed',
] as const
export type NotificationKey = (typeof notificationKeys)[number]

/** The preferences a reseller storefront buyer can change: only their order emails. */
export const buyerNotificationKeys = ['order_placed', 'order_updates'] as const satisfies readonly NotificationKey[]
export type BuyerNotificationKey = (typeof buyerNotificationKeys)[number]

/** A missing key means the email is on. */
export const notificationPreferencesSchema = z.partialRecord(z.enum(notificationKeys), z.boolean())
export type NotificationPreferences = z.infer<typeof notificationPreferencesSchema>

export const notificationPreferenceUpdateInputSchema = z.strictObject({
  key: z.enum(notificationKeys),
  enabled: z.boolean(),
})
export type NotificationPreferenceUpdateInput = z.infer<typeof notificationPreferenceUpdateInputSchema>

export const notificationSettingsResponseSchema = z.object({
  /** Where these emails go. */
  email: z.email(),
  preferences: notificationPreferencesSchema,
  /** False while the store cannot send email; choices are still saved. */
  mailEnabled: z.boolean(),
})
export type NotificationSettingsResponse = z.infer<typeof notificationSettingsResponseSchema>

export const resellerBuyerNotificationSettingsResponseSchema = notificationSettingsResponseSchema.extend({
  preferences: z.partialRecord(z.enum(buyerNotificationKeys), z.boolean()),
})
export type ResellerBuyerNotificationSettingsResponse = z.infer<typeof resellerBuyerNotificationSettingsResponseSchema>

export const resellerBuyerNotificationUpdateInputSchema = z.strictObject({
  key: z.enum(buyerNotificationKeys),
  enabled: z.boolean(),
})
export type ResellerBuyerNotificationUpdateInput = z.infer<typeof resellerBuyerNotificationUpdateInputSchema>

/** Whether an email is on: preferences store opt-outs only. */
export function notificationEnabled(preferences: NotificationPreferences, key: NotificationKey): boolean {
  return preferences[key] !== false
}
