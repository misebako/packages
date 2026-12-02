import {
  resellerAuthLogoutInputSchema,
  resellerAuthLogoutResponseSchema,
  resellerAuthRememberResponseSchema,
  resellerAuthSendCodeInputSchema,
  resellerAuthSendCodeResponseSchema,
  resellerAuthSessionSchema,
  resellerAuthVerifyCodeInputSchema,
  resellerAuthVerifyCodeResponseSchema,
  resellerBuyerOrdersResponseSchema,
  resellerBuyerProfileResponseSchema,
  resellerCatalogResponseSchema,
  resellerCheckoutCreateInputSchema,
  resellerCheckoutCreateResponseSchema,
  resellerConfiguredCartEditInputSchema,
  resellerConfiguredCartResponseSchema,
  resellerHelpDetailResponseSchema,
  resellerHelpListResponseSchema,
  resellerOrderCredentialInputSchema,
  resellerOrderDetailResponseSchema,
  resellerOrderMutationResponseSchema,
  resellerOriginalRefundInputSchema,
  resellerOriginalRefundResponseSchema,
  resellerPhoneConfigResponseSchema,
  resellerPhoneSendInputSchema,
  resellerPhoneSendResponseSchema,
  resellerPhoneVerifyInputSchema,
  resellerPhoneVerifyResponseSchema,
  resellerPriceRequestCreateInputSchema,
  resellerPriceRequestCreateResponseSchema,
  resellerPriceRequestStatusResponseSchema,
  resellerPromoPreviewInputSchema,
  resellerPromoPreviewResponseSchema,
  type ResellerAuthLogoutInput,
  type ResellerAuthLogoutResponse,
  type ResellerAuthRememberResponse,
  type ResellerAuthSendCodeInput,
  type ResellerAuthSendCodeResponse,
  type ResellerAuthSession,
  type ResellerAuthVerifyCodeInput,
  type ResellerAuthVerifyCodeResponse,
  type ResellerBuyerOrdersResponse,
  type ResellerBuyerProfileResponse,
  type ResellerCatalogResponse,
  type ResellerCheckoutCreateInput,
  type ResellerCheckoutCreateResponse,
  type ResellerConfiguredCartEditInput,
  type ResellerConfiguredCartResponse,
  type ResellerHelpDetailResponse,
  type ResellerHelpListResponse,
  type ResellerLocale,
  type ResellerOrderCredentialInput,
  type ResellerOrderDetailResponse,
  type ResellerOrderMutationResponse,
  type ResellerOriginalRefundInput,
  type ResellerOriginalRefundResponse,
  type ResellerPhoneConfigResponse,
  type ResellerPhoneSendInput,
  type ResellerPhoneSendResponse,
  type ResellerPhoneVerifyInput,
  type ResellerPhoneVerifyResponse,
  type ResellerPriceRequestCreateInput,
  type ResellerPriceRequestCreateResponse,
  type ResellerPriceRequestStatusResponse,
  type ResellerPromoPreviewInput,
  type ResellerPromoPreviewResponse,
} from '../schemas/index.js'
import { parseResellerError, ResellerClientError } from './errors.js'
import { createEdgeRequester, parseJsonOrThrow } from './http.js'

export { ResellerClientError }

export type FetchCatalogResult =
  | { status: 'not_modified'; etag: string | null; webhookKey: string | null }
  | { status: 'disabled'; code: string }
  | { status: 'ok'; data: ResellerCatalogResponse; etag: string | null; webhookKey: string | null }

export interface ResellerClientOptions {
  upstreamOrigin: string
  apiKey: string
  fetcher?: typeof fetch
}

/** Create a typed client for Misebako reseller store edge endpoints (`/api/v1/reseller-edge/*`). */
export function createResellerClient(options: ResellerClientOptions) {
  const fetcher = options.fetcher ?? fetch
  const requestRaw = createEdgeRequester(options.upstreamOrigin, options.apiKey, fetcher)

  return {
    async fetchCatalog(params?: { etag?: string | null; locale?: ResellerLocale }): Promise<FetchCatalogResult> {
      const qs = params?.locale ? `?locale=${encodeURIComponent(params.locale)}` : ''
      const res = await requestRaw(`/catalog${qs}`, { method: 'GET', etag: params?.etag })

      if (res.status === 304) {
        return {
          status: 'not_modified',
          etag: res.headers.get('etag'),
          webhookKey: res.headers.get('x-reseller-webhook-key'),
        }
      }
      if (res.status === 503) {
        const err = await parseResellerError(res)
        return { status: 'disabled', code: err.code }
      }
      if (!res.ok) throw await parseResellerError(res)

      const data = resellerCatalogResponseSchema.parse(await res.json())
      return {
        status: 'ok',
        data,
        etag: res.headers.get('etag'),
        webhookKey: res.headers.get('x-reseller-webhook-key'),
      }
    },

    async createPriceRequest(
      input: ResellerPriceRequestCreateInput,
      quoteSessionToken: string,
    ): Promise<ResellerPriceRequestCreateResponse> {
      const validated = resellerPriceRequestCreateInputSchema.parse(input)
      const res = await requestRaw('/price-requests', {
        method: 'POST',
        body: validated,
        quoteSessionToken,
        locale: validated.locale,
      })
      return parseJsonOrThrow(res, resellerPriceRequestCreateResponseSchema)
    },

    async getPriceRequest(
      id: string,
      quoteSessionToken: string,
    ): Promise<ResellerPriceRequestStatusResponse> {
      const res = await requestRaw(`/price-requests/${encodeURIComponent(id)}`, {
        method: 'GET',
        quoteSessionToken,
      })
      return parseJsonOrThrow(res, resellerPriceRequestStatusResponseSchema)
    },

    async listConfiguredCart(quoteSessionToken: string): Promise<ResellerConfiguredCartResponse> {
      const res = await requestRaw('/cart/configured', {
        method: 'GET',
        quoteSessionToken,
      })
      return parseJsonOrThrow(res, resellerConfiguredCartResponseSchema)
    },

    async editConfiguredCart(
      input: ResellerConfiguredCartEditInput,
      quoteSessionToken: string,
    ): Promise<ResellerConfiguredCartResponse> {
      const validated = resellerConfiguredCartEditInputSchema.parse(input)
      const res = await requestRaw('/cart/configured', {
        method: 'POST',
        body: validated,
        quoteSessionToken,
      })
      return parseJsonOrThrow(res, resellerConfiguredCartResponseSchema)
    },

    async previewPromo(input: ResellerPromoPreviewInput, quoteSessionToken?: string): Promise<ResellerPromoPreviewResponse> {
      const validated = resellerPromoPreviewInputSchema.parse(input)
      const res = await requestRaw('/promo/preview', {
        method: 'POST',
        body: validated,
        buyerToken: validated.buyerToken,
        quoteSessionToken,
      })
      return parseJsonOrThrow(res, resellerPromoPreviewResponseSchema)
    },

    async createCheckout(
      input: ResellerCheckoutCreateInput,
      idempotencyKey: string,
      quoteSessionToken?: string,
    ): Promise<ResellerCheckoutCreateResponse> {
      const validated = resellerCheckoutCreateInputSchema.parse(input)
      const res = await requestRaw('/checkout', {
        method: 'POST',
        body: validated,
        idempotencyKey,
        quoteSessionToken,
      })
      return parseJsonOrThrow(res, resellerCheckoutCreateResponseSchema)
    },

    async sendBuyerOtp(
      input: ResellerAuthSendCodeInput,
      clientIp?: string | null,
    ): Promise<ResellerAuthSendCodeResponse> {
      const validated = resellerAuthSendCodeInputSchema.parse(input)
      const res = await requestRaw('/auth/send-code', {
        method: 'POST',
        body: validated,
        clientIp,
      })
      return parseJsonOrThrow(res, resellerAuthSendCodeResponseSchema)
    },

    async verifyBuyerOtp(
      input: ResellerAuthVerifyCodeInput,
      clientIp?: string | null,
    ): Promise<ResellerAuthVerifyCodeResponse> {
      const validated = resellerAuthVerifyCodeInputSchema.parse(input)
      const res = await requestRaw('/auth/verify-code', {
        method: 'POST',
        body: validated,
        clientIp,
      })
      return parseJsonOrThrow(res, resellerAuthVerifyCodeResponseSchema)
    },

    async exchangeBuyerGrant(grant: string): Promise<ResellerAuthSession> {
      const res = await requestRaw('/auth/exchange', {
        method: 'POST',
        body: { grant },
      })
      return parseJsonOrThrow(res, resellerAuthSessionSchema)
    },

    async getBuyerSession(buyerToken: string): Promise<ResellerBuyerProfileResponse> {
      const res = await requestRaw('/auth/session', {
        method: 'GET',
        buyerToken,
      })
      return parseJsonOrThrow(res, resellerBuyerProfileResponseSchema)
    },

    async rememberBuyerSession(buyerToken: string): Promise<ResellerAuthRememberResponse> {
      const res = await requestRaw('/auth/remember', {
        method: 'POST',
        body: {},
        buyerToken,
      })
      return parseJsonOrThrow(res, resellerAuthRememberResponseSchema)
    },

    async logoutBuyerSession(
      buyerToken: string,
      input?: ResellerAuthLogoutInput,
    ): Promise<ResellerAuthLogoutResponse> {
      const validated = resellerAuthLogoutInputSchema.parse(input ?? {})
      const res = await requestRaw('/auth/logout', {
        method: 'POST',
        body: validated,
        buyerToken,
      })
      return parseJsonOrThrow(res, resellerAuthLogoutResponseSchema)
    },

    async getBuyerPhoneConfig(buyerToken: string): Promise<ResellerPhoneConfigResponse> {
      const res = await requestRaw('/auth/phone/config', {
        method: 'GET',
        buyerToken,
      })
      return parseJsonOrThrow(res, resellerPhoneConfigResponseSchema)
    },

    async sendBuyerPhoneCode(
      buyerToken: string,
      input: ResellerPhoneSendInput,
      opts?: { clientIp?: string | null; locale?: ResellerLocale },
    ): Promise<ResellerPhoneSendResponse> {
      const validated = resellerPhoneSendInputSchema.parse(input)
      const res = await requestRaw('/auth/phone/send', {
        method: 'POST',
        body: validated,
        buyerToken,
        clientIp: opts?.clientIp,
        locale: opts?.locale,
      })
      return parseJsonOrThrow(res, resellerPhoneSendResponseSchema)
    },

    async verifyBuyerPhoneCode(
      buyerToken: string,
      input: ResellerPhoneVerifyInput,
      opts?: { clientIp?: string | null },
    ): Promise<ResellerPhoneVerifyResponse> {
      const validated = resellerPhoneVerifyInputSchema.parse(input)
      const res = await requestRaw('/auth/phone/verify', {
        method: 'POST',
        body: validated,
        buyerToken,
        clientIp: opts?.clientIp,
      })
      return parseJsonOrThrow(res, resellerPhoneVerifyResponseSchema)
    },

    async listHelpArticles(params?: {
      locale?: ResellerLocale
      featured?: boolean
      category?: string
      q?: string
    }): Promise<ResellerHelpListResponse> {
      const qs = new URLSearchParams()
      if (params?.locale) qs.set('locale', params.locale)
      if (params?.featured) qs.set('featured', '1')
      if (params?.category) qs.set('category', params.category)
      if (params?.q) qs.set('q', params.q)
      const suffix = qs.size ? `?${qs.toString()}` : ''
      const res = await requestRaw(`/help${suffix}`, { method: 'GET' })
      return parseJsonOrThrow(res, resellerHelpListResponseSchema)
    },

    async getHelpArticle(slug: string, locale?: ResellerLocale): Promise<ResellerHelpDetailResponse> {
      const qs = locale ? `?locale=${encodeURIComponent(locale)}` : ''
      const res = await requestRaw(`/help/${encodeURIComponent(slug)}${qs}`, { method: 'GET' })
      return parseJsonOrThrow(res, resellerHelpDetailResponseSchema)
    },

    async listBuyerOrders(buyerToken: string, opts?: { orderId?: string; q?: string }): Promise<ResellerBuyerOrdersResponse> {
      const query = new URLSearchParams()
      if (opts?.q) query.set('q', opts.q)
      const legacyId = opts?.q || opts?.orderId
      if (legacyId) query.set('orderId', legacyId)
      const qs = query.size ? `?${query}` : ''
      const res = await requestRaw(`/orders${qs}`, {
        method: 'GET',
        buyerToken,
      })
      return parseJsonOrThrow(res, resellerBuyerOrdersResponseSchema)
    },

    async getBuyerOrder(orderId: string, buyerToken: string): Promise<ResellerOrderDetailResponse> {
      const res = await requestRaw(`/orders/${encodeURIComponent(orderId)}`, {
        method: 'GET',
        buyerToken,
      })
      return parseJsonOrThrow(res, resellerOrderDetailResponseSchema)
    },

    async submitOrderCredential(
      orderId: string,
      input: ResellerOrderCredentialInput,
      buyerToken: string,
    ): Promise<ResellerOrderMutationResponse> {
      const validated = resellerOrderCredentialInputSchema.parse(input)
      const res = await requestRaw(`/orders/${encodeURIComponent(orderId)}/credentials`, {
        method: 'POST',
        body: validated,
        buyerToken,
      })
      return parseJsonOrThrow(res, resellerOrderMutationResponseSchema)
    },

    async cancelBuyerOrder(orderId: string, buyerToken: string): Promise<ResellerOrderMutationResponse> {
      const res = await requestRaw(`/orders/${encodeURIComponent(orderId)}/cancel`, {
        method: 'POST',
        body: {},
        buyerToken,
      })
      return parseJsonOrThrow(res, resellerOrderMutationResponseSchema)
    },

    async refundBuyerOrder(orderId: string, buyerToken: string): Promise<ResellerOrderMutationResponse> {
      const res = await requestRaw(`/orders/${encodeURIComponent(orderId)}/refund`, {
        method: 'POST',
        body: {},
        buyerToken,
      })
      return parseJsonOrThrow(res, resellerOrderMutationResponseSchema)
    },

    async getBuyerOriginalRefund(orderId: string, buyerToken: string): Promise<ResellerOriginalRefundResponse> {
      const res = await requestRaw(`/orders/${encodeURIComponent(orderId)}/original-refund`, { method: 'GET', buyerToken })
      return parseJsonOrThrow(res, resellerOriginalRefundResponseSchema)
    },

    async updateBuyerOriginalRefund(orderId: string, input: ResellerOriginalRefundInput, buyerToken: string): Promise<ResellerOriginalRefundResponse> {
      const body = resellerOriginalRefundInputSchema.parse(input)
      const res = await requestRaw(`/orders/${encodeURIComponent(orderId)}/original-refund`, { method: 'POST', body, buyerToken })
      return parseJsonOrThrow(res, resellerOriginalRefundResponseSchema)
    },
  }
}
