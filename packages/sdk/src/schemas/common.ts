import { z } from 'zod'
import {
  hasHeroLocaleContent,
  heroBulletSchema,
  heroConfigByLocaleSchema,
  heroLocaleConfigSchema,
  heroLocaleFallbacks,
  heroLocales,
  parseHeroConfigByLocale,
  pickHeroLocaleConfig,
  resolveHeroConfig,
  sanitizeHeroConfigByLocale,
  type HeroBullet,
  type HeroConfigByLocale,
  type HeroLocale,
  type HeroLocaleConfig,
} from '../core/hero.js'
import { roundingModes } from '../core/money.js'
import {
  hasStoreInfoPageContent,
  parseStoreFaqByLocale,
  parseStoreInfoPages,
  sanitizeStoreFaqByLocale,
  sanitizeStoreInfoPageByLocale,
  sanitizeStoreInfoPages,
  sectionsToRichText,
  storeFaqByLocaleSchema,
  storeFaqGroupSchema,
  storeFaqItemSchema,
  storeFaqLimits,
  storeInfoPageByLocaleSchema,
  storeInfoPageKinds,
  storeInfoPageLimits,
  storeInfoPageLocaleSchema,
  storeInfoPagesSchema,
  storePageLocales,
  type StoreFaqByLocale,
  type StoreFaqGroup,
  type StoreFaqItem,
  type StoreInfoPageByLocale,
  type StoreInfoPageKind,
  type StoreInfoPageLocale,
  type StoreInfoPages,
  type StorePageLocale,
} from '../core/store-pages.js'
import { richTextSchema } from '../core/rich-text.js'
import {
  mailtoHref,
  parseSocialLinks,
  socialLinksSchema,
  socialPlatformIds,
  socialPlatforms,
  type SocialLinks,
  type SocialPlatform,
} from '../core/social-links.js'
import { publicQuoteFieldSchema } from '../domain/quote-form.js'

export {
  hasStoreInfoPageContent,
  parseStoreFaqByLocale,
  parseStoreInfoPages,
  sanitizeStoreFaqByLocale,
  sanitizeStoreInfoPageByLocale,
  sanitizeStoreInfoPages,
  sectionsToRichText,
  storeFaqByLocaleSchema,
  storeFaqGroupSchema,
  storeFaqItemSchema,
  storeFaqLimits,
  storeInfoPageByLocaleSchema,
  storeInfoPageKinds,
  storeInfoPageLimits,
  storeInfoPageLocaleSchema,
  storeInfoPagesSchema,
  storePageLocales,
  type StoreFaqByLocale,
  type StoreFaqGroup,
  type StoreFaqItem,
  type StoreInfoPageByLocale,
  type StoreInfoPageKind,
  type StoreInfoPageLocale,
  type StoreInfoPages,
  type StorePageLocale,
}

export {
  hasHeroLocaleContent,
  heroBulletSchema,
  heroConfigByLocaleSchema,
  heroLocaleConfigSchema,
  heroLocaleFallbacks,
  heroLocales,
  mailtoHref,
  parseHeroConfigByLocale,
  parseSocialLinks,
  pickHeroLocaleConfig,
  resolveHeroConfig,
  sanitizeHeroConfigByLocale,
  socialLinksSchema,
  socialPlatformIds,
  socialPlatforms,
  type HeroBullet,
  type HeroConfigByLocale,
  type HeroLocale,
  type HeroLocaleConfig,
  type SocialLinks,
  type SocialPlatform,
}

export const storefrontScopes = ['ALL', 'MAIN_ONLY', 'RESELLER_ONLY'] as const
export type StorefrontScope = typeof storefrontScopes[number]

export const resellerLocales = ['en-US', 'zh-CN', 'zh-HK'] as const
export type ResellerLocale = typeof resellerLocales[number]

export const resellerOrderStates = ['PENDING', 'WAITING', 'DELIVERED', 'RELEASED', 'REFUNDED'] as const
export type ResellerOrderState = typeof resellerOrderStates[number]

export const resellerShortagePolicies = ['WAIT', 'REFUND'] as const
export type ResellerShortagePolicy = typeof resellerShortagePolicies[number]

export const resellerQuoteFieldSchema = publicQuoteFieldSchema
export type ResellerQuoteField = z.infer<typeof resellerQuoteFieldSchema>

export const resellerDisplayRateSchema = z.object({
  currency: z.string().length(3),
  source: z.string(),
  factorE8: z.string().regex(/^\d+$/),
  rounding: z.object({
    digits: z.int().min(0).max(8),
    mode: z.enum(roundingModes),
  }),
  expiresAt: z.iso.datetime(),
})
export type ResellerDisplayRate = z.infer<typeof resellerDisplayRateSchema>

export const botCheckProviders = ['none', 'turnstile', 'hcaptcha', 'recaptcha'] as const
export type BotCheckProvider = typeof botCheckProviders[number]

export const recaptchaModes = ['v2', 'v3'] as const
export type RecaptchaMode = typeof recaptchaModes[number]

export const botCheckSceneNames = ['login', 'signup', 'guest', 'payment', 'sms'] as const
export type BotCheckScene = typeof botCheckSceneNames[number]

export const botCheckScenesSchema = z.object({
  login: z.boolean(),
  signup: z.boolean(),
  guest: z.boolean(),
  payment: z.boolean(),
  sms: z.boolean(),
})
export type BotCheckScenes = z.infer<typeof botCheckScenesSchema>

export const publicBotCheckSchema = z.union([
  z.object({ enabled: z.literal(false) }),
  z.object({
    enabled: z.literal(true),
    provider: z.literal('turnstile'),
    siteKey: z.string().nullable(),
    scenes: botCheckScenesSchema,
  }),
  z.object({
    enabled: z.literal(true),
    provider: z.literal('hcaptcha'),
    siteKey: z.string().nullable(),
    scenes: botCheckScenesSchema,
  }),
  z.object({
    enabled: z.literal(true),
    provider: z.literal('recaptcha'),
    siteKey: z.string().nullable(),
    mode: z.enum(recaptchaModes),
    scenes: botCheckScenesSchema,
  }),
])
export type PublicBotCheck = z.infer<typeof publicBotCheckSchema>

export const resellerInfoPageSchema = z.strictObject({
  locale: z.enum(resellerLocales).optional(),
  title: z.string().trim().min(1).max(160).optional(),
  intro: z.string().trim().min(1).max(600).optional(),
  body: richTextSchema.optional(),
})
export type ResellerInfoPage = z.infer<typeof resellerInfoPageSchema>

export const resellerFaqItemSchema = z.strictObject({
  question: z.string().trim().min(1).max(240),
  answer: z.string().trim().min(1).max(2000),
})
export type ResellerFaqItem = z.infer<typeof resellerFaqItemSchema>

export const resellerFaqGroupSchema = z.strictObject({
  title: z.string().trim().min(1).max(120),
  items: z.array(resellerFaqItemSchema).max(30),
})
export type ResellerFaqGroup = z.infer<typeof resellerFaqGroupSchema>

export const resellerFaqSchema = z.strictObject({
  locale: z.enum(resellerLocales).optional(),
  groups: z.array(resellerFaqGroupSchema).max(12),
})
export type ResellerFaq = z.infer<typeof resellerFaqSchema>

/** Pick the first non-empty localized info page (About/Privacy) following the standard locale fallback order. */
export function pickInfoPageLocale(
  byLocale: Partial<Record<ResellerLocale, Omit<ResellerInfoPage, 'locale'>>> | null | undefined,
  locale: ResellerLocale,
): ResellerInfoPage | null {
  if (!byLocale) return null
  for (const tag of heroLocaleFallbacks(locale)) {
    const entry = byLocale[tag]
    if (entry && (entry.title || entry.intro || entry.body)) {
      return { ...entry, locale: tag }
    }
  }
  return null
}

/** Pick the first localized FAQ group list following the standard locale fallback order. */
export function pickFaqLocale(
  byLocale: Partial<Record<ResellerLocale, ResellerFaqGroup[]>> | null | undefined,
  locale: ResellerLocale,
): ResellerFaq | null {
  if (!byLocale) return null
  for (const tag of heroLocaleFallbacks(locale)) {
    if (Object.prototype.hasOwnProperty.call(byLocale, tag) && Array.isArray(byLocale[tag])) {
      return { groups: byLocale[tag]!, locale: tag }
    }
  }
  return null
}

export const resellerPublicInfoSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  notice: z.string().nullable(),
  supportEmail: z.email().max(254).nullable(),
  socialLinks: socialLinksSchema,
  hero: heroLocaleConfigSchema.nullable(),
  iconUrl: z.string().nullable().optional(),
  aboutPage: resellerInfoPageSchema.nullable().optional(),
  privacyPage: resellerInfoPageSchema.nullable().optional(),
  faq: resellerFaqSchema.nullable().optional(),
  domain: z.string(),
  currency: z.string().length(3),
  displayRates: z.array(resellerDisplayRateSchema),
  botCheck: publicBotCheckSchema,
  affiliateEnabled: z.boolean(),
  revision: z.int(),
})
export type ResellerPublicInfo = z.infer<typeof resellerPublicInfoSchema>
