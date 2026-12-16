import { describe, expect, it } from 'vitest'
import {
  heroConfigByLocaleSchema,
  heroLocaleConfigSchema,
  mailtoHref,
  notificationEnabled,
  notificationPreferencesSchema,
  notificationPreferenceUpdateInputSchema,
  parseHeroConfigByLocale,
  parseSocialLinks,
  pickFaqLocale,
  pickInfoPageLocale,
  publicBotCheckSchema,
  resellerAuthLogoutInputSchema,
  resellerAuthLogoutResponseSchema,
  resellerAuthSendCodeInputSchema,
  resellerAuthSendCodeResponseSchema,
  resellerBuyerProfileResponseSchema,
  resellerBuyerProfileUpdateInputSchema,
  resellerBuyerProfileUpdateResponseSchema,
  resellerBuyerNotificationUpdateInputSchema,
  resellerBuyerOrdersResponseSchema,
  resellerCatalogItemSchema,
  resellerCheckoutCreateInputSchema,
  resellerFaqSchema,
  resellerHelpDetailResponseSchema,
  resellerHelpListResponseSchema,
  resellerInfoPageSchema,
  resellerOrderSummarySchema,
  resellerOriginalRefundResponseSchema,
  resellerPublicInfoSchema,
  resolveHeroConfig,
  sanitizeHeroConfigByLocale,
  socialLinksSchema,
} from '../src/schemas/index.js'

describe('@misebako/sdk schemas', () => {
  it('treats a missing notification preference as on and lets buyers change only order emails', () => {
    const preferences = notificationPreferencesSchema.parse({ order_updates: false })
    expect(notificationEnabled(preferences, 'order_updates')).toBe(false)
    expect(notificationEnabled(preferences, 'order_placed')).toBe(true)
    expect(notificationPreferencesSchema.safeParse({ wallet_adjusted: false }).success).toBe(false)
    expect(notificationPreferenceUpdateInputSchema.safeParse({ key: 'guest_claimed', enabled: false }).success).toBe(true)
    expect(resellerBuyerNotificationUpdateInputSchema.safeParse({ key: 'guest_claimed', enabled: false }).success).toBe(false)
    expect(resellerBuyerNotificationUpdateInputSchema.safeParse({ key: 'order_placed', enabled: true, extra: 1 }).success).toBe(false)
  })

  it('validates both currencies before a client formats a refund', () => {
    const details = { state: 'AVAILABLE', currency: 'USD', wireCurrency: 'EUR', available: '50', principal: '50', gross: '40', paid: '0' }
    expect(resellerOriginalRefundResponseSchema.safeParse({ details }).success).toBe(true)
    for (const key of ['currency', 'wireCurrency']) {
      expect(resellerOriginalRefundResponseSchema.safeParse({ details: { ...details, [key]: '0!?' } }).success).toBe(false)
    }
  })

  it('reads legacy order lists and validates resumable checkout links', () => {
    const orders = { email: 'buyer@example.com', walletAvailableMinor: null, currency: 'USD', orders: [] }
    expect(resellerBuyerOrdersResponseSchema.parse(orders)).toEqual(orders)
    const checkout = {
      id: '550e8400-e29b-41d4-a716-446655440000', state: 'AWAITING_PAYMENT', createdAt: '2026-01-01T00:00:00Z',
      totalMinor: '3000', currency: 'USD', items: [{ title: 'Voucher', quantity: 1 }], checkoutUrl: 'https://store.example/c/token',
    }
    expect(resellerBuyerOrdersResponseSchema.parse({ ...orders, pendingCheckouts: [checkout] }).pendingCheckouts).toEqual([checkout])
    const orderId = '11111111-1111-4111-8111-111111111111'
    const { checkoutUrl, ...summary } = checkout
    const closed = { ...summary, orderId, state: 'EXPIRED' }
    const settleFailed = { ...summary, orderId, state: 'RESELLER_SETTLE_FAILED' }
    expect(resellerBuyerOrdersResponseSchema.parse({ ...orders, checkoutHistory: [{ ...closed, checkoutUrl }, settleFailed] }).checkoutHistory).toEqual([closed, settleFailed])
    expect(resellerBuyerOrdersResponseSchema.safeParse({ ...orders, pendingCheckouts: [{ ...closed, checkoutUrl }] }).success).toBe(false)
    const group = { id: orderId, createdAt: checkout.createdAt, totalMinor: '3000', currency: 'USD', itemIds: [checkout.id] }
    const grouped = { ...orders, orderGroups: [group], pendingCheckouts: [{ ...checkout, orderId, items: [{ ...checkout.items[0], skuId: 'voucher' }] }] }
    expect(resellerBuyerOrdersResponseSchema.parse(grouped)).toEqual(grouped)
    for (const checkoutUrl of ['http://localhost:3000/c/token', 'https://192.0.2.1/c/token', 'http://[::1]:3000/c/token']) {
      const localCheckout = { ...checkout, checkoutUrl }
      expect(resellerBuyerOrdersResponseSchema.parse({ ...orders, pendingCheckouts: [localCheckout] }).pendingCheckouts).toEqual([localCheckout])
    }
    expect(resellerBuyerOrdersResponseSchema.safeParse({ ...orders, pendingCheckouts: [{ ...checkout, checkoutUrl: 'javascript:void(0)' }] }).success).toBe(false)
  })
  it('validates publicBotCheckSchema across providers', () => {
    expect(publicBotCheckSchema.parse({ enabled: false })).toEqual({ enabled: false })
    expect(
      publicBotCheckSchema.parse({
        enabled: true,
        provider: 'turnstile',
        siteKey: 'site-1',
        scenes: { login: true, signup: true, guest: true, payment: false, sms: true },
      }),
    ).toMatchObject({ enabled: true, provider: 'turnstile', siteKey: 'site-1' })
    expect(
      publicBotCheckSchema.parse({
        enabled: true,
        provider: 'hcaptcha',
        siteKey: 'hc-1',
        scenes: { login: false, signup: false, guest: true, payment: true, sms: false },
      }),
    ).toMatchObject({ enabled: true, provider: 'hcaptcha', siteKey: 'hc-1' })
    expect(
      publicBotCheckSchema.parse({
        enabled: true,
        provider: 'recaptcha',
        siteKey: 'rc-1',
        mode: 'v3',
        scenes: { login: true, signup: true, guest: true, payment: true, sms: true },
      }),
    ).toMatchObject({ enabled: true, provider: 'recaptcha', mode: 'v3' })
  })

  it('validates social links, formats mailto hrefs, and validates reseller public info', () => {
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

    const parsedInfo = resellerPublicInfoSchema.parse({
      id: '11111111-1111-4111-8111-111111111111',
      name: 'Noren Store',
      notice: null,
      supportEmail: null,
      socialLinks: {},
      hero: null,
      domain: 'noren.example.com',
      currency: 'USD',
      displayRates: [],
      botCheck: { enabled: false },
      affiliateEnabled: false,
      revision: 1,
    })
    expect(parsedInfo.supportEmail).toBeNull()
    expect(parsedInfo.socialLinks).toEqual({})
    expect(parsedInfo.hero).toBeNull()
    expect(parsedInfo.affiliateEnabled).toBe(false)
  })

  it('preserves query parameters on social profiles and invitation links', () => {
    const links = {
      telegram: 'https://t.me/+aBc_123?utm_source=footer&utm_campaign=summer%20sale',
      discord: 'https://discord.com/invite/abc-123/?ref=store',
      x: 'https://x.com/store_name?s=21',
      github: 'https://github.com/org/repo?utm_medium=social',
      youtube: 'https://www.youtube.com/@商店?si=abc_123',
    }
    expect(parseSocialLinks(links)).toEqual(links)
  })

  it('validates hero config schemas, sanitizes drafts, and resolves reseller-to-main fallbacks', () => {
    const valid = {
      'zh-CN': {
        eyebrow: '分站自营',
        highlight: '秒级发货',
        description: '专属渠道直供',
        bullets: [
          { strong: '自动发码', detail: '付款后立即交付' },
          { strong: '免注册查单', detail: '凭邮箱验证码查看' },
        ],
      },
      'en-US': {
        eyebrow: 'Reseller Exclusive',
        bullets: [{ strong: 'Instant', detail: 'Auto-delivered after payment' }],
      },
    }
    expect(heroConfigByLocaleSchema.parse(valid)).toEqual(valid)
    expect(parseHeroConfigByLocale(valid)).toEqual(valid)
    expect(parseHeroConfigByLocale({ 'zh-CN': { unknown: 'nope' } })).toEqual({})
    expect(heroLocaleConfigSchema.safeParse({ bullets: Array.from({ length: 6 }, (_, i) => ({ strong: `S${i}`, detail: `D${i}` })) }).success).toBe(false)
    expect(heroLocaleConfigSchema.safeParse({ eyebrow: '   ' }).success).toBe(false)

    expect(
      sanitizeHeroConfigByLocale({
        'zh-CN': {
          eyebrow: '  分站标签  ',
          highlight: '   ',
          bullets: [
            { strong: '  亮点1 ', detail: ' 说明1  ' },
            { strong: '   ', detail: '无效' },
          ],
        },
        'en-US': {
          eyebrow: '   ',
          bullets: [],
        },
      }),
    ).toEqual({
      'zh-CN': {
        eyebrow: '分站标签',
        bullets: [{ strong: '亮点1', detail: '说明1' }],
      },
      'en-US': { bullets: [] },
    })

    const mainHero = {
      'zh-CN': {
        eyebrow: '主站标签',
        highlight: '主站高亮',
        description: '主站简介',
        bullets: [{ strong: '主站亮点', detail: '主站说明' }],
      },
      'en-US': {
        eyebrow: 'Main Badge',
        highlight: 'Main Highlight',
        description: 'Main Description',
        bullets: [{ strong: 'Main Bullet', detail: 'Main Detail' }],
      },
    }
    const resellerHero = {
      'zh-CN': {
        bullets: [{ strong: '分站亮点', detail: '分站说明' }],
      },
    }

    // Field-level merge: reseller bullets + main eyebrow/highlight/description
    expect(resolveHeroConfig(resellerHero, mainHero, 'zh-CN')).toEqual({
      eyebrow: '主站标签',
      highlight: '主站高亮',
      description: '主站简介',
      bullets: [{ strong: '分站亮点', detail: '分站说明' }],
    })

    // zh-HK inherits zh-CN on both reseller and main
    expect(resolveHeroConfig(resellerHero, mainHero, 'zh-HK')).toEqual({
      eyebrow: '主站标签',
      highlight: '主站高亮',
      description: '主站简介',
      bullets: [{ strong: '分站亮点', detail: '分站说明' }],
    })

    // en-US has no reseller entry -> falls back completely to main en-US
    expect(resolveHeroConfig(resellerHero, mainHero, 'en-US')).toEqual(mainHero['en-US'])

    expect(resolveHeroConfig({ 'zh-CN': { eyebrow: '仅标签', bullets: [] } }, mainHero, 'zh-CN')).toEqual({
      eyebrow: '仅标签',
      highlight: '主站高亮',
      description: '主站简介',
      bullets: [],
    })
    expect(resolveHeroConfig({ 'zh-CN': { eyebrow: '仅标签' } }, mainHero, 'zh-CN')?.bullets).toEqual(mainHero['zh-CN'].bullets)
    expect(resolveHeroConfig({}, { 'zh-CN': { bullets: [] } }, 'zh-HK')).toEqual({ bullets: [] })
    expect(resolveHeroConfig({ 'zh-CN': { bullets: [] } }, {}, 'zh-CN')).toEqual({ bullets: [] })
    expect(resolveHeroConfig({}, { ...mainHero, 'zh-HK': { bullets: [] } }, 'zh-HK')).toEqual({ ...mainHero['zh-CN'], bullets: [] })

    // Both empty -> null (Noren uses built-in copy)
    expect(resolveHeroConfig({}, {}, 'zh-CN')).toBeNull()

    const parsedWithHero = resellerPublicInfoSchema.parse({
      id: '11111111-1111-4111-8111-111111111111',
      name: 'Noren Store',
      notice: null,
      supportEmail: null,
      socialLinks: {},
      hero: { eyebrow: 'Custom', bullets: [{ strong: 'Fast', detail: 'Instant' }] },
      domain: 'noren.example.com',
      currency: 'USD',
      displayRates: [],
      botCheck: { enabled: false },
      affiliateEnabled: false,
      revision: 1,
    })
    expect(parsedWithHero.hero).toEqual({
      eyebrow: 'Custom',
      bullets: [{ strong: 'Fast', detail: 'Instant' }],
    })
  })

  it('validates catalog items, nullable dynamic pricing, checkouts, and orders', () => {
    const fixedItem = resellerCatalogItemSchema.parse({
      skuId: 'sku-1',
      productId: null,
      productName: null,
      skuTitle: null,
      optionKey: null,
      variantRank: 0,
      featured: false,
      featuredRank: null,
      categorySlug: null,
      categoryName: null,
      title: 'Gift Card',
      description: 'Digital gift card',
      images: [],
      purchaseMode: 'REDEEM_CODE',
      pricingMode: 'FIXED',
      retailUnitMinor: '1000',
      compareAtUnitMinor: null,
      priceUntil: null,
      merchantFixedPrice: false,
      priceUnavailable: false,
      fulfillmentMode: 'REDEEM_CODE',
      inStock: true,
      availableCount: 5,
      allowBackorder: false,
      quoteForm: null,
    })
    expect(fixedItem).toMatchObject({
      skuId: 'sku-1',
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
      images: [],
      purchaseMode: 'PLUGIN',
      pricingMode: 'INPUT',
      retailUnitMinor: null,
      compareAtUnitMinor: null,
      priceUntil: null,
      merchantFixedPrice: false,
      priceUnavailable: false,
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
        promoCode: 'SAVE10',
        returnUrl: 'https://noren.example.com/orders',
      }).success,
    ).toBe(true)

    expect(resellerCheckoutCreateInputSchema.safeParse({
      items: [{ skuId: 'sku-1', quantity: 1 }],
      policy: 'REFUND',
      returnUrl: 'https://noren.example.com/orders',
    }).success).toBe(false)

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
      policy: 'WAIT',
      deadline: null,
      cancelRequested: false,
      cartLabel: null,
      accountMask: null,
      promoCode: null,
      originalTotalMinor: null,
      discountMinor: null,
      partialRefundedMinor: '0',
      partialRefundCount: 0,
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

    expect(defaultOrder).not.toHaveProperty('buyerAction')
    const action = { url: 'https://cdk.example/verify#' + 'a'.repeat(32), expiresAt: '2026-12-12T13:00:00Z', label: 'Verify', hint: 'Verify your payment on the supplier’s page.' }
    expect(resellerOrderSummarySchema.parse({ ...defaultOrder, buyerAction: action }).buyerAction).toEqual(action)
    // An unsafe link is never handed on, and an unreadable step costs only itself, not the whole order.
    expect(resellerOrderSummarySchema.parse({ ...defaultOrder, buyerAction: { ...action, url: 'javascript:alert(1)#' + 'a'.repeat(20) } }).buyerAction).toBeUndefined()
    // A step always comes in the plugin's words, and never without them, such as from a host before plugin wording.
    expect(resellerOrderSummarySchema.parse({ ...defaultOrder, buyerAction: { kind: 'payment_verification', url: action.url } }).buyerAction).toBeUndefined()
    expect(defaultOrder).not.toHaveProperty('inputUpdate')
    expect(resellerOrderSummarySchema.parse({ ...defaultOrder, needsInput: { fieldKey: 'otp', hint: 'Enter it', reason: 'credential_invalid', label: 'Code' } }).needsInput)
      .toEqual({ fieldKey: 'otp', hint: 'Enter it', reason: 'credential_invalid', label: 'Code' })
    const update = { fieldKey: 'token', reason: 'account_mismatch', label: 'Access Token', hint: 'Use the original account.' }
    expect(resellerOrderSummarySchema.parse({ ...defaultOrder, needsInput: null, inputUpdate: update })).toMatchObject({ inputUpdate: update, needsInput: null })
    expect(resellerOrderSummarySchema.parse({ ...defaultOrder, needsInput: null, inputUpdate: { fieldKey: 'token', reason: null } }).inputUpdate)
      .toEqual({ fieldKey: 'token', reason: null })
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
      fulfillmentMode: 'REDEEM_CODE',
      external: false,
      policy: 'WAIT',
      deadline: null,
      cancelRequested: false,
      cartLabel: null,
      accountMask: null,
      promoCode: 'SAVE10',
      originalTotalMinor: '1000',
      discountMinor: '100',
      partialRefundedMinor: '250',
      partialRefundCount: 1,
      needsInput: null,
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
      resellerAuthSendCodeInputSchema.parse({
        resellerId: '11111111-1111-4111-8111-111111111111',
        email: 'buyer@example.com',
        nextPath: '/orders',
      }),
    ).toEqual({
      resellerId: '11111111-1111-4111-8111-111111111111',
      email: 'buyer@example.com',
      nextPath: '/orders',
    })
    expect(resellerAuthSendCodeResponseSchema.parse({ ok: true, method: 'email', expiresInSeconds: 600 })).toEqual({
      ok: true,
      method: 'email',
      expiresInSeconds: 600,
    })
    expect(
      resellerAuthSendCodeResponseSchema.parse({
        ok: true,
        method: 'main_auth',
        authorizeUrl: 'https://main.example.com/r-auth/token1234567890123456',
        expiresInSeconds: 600,
      }),
    ).toEqual({
      ok: true,
      method: 'main_auth',
      authorizeUrl: 'https://main.example.com/r-auth/token1234567890123456',
      expiresInSeconds: 600,
    })
    expect(
      resellerBuyerProfileResponseSchema.parse({
        email: 'buyer@example.com',
        profile: {
          label: 'Avery Chen',
          customName: 'Avery Chen',
          initial: 'A',
          hue: 210,
          hash: 'a'.repeat(64),
        },
        hasMainAccount: true,
        mailboxVerified: true,
        smsEnabled: false,
        phone: { verified: false, mask: null, callingCode: null, verifiedAt: null },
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

    expect(resellerBuyerProfileUpdateInputSchema.parse({ name: '  Avery Chen  ' })).toEqual({ name: 'Avery Chen' })
    expect(resellerBuyerProfileUpdateInputSchema.parse({ name: '   ' })).toEqual({ name: '' })
    expect(resellerBuyerProfileUpdateInputSchema.safeParse({ name: 'a'.repeat(81) }).success).toBe(false)
    expect(resellerBuyerProfileUpdateInputSchema.safeParse({ name: 'bad\nname' }).success).toBe(false)
    expect(
      resellerBuyerProfileUpdateResponseSchema.parse({
        profile: { label: 'Avery Chen', customName: 'Avery Chen', initial: 'A', hue: 210, hash: 'a'.repeat(64) },
        hasMainAccount: true,
      }).profile.customName,
    ).toBe('Avery Chen')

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

  it('validates optional storefront iconUrl, info pages, FAQ groups, and locale pickers', () => {
    const doc = {
      type: 'doc' as const,
      content: [{ type: 'paragraph' as const, content: [{ type: 'text' as const, text: 'Custom body copy.' }] }],
    }
    const aboutPage = resellerInfoPageSchema.parse({
      locale: 'zh-CN',
      title: '关于我们',
      intro: '数字商品即时交付',
      body: doc,
    })
    expect(aboutPage.title).toBe('关于我们')

    const faq = resellerFaqSchema.parse({
      locale: 'en-US',
      groups: [{ title: 'Orders', items: [{ question: 'How fast?', answer: 'Instantly.' }] }],
    })
    expect(faq.groups).toHaveLength(1)

    // Locale fallback helpers: zh-HK -> zh-CN -> en-US
    expect(pickInfoPageLocale({ 'zh-CN': { title: '关于' }, 'en-US': { title: 'About' } }, 'zh-HK')).toEqual({
      locale: 'zh-CN',
      title: '关于',
    })
    expect(pickInfoPageLocale({ 'en-US': {} }, 'en-US')).toBeNull()
    expect(pickFaqLocale({ 'zh-CN': [{ title: '订单', items: [{ question: '快吗？', answer: '秒发' }] }] }, 'zh-HK')).toEqual({
      locale: 'zh-CN',
      groups: [{ title: '订单', items: [{ question: '快吗？', answer: '秒发' }] }],
    })
    expect(pickFaqLocale({ 'zh-CN': [] }, 'zh-HK')).toEqual({ locale: 'zh-CN', groups: [] })
    expect(pickFaqLocale(null, 'en-US')).toBeNull()

    const baseInfo = {
      id: '11111111-1111-4111-8111-111111111111',
      name: 'Noren Store',
      notice: null,
      supportEmail: null,
      socialLinks: {},
      hero: null,
      domain: 'noren.example.com',
      currency: 'USD',
      displayRates: [],
      botCheck: { enabled: false as const },
      affiliateEnabled: false,
      revision: 2,
    }
    // Backwards-compatible when omitted
    const withoutExtras = resellerPublicInfoSchema.parse(baseInfo)
    expect(withoutExtras.iconUrl).toBeUndefined()
    expect(withoutExtras.aboutPage).toBeUndefined()
    expect(withoutExtras.privacyPage).toBeUndefined()
    expect(withoutExtras.faq).toBeUndefined()

    // Populated storefront settings
    const withExtras = resellerPublicInfoSchema.parse({
      ...baseInfo,
      iconUrl: 'https://main.example.com/store-icon?v=11111111-1111-4111-8111-111111111111',
      aboutPage,
      privacyPage: null,
      faq,
    })
    expect(withExtras.iconUrl).toContain('/store-icon')
    expect(withExtras.aboutPage?.body?.type).toBe('doc')
    expect(withExtras.privacyPage).toBeNull()
    expect(withExtras.faq?.groups[0]?.title).toBe('Orders')
  })
})
