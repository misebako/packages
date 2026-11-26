import { describe, expect, it } from 'vitest'
import {
  mailtoHref,
  parseSocialLinks,
  publicBotCheckSchema,
  resellerAuthLogoutInputSchema,
  resellerAuthLogoutResponseSchema,
  resellerBuyerProfileResponseSchema,
  resellerCatalogItemSchema,
  resellerCheckoutCreateInputSchema,
  resellerHelpDetailResponseSchema,
  resellerHelpListResponseSchema,
  resellerOrderSummarySchema,
  resellerPublicInfoSchema,
  resolvePublicBotCheck,
  socialLinksSchema,
} from '../src/schemas/index.js'

describe('@misebako/sdk schemas', () => {
  it('validates publicBotCheckSchema and resolvePublicBotCheck fallbacks', () => {
    expect(publicBotCheckSchema.parse({ enabled: false })).toEqual({ enabled: false })
    expect(
      publicBotCheckSchema.parse({
        enabled: true,
        provider: 'turnstile',
        siteKey: 'site-1',
        scenes: { login: true, signup: true, guest: true, payment: false },
      }),
    ).toMatchObject({ enabled: true, provider: 'turnstile', siteKey: 'site-1' })
    expect(
      publicBotCheckSchema.parse({
        enabled: true,
        provider: 'hcaptcha',
        siteKey: 'hc-1',
        scenes: { login: false, signup: false, guest: true, payment: true },
      }),
    ).toMatchObject({ enabled: true, provider: 'hcaptcha', siteKey: 'hc-1' })
    expect(
      publicBotCheckSchema.parse({
        enabled: true,
        provider: 'recaptcha',
        siteKey: 'rc-1',
        mode: 'v3',
        scenes: { login: true, signup: true, guest: true, payment: true },
      }),
    ).toMatchObject({ enabled: true, provider: 'recaptcha', mode: 'v3' })

    expect(resolvePublicBotCheck(null)).toEqual({ enabled: false })
    expect(resolvePublicBotCheck({ botCheckProvider: 'none', botCheckSiteKey: null })).toEqual({ enabled: false })
    expect(resolvePublicBotCheck({ botCheckProvider: 'hcaptcha', botCheckSiteKey: 'hc-key' })).toEqual({
      enabled: true,
      provider: 'hcaptcha',
      siteKey: 'hc-key',
      scenes: { login: true, signup: true, guest: true, payment: true },
    })
    expect(resolvePublicBotCheck({ botCheckProvider: 'recaptcha', botCheckSiteKey: 'rc-key' })).toEqual({
      enabled: true,
      provider: 'recaptcha',
      siteKey: 'rc-key',
      mode: 'v2',
      scenes: { login: true, signup: true, guest: true, payment: true },
    })
    const explicit = {
      enabled: true as const,
      provider: 'recaptcha' as const,
      siteKey: 'rc-v3',
      mode: 'v3' as const,
      scenes: { login: false, signup: false, guest: true, payment: false },
    }
    expect(
      resolvePublicBotCheck({ botCheckProvider: 'recaptcha', botCheckSiteKey: 'rc-v3', botCheck: explicit }),
    ).toEqual(explicit)
  })

  it('validates social links, formats mailto hrefs, and defaults reseller contact/affiliate fields', () => {
    const valid = {
      telegram: 'https://t.me/store_support',
      discord: 'https://discord.gg/abc-123',
      x: 'https://x.com/store_name',
      github: 'https://github.com/org/repo',
      youtube: 'https://www.youtube.com/@store',
    }
    expect(socialLinksSchema.parse(valid)).toEqual(valid)
    expect(parseSocialLinks(valid)).toEqual(valid)
    expect(parseSocialLinks({ telegram: 'http://t.me/insecure' })).toEqual({})
    expect(parseSocialLinks({ unknown: 'https://example.com' })).toEqual({})
    expect(socialLinksSchema.safeParse({ x: 'javascript:void(0)' }).success).toBe(false)
    expect(mailtoHref('support+help@example.com')).toBe('mailto:support%2Bhelp@example.com')

    const parsedDefault = resellerPublicInfoSchema.parse({
      id: '11111111-1111-4111-8111-111111111111',
      name: 'Noren Store',
      notice: null,
      domain: 'noren.example.com',
      currency: 'USD',
      displayRates: [],
      botCheckProvider: 'none',
      botCheckSiteKey: null,
      revision: 1,
    })
    expect(parsedDefault.supportEmail).toBeNull()
    expect(parsedDefault.socialLinks).toEqual({})
    expect(parsedDefault.affiliateEnabled).toBe(false)
  })

  it('defaults enriched catalog item fields, supports nullable dynamic pricing, and validates checkouts & orders', () => {
    const legacyItem = resellerCatalogItemSchema.parse({
      skuId: 'sku-1',
      productId: null,
      categorySlug: null,
      categoryName: null,
      title: 'Gift Card',
      description: 'Digital gift card',
      mediaUrls: [],
      retailUnitMinor: '1000',
      fulfillmentMode: 'REDEEM_CODE',
      inStock: true,
      availableCount: 5,
      allowBackorder: false,
      quoteForm: null,
    })
    expect(legacyItem).toMatchObject({
      productName: null,
      skuTitle: null,
      optionKey: null,
      variantRank: 0,
      featured: false,
      featuredRank: null,
      images: [],
      purchaseMode: 'REDEEM_CODE',
      pricingMode: 'FIXED',
      compareAtUnitMinor: null,
    })

    const dynamicItem = resellerCatalogItemSchema.parse({
      skuId: 'sku-dyn',
      productId: 'cloud-topup',
      productName: 'Cloud Top-Up',
      skuTitle: 'Direct',
      optionKey: 'standard',
      variantRank: 1,
      featured: true,
      featuredRank: 2,
      categorySlug: 'topup',
      categoryName: 'Top-Up',
      title: 'Cloud Top-Up - Direct',
      description: 'Dynamic quote top-up',
      mediaUrls: [],
      purchaseMode: 'PLUGIN',
      pricingMode: 'INPUT',
      retailUnitMinor: null,
      fulfillmentMode: 'DIRECT',
      inStock: true,
      availableCount: null,
      allowBackorder: false,
      quoteForm: [{ key: 'account', label: 'Account', type: 'text' }],
    })
    expect(dynamicItem.retailUnitMinor).toBeNull()
    expect(dynamicItem.purchaseMode).toBe('PLUGIN')
    expect(dynamicItem.pricingMode).toBe('INPUT')
    expect(dynamicItem.featured).toBe(true)
    expect(dynamicItem.featuredRank).toBe(2)

    expect(
      resellerCheckoutCreateInputSchema.safeParse({
        items: [
          { skuId: 'sku-1', quantity: 1 },
          { skuId: 'sku-dyn', quantity: 1, priceRequestId: 'pr-123' },
        ],
        policy: 'WAIT',
        promoCode: 'SAVE10',
        returnUrl: 'https://noren.example.com/orders',
      }).success,
    ).toBe(true)

    expect(
      resellerCheckoutCreateInputSchema.safeParse({
        items: [{ skuId: 'sku-dyn', quantity: 2, priceRequestId: 'pr-123' }],
        returnUrl: 'https://noren.example.com/orders',
      }).success,
    ).toBe(false)

    const defaultOrder = resellerOrderSummarySchema.parse({
      id: '11111111-1111-4111-8111-111111111111',
      skuId: 'sku-dyn',
      title: 'Cloud Top-Up',
      quantity: 1,
      totalMinor: '1500',
      currency: 'USD',
      status: 'WAITING',
      refundState: 'NONE',
      reason: null,
      createdAt: '2026-11-26T00:00:00.000Z',
      hasDelivery: false,
      fulfillmentMode: 'DIRECT',
      external: true,
      needsInput: { fieldKey: 'otp', hint: 'Enter 6-digit code', reason: null },
    })
    expect(defaultOrder.needsInput?.fieldKey).toBe('otp')
    expect(defaultOrder).toMatchObject({
      promoCode: null,
      originalTotalMinor: null,
      discountMinor: null,
      partialRefundedMinor: '0',
      partialRefundCount: 0,
    })

    const discountedOrder = resellerOrderSummarySchema.parse({
      id: '22222222-2222-4222-8222-222222222222',
      skuId: 'sku-1',
      title: 'Gift Card',
      quantity: 1,
      totalMinor: '900',
      currency: 'USD',
      status: 'DELIVERED',
      refundState: 'NONE',
      reason: null,
      createdAt: '2026-11-26T00:00:00.000Z',
      hasDelivery: true,
      promoCode: 'SAVE10',
      originalTotalMinor: '1000',
      discountMinor: '100',
      partialRefundedMinor: '250',
      partialRefundCount: 1,
    })
    expect(discountedOrder).toMatchObject({
      promoCode: 'SAVE10',
      originalTotalMinor: '1000',
      discountMinor: '100',
      partialRefundedMinor: '250',
      partialRefundCount: 1,
    })

    expect(resellerAuthLogoutInputSchema.parse({})).toEqual({ scope: 'current' })
    expect(resellerAuthLogoutResponseSchema.parse({ signedOut: false, revokedCount: 2 })).toEqual({
      signedOut: false,
      revokedCount: 2,
    })
    expect(
      resellerBuyerProfileResponseSchema.parse({
        email: 'buyer@example.com',
        hasMainAccount: true,
        walletAvailableMinor: '5000',
        currency: 'USD',
        expiresAt: '2026-12-26T00:00:00.000Z',
        sessions: [
          {
            id: '33333333-3333-4333-8333-333333333333',
            current: true,
            createdAt: '2026-11-26T00:00:00.000Z',
            expiresAt: '2026-12-26T00:00:00.000Z',
          },
        ],
      }).sessions[0]?.current,
    ).toBe(true)

    const helpList = resellerHelpListResponseSchema.parse({
      categories: [{ slug: 'getting-started', name: 'Getting Started', articleCount: 1 }],
      articles: [
        {
          slug: 'how-to-redeem',
          category: { slug: 'getting-started', name: 'Getting Started' },
          featuredRank: 1,
          updatedAt: '2026-11-26T00:00:00.000Z',
          locale: 'en-US',
          title: 'How to Redeem',
          summary: 'Step by step guide',
        },
      ],
    })
    expect(helpList.articles[0]?.slug).toBe('how-to-redeem')

    const helpDetail = resellerHelpDetailResponseSchema.parse({
      article: {
        ...helpList.articles[0]!,
        body: {
          type: 'doc',
          content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Redeem in settings.' }] }],
        },
      },
      related: [],
    })
    expect(helpDetail.article.body.type).toBe('doc')
  })
})
