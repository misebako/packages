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
  sms: z.boolean().optional(),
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

export const resellerPublicInfoSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  notice: z.string().nullable(),
  supportEmail: z.email().max(254).nullable().default(null),
  socialLinks: socialLinksSchema.default({}),
  hero: heroLocaleConfigSchema.nullable().default(null),
  domain: z.string(),
  currency: z.string().length(3),
  displayRates: z.array(resellerDisplayRateSchema),
  botCheckProvider: z.enum(botCheckProviders),
  botCheckSiteKey: z.string().nullable(),
  botCheck: publicBotCheckSchema.optional(),
  affiliateEnabled: z.boolean().default(false),
  revision: z.int(),
})
export type ResellerPublicInfo = z.infer<typeof resellerPublicInfoSchema>

/** Resolve normalized PublicBotCheck config from a reseller store's public metadata. */
export function resolvePublicBotCheck(
  store?: Pick<ResellerPublicInfo, 'botCheck' | 'botCheckProvider' | 'botCheckSiteKey'> | null,
): PublicBotCheck {
  if (store?.botCheck) return store.botCheck
  if (!store || store.botCheckProvider === 'none') {
    return { enabled: false }
  }
  const scenes: BotCheckScenes = { login: true, signup: true, guest: true, payment: true, sms: true }
  if (store.botCheckProvider === 'recaptcha') {
    return {
      enabled: true,
      provider: 'recaptcha',
      siteKey: store.botCheckSiteKey,
      mode: 'v2',
      scenes,
    }
  }
  return {
    enabled: true,
    provider: store.botCheckProvider,
    siteKey: store.botCheckSiteKey,
    scenes,
  }
}
