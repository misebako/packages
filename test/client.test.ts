import { describe, expect, it } from 'vitest'
import { createResellerClient, ResellerClientError } from '../src/client/index.js'

describe('@misebako/sdk client', () => {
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
            },
          })
        }
        if (url.endsWith('/auth/session')) {
          return Response.json({
            email: 'buyer@example.com',
            hasMainAccount: true,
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
        if (url.endsWith('/auth/logout')) {
          return Response.json({ signedOut: true, revokedCount: 1 })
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

    const profile = await client.getBuyerSession('buyer-tok')
    expect(profile.email).toBe('buyer@example.com')
    expect(profile.sessions).toHaveLength(1)

    const logoutRes = await client.logoutBuyerSession('buyer-tok', { scope: 'current' })
    expect(logoutRes).toEqual({ signedOut: true, revokedCount: 1 })

    const helpList = await client.listHelpArticles({ locale: 'en-US', featured: true })
    expect(helpList.categories[0]?.slug).toBe('guides')
    expect(calls.at(-1)?.url).toContain('/help?locale=en-US&featured=1')

    const helpDetail = await client.getHelpArticle('how-to-redeem', 'en-US')
    expect(helpDetail.article.title).toBe('How to Redeem')
  })
})
