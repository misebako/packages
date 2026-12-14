import { describe, expect, it } from 'vitest'
import { callingCodeLabel } from '../src/core/calling-codes.js'
import { createResellerClient, ResellerClientError } from '../src/client/index.js'

describe('@misebako/sdk client', () => {
  it('searches by order number without changing legacy exact-item lookups', async () => {
    const queries: URLSearchParams[] = []
    const client = createResellerClient({ upstreamOrigin: 'https://store.example.com', apiKey: 'fixture', fetcher: async input => {
      queries.push(new URL(String(input)).searchParams)
      return Response.json({ email: 'buyer@example.com', walletAvailableMinor: null, currency: 'USD', orders: [] })
    } })
    await client.listBuyerOrders('buyer-session', { q: '#ABCDEF12' })
    expect(Object.fromEntries(queries[0]!)).toEqual({ q: '#ABCDEF12', orderId: '#ABCDEF12' })
    const itemId = '11111111-1111-4111-8111-111111111111'
    await client.listBuyerOrders('buyer-session', { orderId: itemId })
    expect(Object.fromEntries(queries[1]!)).toEqual({ orderId: itemId })
    // A paged search sends the text alone; the legacy exact-item lookup is not asked for.
    await client.listBuyerOrders('buyer-session', { page: 1, tab: 'OPEN', q: 'Gift Card' })
    expect(Object.fromEntries(queries[2]!)).toEqual({ page: '1', status: 'OPEN', q: 'Gift Card' })
  })

  it('scopes original-refund requests to the buyer and distinguishes the order from the reviewed case', async () => {
    const orderId = '11111111-1111-4111-8111-111111111111', caseId = '22222222-2222-4222-8222-222222222222'
    const requests: unknown[] = []
    const client = createResellerClient({ upstreamOrigin: 'https://store.example.com', apiKey: 'fixture', fetcher: async (url, init) => {
      expect(String(url)).toBe(`https://store.example.com/api/v1/reseller-edge/orders/${orderId}/original-refund`)
      expect(new Headers(init?.headers).get('X-Reseller-Buyer-Token')).toBe('buyer-session')
      if (init?.method === 'GET') return Response.json({ details: null })
      requests.push(JSON.parse(String(init?.body)))
      return Response.json({ details: { state: 'PENDING', caseId, currency: 'USD', wireCurrency: 'CNY',
        available: '0', principal: '1000', gross: '7000', paid: '250', amount: '100', wireAmount: '700' } })
    } })
    expect(await client.getBuyerOriginalRefund(orderId, 'buyer-session')).toEqual({ details: null })
    const requested = await client.updateBuyerOriginalRefund(orderId, { action: 'request', amountMinor: '100', previousCase: orderId }, 'buyer-session')
    expect(requested.details?.wireAmount).toBe('700')
    await client.updateBuyerOriginalRefund(orderId, { action: 'withdraw', caseId: requested.details!.caseId! }, 'buyer-session')
    await expect(client.updateBuyerOriginalRefund(orderId, { action: 'request', amountMinor: '0' }, 'buyer-session')).rejects.toThrow()
    expect(requests).toEqual([{ action: 'request', amountMinor: '100', previousCase: orderId }, { action: 'withdraw', caseId }])
  })

  it('reads refund options and sends chosen items, or none to refund every item left', async () => {
    const orderId = '11111111-1111-4111-8111-111111111111'
    const bodies: unknown[] = []
    const order = { id: orderId, skuId: 's', title: 'T', quantity: 3, totalMinor: '900', currency: 'USD', status: 'DELIVERED',
      refundState: 'REQUESTED', reason: null, createdAt: '2026-12-01T00:00:00.000Z', hasDelivery: false, fulfillmentMode: 'REDEEM_CODE',
      external: false, policy: 'WAIT', deadline: null, cancelRequested: false, cartLabel: null, accountMask: null, promoCode: null,
      originalTotalMinor: null, discountMinor: null, partialRefundedMinor: '0', partialRefundCount: 0, refundedItems: [1], needsInput: null }
    const client = createResellerClient({ upstreamOrigin: 'https://store.example.com', apiKey: 'fixture', fetcher: async (url, init) => {
      expect(new Headers(init?.headers).get('X-Reseller-Buyer-Token')).toBe('buyer-session')
      if (init?.method === 'GET') {
        expect(String(url)).toBe(`https://store.example.com/api/v1/reseller-edge/orders/${orderId}/refund-options`)
        return Response.json({ mode: 'items', currency: 'USD', quantity: 3, checked: true, lastDeclined: false, refundedMinor: '300',
          items: [{ index: 0, state: 'available', amountMinor: '300' }, { index: 1, state: 'refunded', amountMinor: '300' }, { index: 2, state: 'used', amountMinor: '300' }] })
      }
      expect(String(url)).toBe(`https://store.example.com/api/v1/reseller-edge/orders/${orderId}/refund`)
      bodies.push(JSON.parse(String(init?.body)))
      return Response.json({ order })
    } })
    expect((await client.getBuyerRefundOptions(orderId, 'buyer-session')).items.map(item => item.state)).toEqual(['available', 'refunded', 'used'])
    expect((await client.refundBuyerOrder(orderId, 'buyer-session', [0])).order.refundedItems).toEqual([1])
    await client.refundBuyerOrder(orderId, 'buyer-session')
    await expect(client.refundBuyerOrder(orderId, 'buyer-session', [0, 0])).rejects.toThrow()
    expect(bodies).toEqual([{ items: [0] }, {}])
  })

  it('handles catalog 304/503, structured errors, dynamic quotes, configured cart, and order actions', async () => {
    const calls: Array<{ url: string; method: string; headers: Headers; body?: string }> = []
    const client = createResellerClient({
      upstreamOrigin: 'https://store.example.com/',
      apiKey: 'mbk_test',
      fetcher: async (input, init) => {
        const headers = new Headers(init?.headers)
        const url = String(input)
        calls.push({ url, method: init?.method ?? 'GET', headers, body: init?.body ? String(init.body) : undefined })

        if (url.endsWith('/catalog') && headers.get('If-None-Match') === '"rev-1"') {
          return new Response(null, { status: 304, headers: { etag: '"rev-1"' } })
        }
        if (url.endsWith('/catalog')) {
          return new Response(JSON.stringify({ code: 'reseller_disabled' }), { status: 503 })
        }
        if (url.endsWith('/price-requests')) {
          return Response.json({ id: 'pr-1', expiresAt: '2026-11-26T01:00:00.000Z' })
        }
        if (url.endsWith('/price-requests/pr-1')) {
          return Response.json({
            status: 'quoted',
            quote: {
              id: 'pr-1',
              priceRequestId: 'pr-1',
              skuId: 'sku-dyn',
              title: 'Cloud Top-Up',
              quantity: 1,
              unitMinor: '2000',
              total: '2000',
              currency: 'USD',
              expiresAt: '2026-11-26T01:00:00.000Z',
              fulfillmentMode: 'DIRECT',
              cartLabel: 'acct@example.com',
            },
          })
        }
        if (url.endsWith('/orders/11111111-1111-4111-8111-111111111111/credentials')) {
          return Response.json({
            order: {
              id: '11111111-1111-4111-8111-111111111111',
              skuId: 'sku-dyn',
              title: 'Cloud Top-Up',
              quantity: 1,
              totalMinor: '2000',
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
              needsInput: null,
            },
          })
        }
        if (url.endsWith('/auth/send-code')) {
          const parsedBody = JSON.parse(String(init?.body ?? '{}')) as { email?: string }
          if (parsedBody.email === 'protected@example.com') {
            return Response.json({
              ok: true,
              method: 'main_auth',
              authorizeUrl: 'https://store.example.com/r-auth/token1234567890123456',
              expiresInSeconds: 600,
            })
          }
          return Response.json({ ok: true, method: 'email', expiresInSeconds: 600 })
        }
        if (url.endsWith('/auth/session')) {
          return Response.json({
            email: 'buyer@example.com',
            profile: {
              label: 'buyer',
              customName: null,
              initial: 'B',
              hue: 120,
              hash: 'b'.repeat(64),
            },
            hasMainAccount: true,
            mailboxVerified: true,
            smsEnabled: false,
            phone: { verified: false, mask: null, callingCode: null, verifiedAt: null },
            walletAvailableMinor: '1200',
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
          })
        }
        if (url.endsWith('/auth/profile')) {
          const parsedBody = JSON.parse(String(init?.body ?? '{}')) as { name?: string }
          const trimmed = (parsedBody.name ?? '').trim()
          return Response.json({
            profile: {
              label: trimmed || 'buyer',
              customName: trimmed || null,
              initial: (trimmed || 'buyer')[0]!.toUpperCase(),
              hue: 120,
              hash: 'b'.repeat(64),
            },
            hasMainAccount: true,
          })
        }
        if (url.endsWith('/auth/notifications')) {
          const update = init?.method === 'POST'
            ? JSON.parse(String(init.body ?? '{}')) as { key: string; enabled: boolean }
            : null
          return Response.json({
            email: 'buyer@example.com',
            preferences: update ? { [update.key]: update.enabled } : {},
            mailEnabled: true,
          })
        }
        if (url.endsWith('/auth/logout')) {
          return Response.json({ signedOut: true, revokedCount: 1 })
        }
        if (url.endsWith('/auth/phone/config')) {
          return Response.json({
            enabled: true,
            supportsAllCallingCodes: false,
            supportedCallingCodes: ['86'],
            defaultCallingCode: '86',
            cooldownSeconds: 60,
            codeLength: 6,
            botCheckRequired: false,
            phone: { verified: false, mask: null, callingCode: null, verifiedAt: null },
          })
        }
        if (url.endsWith('/auth/phone/send')) {
          return Response.json({
            challengeId: '44444444-4444-4444-8444-444444444444',
            purpose: 'bind',
            phoneMask: '+86 138****8000',
            callingCode: '86',
            codeLength: 6,
            expiresAt: '2026-11-26T00:10:00.000Z',
            cooldownSeconds: 60,
          })
        }
        if (url.endsWith('/auth/phone/verify')) {
          return Response.json({
            verified: true,
            purpose: 'bind',
            phoneMask: '+86 138****8000',
            callingCode: '86',
            verifiedAt: '2026-11-26T00:01:00.000Z',
          })
        }
        if (url.includes('/help/how-to-redeem')) {
          return Response.json({
            article: {
              slug: 'how-to-redeem',
              category: null,
              featuredRank: 1,
              updatedAt: '2026-11-26T00:00:00.000Z',
              locale: 'en-US',
              title: 'How to Redeem',
              summary: 'Guide summary',
              body: {
                type: 'doc',
                content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Use code.' }] }],
              },
            },
            related: [],
          })
        }
        if (url.includes('/help')) {
          return Response.json({
            categories: [{ slug: 'guides', name: 'Guides', articleCount: 1 }],
            articles: [],
          })
        }
        return new Response(JSON.stringify({ code: 'invalid_key' }), { status: 401 })
      },
    })

    const notMod = await client.fetchCatalog({ etag: '"rev-1"' })
    expect(notMod.status).toBe('not_modified')

    const disabled = await client.fetchCatalog()
    expect(disabled).toEqual({ status: 'disabled', code: 'reseller_disabled' })

    await expect(client.exchangeBuyerGrant('grant-token-1234567890')).rejects.toMatchObject({
      name: 'ResellerClientError',
      status: 401,
      code: 'invalid_key',
    } satisfies Partial<ResellerClientError>)

    const pr = await client.createPriceRequest({ skuId: 'sku-dyn', inputs: { account: 'a@b.c' }, locale: 'en-US' }, 'qsid-123')
    expect(pr.id).toBe('pr-1')
    expect(calls.at(-1)?.headers.get('X-Reseller-Quote-Session')).toBe('qsid-123')

    const status = await client.getPriceRequest('pr-1', 'qsid-123')
    expect(status.status).toBe('quoted')

    const credRes = await client.submitOrderCredential('11111111-1111-4111-8111-111111111111', { fieldKey: 'otp', value: '654321' }, 'buyer-tok')
    expect(credRes.order.status).toBe('WAITING')
    expect(calls.at(-1)?.headers.get('X-Reseller-Buyer-Token')).toBe('buyer-tok')

    const sendOtpRes = await client.sendBuyerOtp({
      resellerId: '11111111-1111-4111-8111-111111111111',
      email: 'guest@example.com',
      nextPath: '/orders',
    })
    expect(sendOtpRes).toEqual({ ok: true, method: 'email', expiresInSeconds: 600 })

    const sendMainAuthRes = await client.sendBuyerOtp({
      resellerId: '11111111-1111-4111-8111-111111111111',
      email: 'protected@example.com',
      nextPath: '/account',
    })
    expect(sendMainAuthRes).toEqual({
      ok: true,
      method: 'main_auth',
      authorizeUrl: 'https://store.example.com/r-auth/token1234567890123456',
      expiresInSeconds: 600,
    })

    const profile = await client.getBuyerSession('buyer-tok')
    expect(profile.email).toBe('buyer@example.com')
    expect(profile.profile?.label).toBe('buyer')
    expect(profile.sessions).toHaveLength(1)

    const updatedProfile = await client.updateBuyerProfile('buyer-tok', { name: '  Avery Chen  ' })
    expect(updatedProfile.profile.label).toBe('Avery Chen')
    expect(updatedProfile.profile.customName).toBe('Avery Chen')
    expect(updatedProfile.hasMainAccount).toBe(true)

    const notifications = await client.getBuyerNotifications('buyer-tok')
    expect(notifications).toEqual({ email: 'buyer@example.com', preferences: {}, mailEnabled: true })
    expect(calls.at(-1)?.headers.get('X-Reseller-Buyer-Token')).toBe('buyer-tok')
    const muted = await client.updateBuyerNotification('buyer-tok', { key: 'order_updates', enabled: false })
    expect(muted.preferences).toEqual({ order_updates: false })
    await expect(client.updateBuyerNotification('buyer-tok', { key: 'gift_card_redeemed' as 'order_placed', enabled: false }))
      .rejects.toThrow()

    const logoutRes = await client.logoutBuyerSession('buyer-tok', { scope: 'current' })
    expect(logoutRes).toEqual({ signedOut: true, revokedCount: 1 })

    const phoneCfg = await client.getBuyerPhoneConfig('buyer-tok')
    expect(phoneCfg.enabled).toBe(true)
    expect(phoneCfg.defaultCallingCode).toBe('86')

    const phoneSend = await client.sendBuyerPhoneCode('buyer-tok', {
      purpose: 'bind',
      callingCode: '86',
      phoneNumber: '13800138000',
    }, { clientIp: '203.0.113.9', locale: 'zh-CN' })
    expect(phoneSend.phoneMask).toBe('+86 138****8000')
    expect(calls.at(-1)?.headers.get('X-Forwarded-For')).toBe('203.0.113.9')
    expect(calls.at(-1)?.headers.get('Accept-Language')).toBe('zh-CN')

    const phoneVerify = await client.verifyBuyerPhoneCode('buyer-tok', {
      challengeId: phoneSend.challengeId,
      code: '654321',
    }, { clientIp: '203.0.113.9' })
    expect(phoneVerify.verified).toBe(true)

    expect(callingCodeLabel('86', 'zh-CN')).toBe('中国 (+86)')
    expect(callingCodeLabel('+852', 'en-US')).toBe('Hong Kong (+852)')

    const helpList = await client.listHelpArticles({ locale: 'en-US', featured: true })
    expect(helpList.categories[0]?.slug).toBe('guides')
    expect(calls.at(-1)?.url).toContain('/help?locale=en-US&featured=1')

    const helpDetail = await client.getHelpArticle('how-to-redeem', 'en-US')
    expect(helpDetail.article.title).toBe('How to Redeem')
  })
})
