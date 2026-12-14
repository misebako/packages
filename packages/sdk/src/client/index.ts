import {
  resellerBuyerNotificationSettingsResponseSchema,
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
  resellerBuyerProfileUpdateInputSchema,
  resellerBuyerProfileUpdateResponseSchema,
  resellerBuyerNotificationUpdateInputSchema,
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
  resellerRefundInputSchema,
  resellerRefundOptionsResponseSchema,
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
  type ResellerBuyerNotificationSettingsResponse,
  type ResellerAuthLogoutInput,
  type ResellerBuyerNotificationUpdateInput,
  type ResellerAuthLogoutResponse,
  type ResellerAuthRememberResponse,
  type ResellerAuthSendCodeInput,
  type ResellerAuthSendCodeResponse,
  type ResellerAuthSession,
  type ResellerAuthVerifyCodeInput,
  type ResellerAuthVerifyCodeResponse,
  type ResellerBuyerOrdersResponse,
  type ResellerOrderTab,
  type ResellerBuyerProfileResponse,
  type ResellerBuyerProfileUpdateInput,
  type ResellerBuyerProfileUpdateResponse,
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
  type ResellerRefundOptionsResponse,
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
import {
  parseResellerError,
  ResellerAuthError,
  ResellerClientError,
  ResellerUnavailableError,
  ResellerValidationError,
} from './errors.js'
import {
  createEdgeRequester,
  FetchEdgeTransport,
  parseJsonOrThrow,
  type IEdgeTransport,
  type ResellerRequestEventMap,
  type ResellerRequestOptions,
} from './http.js'

export {
  createEdgeRequester,
  FetchEdgeTransport,
  parseJsonOrThrow,
  parseResellerError,
  ResellerAuthError,
  ResellerClientError,
  ResellerUnavailableError,
  ResellerValidationError,
  type IEdgeTransport,
  type ResellerRequestEventMap,
  type ResellerRequestOptions,
}

export type FetchCatalogResult =
  | { status: 'not_modified'; etag: string | null; webhookKey: string | null }
  | { status: 'disabled'; code: string }
  | { status: 'ok'; data: ResellerCatalogResponse; etag: string | null; webhookKey: string | null }

export interface ResellerBuyerOrdersQuery {
  page?: number
  tab?: ResellerOrderTab
  /** An order or item id: returns the page that holds it, with `linkedOrder` set. Needs `page`. */
  order?: string
  /**
   * With `page`, narrows the tab to orders matching an order, item or payment number (six or more hex digits,
   * hyphens optional) or a product name, and sets `matches`; a whole id also opens its page like `order`.
   * Without `page`, the older prefix-only search.
   */
  q?: string
  /** Older search mode, without paging. */
  orderId?: string
}

export interface ResellerClientOptions {
  upstreamOrigin: string
  apiKey: string
  fetcher?: typeof fetch
  transport?: IEdgeTransport
}

/** Public contract for the typed Misebako reseller edge API client. */
export interface IResellerClient {
  fetchCatalog(params?: { etag?: string | null; locale?: ResellerLocale }): Promise<FetchCatalogResult>
  createPriceRequest(
    input: ResellerPriceRequestCreateInput,
    quoteSessionToken: string,
    opts?: { skipInputValidation?: boolean },
  ): Promise<ResellerPriceRequestCreateResponse>
  getPriceRequest(id: string, quoteSessionToken: string): Promise<ResellerPriceRequestStatusResponse>
  listConfiguredCart(quoteSessionToken: string): Promise<ResellerConfiguredCartResponse>
  editConfiguredCart(
    input: ResellerConfiguredCartEditInput,
    quoteSessionToken: string,
    opts?: { skipInputValidation?: boolean },
  ): Promise<ResellerConfiguredCartResponse>
  previewPromo(input: ResellerPromoPreviewInput, quoteSessionToken?: string): Promise<ResellerPromoPreviewResponse>
  createCheckout(
    input: ResellerCheckoutCreateInput,
    idempotencyKey: string,
    quoteSessionToken?: string,
    opts?: { skipInputValidation?: boolean },
  ): Promise<ResellerCheckoutCreateResponse>
  sendBuyerOtp(input: ResellerAuthSendCodeInput, clientIp?: string | null): Promise<ResellerAuthSendCodeResponse>
  verifyBuyerOtp(input: ResellerAuthVerifyCodeInput, clientIp?: string | null): Promise<ResellerAuthVerifyCodeResponse>
  exchangeBuyerGrant(grant: string): Promise<ResellerAuthSession>
  getBuyerSession(buyerToken: string): Promise<ResellerBuyerProfileResponse>
  updateBuyerProfile(
    buyerToken: string,
    input: ResellerBuyerProfileUpdateInput,
  ): Promise<ResellerBuyerProfileUpdateResponse>
  /** The buyer's email notifications; the session must have a verified mailbox. */
  getBuyerNotifications(buyerToken: string): Promise<ResellerBuyerNotificationSettingsResponse>
  updateBuyerNotification(
    buyerToken: string,
    input: ResellerBuyerNotificationUpdateInput,
  ): Promise<ResellerBuyerNotificationSettingsResponse>
  rememberBuyerSession(buyerToken: string): Promise<ResellerAuthRememberResponse>
  logoutBuyerSession(buyerToken: string, input?: ResellerAuthLogoutInput): Promise<ResellerAuthLogoutResponse>
  getBuyerPhoneConfig(buyerToken: string): Promise<ResellerPhoneConfigResponse>
  sendBuyerPhoneCode(
    buyerToken: string,
    input: ResellerPhoneSendInput,
    opts?: { clientIp?: string | null; locale?: ResellerLocale },
  ): Promise<ResellerPhoneSendResponse>
  verifyBuyerPhoneCode(
    buyerToken: string,
    input: ResellerPhoneVerifyInput,
    opts?: { clientIp?: string | null },
  ): Promise<ResellerPhoneVerifyResponse>
  listHelpArticles(params?: {
    locale?: ResellerLocale
    featured?: boolean
    category?: string
    q?: string
  }): Promise<ResellerHelpListResponse>
  getHelpArticle(slug: string, locale?: ResellerLocale): Promise<ResellerHelpDetailResponse>
  /** With `page`, one page of one tab (20 orders), plus tab counts; `order` (an order or item id) jumps to its page. Without it, the latest 50 orders. */
  listBuyerOrders(buyerToken: string, opts?: ResellerBuyerOrdersQuery): Promise<ResellerBuyerOrdersResponse>
  getBuyerOrder(orderId: string, buyerToken: string): Promise<ResellerOrderDetailResponse>
  submitOrderCredential(
    orderId: string,
    input: ResellerOrderCredentialInput,
    buyerToken: string,
  ): Promise<ResellerOrderMutationResponse>
  cancelBuyerOrder(orderId: string, buyerToken: string): Promise<ResellerOrderMutationResponse>
  /** Refunds the chosen delivered items, or every item not refunded yet when `items` is omitted. */
  refundBuyerOrder(orderId: string, buyerToken: string, items?: number[]): Promise<ResellerOrderMutationResponse>
  getBuyerRefundOptions(orderId: string, buyerToken: string): Promise<ResellerRefundOptionsResponse>
  getBuyerOriginalRefund(orderId: string, buyerToken: string): Promise<ResellerOriginalRefundResponse>
  updateBuyerOriginalRefund(
    orderId: string,
    input: ResellerOriginalRefundInput,
    buyerToken: string,
  ): Promise<ResellerOriginalRefundResponse>
}

interface JsonRequestExtras<TInput> {
  inputSchema?: { parse: (raw: unknown) => TInput }
  input?: TInput
  deriveOptions?: (validated: TInput) => ResellerRequestOptions
  skipInputValidation?: boolean
}

/** Base class encapsulating edge transport execution, optional Zod input validation, and JSON response parsing. */
export abstract class AbstractEdgeResourceClient {
  protected readonly transport: IEdgeTransport

  constructor(transport: IEdgeTransport) {
    this.transport = transport
  }

  protected async requestJson<TOutput, TInput = unknown>(
    path: string,
    responseSchema: { parse: (raw: unknown) => TOutput },
    opts: ResellerRequestOptions & JsonRequestExtras<TInput> = {},
  ): Promise<TOutput> {
    const { inputSchema, input, deriveOptions, skipInputValidation, ...requestOpts } = opts
    let finalOpts: ResellerRequestOptions = requestOpts
    if (inputSchema !== undefined) {
      const validated = skipInputValidation ? (input as TInput) : inputSchema.parse(input)
      finalOpts = {
        ...requestOpts,
        ...(deriveOptions ? deriveOptions(validated) : undefined),
        body: validated,
      }
    }
    const res = await this.transport.requestRaw(path, finalOpts)
    return parseJsonOrThrow(res, responseSchema)
  }

  protected getJson<TOutput>(
    path: string,
    responseSchema: { parse: (raw: unknown) => TOutput },
    opts: Omit<ResellerRequestOptions, 'method' | 'body'> = {},
  ): Promise<TOutput> {
    return this.requestJson(path, responseSchema, { ...opts, method: 'GET' })
  }

  protected postJson<TOutput, TInput = unknown>(
    path: string,
    responseSchema: { parse: (raw: unknown) => TOutput },
    opts: Omit<ResellerRequestOptions, 'method'> & JsonRequestExtras<TInput> = {},
  ): Promise<TOutput> {
    return this.requestJson(path, responseSchema, { ...opts, method: 'POST' })
  }
}

/** Concrete typed client for Misebako reseller store edge endpoints (`/api/v1/reseller-edge/*`). */
export class ResellerEdgeClient extends AbstractEdgeResourceClient implements IResellerClient {
  /** Subscribe to transport request lifecycle events (`request:start`, `request:complete`, `request:error`). */
  on<K extends keyof ResellerRequestEventMap>(
    event: K,
    listener: (payload: ResellerRequestEventMap[K]) => void,
  ): () => void {
    return this.transport.on(event, listener)
  }

  async fetchCatalog(params?: { etag?: string | null; locale?: ResellerLocale }): Promise<FetchCatalogResult> {
    const qs = params?.locale ? `?locale=${encodeURIComponent(params.locale)}` : ''
    const res = await this.transport.requestRaw(`/catalog${qs}`, { method: 'GET', etag: params?.etag })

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
  }

  createPriceRequest(
    input: ResellerPriceRequestCreateInput,
    quoteSessionToken: string,
    opts?: { skipInputValidation?: boolean },
  ): Promise<ResellerPriceRequestCreateResponse> {
    return this.postJson('/price-requests', resellerPriceRequestCreateResponseSchema, {
      input,
      inputSchema: resellerPriceRequestCreateInputSchema,
      skipInputValidation: opts?.skipInputValidation,
      quoteSessionToken,
      deriveOptions: validated => ({ locale: validated.locale }),
    })
  }

  getPriceRequest(id: string, quoteSessionToken: string): Promise<ResellerPriceRequestStatusResponse> {
    return this.getJson(`/price-requests/${encodeURIComponent(id)}`, resellerPriceRequestStatusResponseSchema, {
      quoteSessionToken,
    })
  }

  listConfiguredCart(quoteSessionToken: string): Promise<ResellerConfiguredCartResponse> {
    return this.getJson('/cart/configured', resellerConfiguredCartResponseSchema, {
      quoteSessionToken,
    })
  }

  editConfiguredCart(
    input: ResellerConfiguredCartEditInput,
    quoteSessionToken: string,
    opts?: { skipInputValidation?: boolean },
  ): Promise<ResellerConfiguredCartResponse> {
    return this.postJson('/cart/configured', resellerConfiguredCartResponseSchema, {
      input,
      inputSchema: resellerConfiguredCartEditInputSchema,
      skipInputValidation: opts?.skipInputValidation,
      quoteSessionToken,
    })
  }

  previewPromo(input: ResellerPromoPreviewInput, quoteSessionToken?: string): Promise<ResellerPromoPreviewResponse> {
    return this.postJson('/promo/preview', resellerPromoPreviewResponseSchema, {
      input,
      inputSchema: resellerPromoPreviewInputSchema,
      quoteSessionToken,
      deriveOptions: validated => ({ buyerToken: validated.buyerToken }),
    })
  }

  createCheckout(
    input: ResellerCheckoutCreateInput,
    idempotencyKey: string,
    quoteSessionToken?: string,
    opts?: { skipInputValidation?: boolean },
  ): Promise<ResellerCheckoutCreateResponse> {
    return this.postJson('/checkout', resellerCheckoutCreateResponseSchema, {
      input,
      inputSchema: resellerCheckoutCreateInputSchema,
      skipInputValidation: opts?.skipInputValidation,
      idempotencyKey,
      quoteSessionToken,
    })
  }

  sendBuyerOtp(input: ResellerAuthSendCodeInput, clientIp?: string | null): Promise<ResellerAuthSendCodeResponse> {
    return this.postJson('/auth/send-code', resellerAuthSendCodeResponseSchema, {
      input,
      inputSchema: resellerAuthSendCodeInputSchema,
      clientIp,
    })
  }

  verifyBuyerOtp(input: ResellerAuthVerifyCodeInput, clientIp?: string | null): Promise<ResellerAuthVerifyCodeResponse> {
    return this.postJson('/auth/verify-code', resellerAuthVerifyCodeResponseSchema, {
      input,
      inputSchema: resellerAuthVerifyCodeInputSchema,
      clientIp,
    })
  }

  exchangeBuyerGrant(grant: string): Promise<ResellerAuthSession> {
    return this.postJson('/auth/exchange', resellerAuthSessionSchema, {
      body: { grant },
    })
  }

  getBuyerSession(buyerToken: string): Promise<ResellerBuyerProfileResponse> {
    return this.getJson('/auth/session', resellerBuyerProfileResponseSchema, {
      buyerToken,
    })
  }

  updateBuyerProfile(
    buyerToken: string,
    input: ResellerBuyerProfileUpdateInput,
  ): Promise<ResellerBuyerProfileUpdateResponse> {
    return this.postJson('/auth/profile', resellerBuyerProfileUpdateResponseSchema, {
      input,
      inputSchema: resellerBuyerProfileUpdateInputSchema,
      buyerToken,
    })
  }

  getBuyerNotifications(buyerToken: string): Promise<ResellerBuyerNotificationSettingsResponse> {
    return this.getJson('/auth/notifications', resellerBuyerNotificationSettingsResponseSchema, { buyerToken })
  }

  updateBuyerNotification(
    buyerToken: string,
    input: ResellerBuyerNotificationUpdateInput,
  ): Promise<ResellerBuyerNotificationSettingsResponse> {
    return this.postJson('/auth/notifications', resellerBuyerNotificationSettingsResponseSchema, {
      input,
      inputSchema: resellerBuyerNotificationUpdateInputSchema,
      buyerToken,
    })
  }

  rememberBuyerSession(buyerToken: string): Promise<ResellerAuthRememberResponse> {
    return this.postJson('/auth/remember', resellerAuthRememberResponseSchema, {
      body: {},
      buyerToken,
    })
  }

  logoutBuyerSession(buyerToken: string, input?: ResellerAuthLogoutInput): Promise<ResellerAuthLogoutResponse> {
    return this.postJson('/auth/logout', resellerAuthLogoutResponseSchema, {
      input: input ?? {},
      inputSchema: resellerAuthLogoutInputSchema,
      buyerToken,
    })
  }

  getBuyerPhoneConfig(buyerToken: string): Promise<ResellerPhoneConfigResponse> {
    return this.getJson('/auth/phone/config', resellerPhoneConfigResponseSchema, {
      buyerToken,
    })
  }

  sendBuyerPhoneCode(
    buyerToken: string,
    input: ResellerPhoneSendInput,
    opts?: { clientIp?: string | null; locale?: ResellerLocale },
  ): Promise<ResellerPhoneSendResponse> {
    return this.postJson('/auth/phone/send', resellerPhoneSendResponseSchema, {
      input,
      inputSchema: resellerPhoneSendInputSchema,
      buyerToken,
      clientIp: opts?.clientIp,
      locale: opts?.locale,
    })
  }

  verifyBuyerPhoneCode(
    buyerToken: string,
    input: ResellerPhoneVerifyInput,
    opts?: { clientIp?: string | null },
  ): Promise<ResellerPhoneVerifyResponse> {
    return this.postJson('/auth/phone/verify', resellerPhoneVerifyResponseSchema, {
      input,
      inputSchema: resellerPhoneVerifyInputSchema,
      buyerToken,
      clientIp: opts?.clientIp,
    })
  }

  listHelpArticles(params?: {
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
    return this.getJson(`/help${suffix}`, resellerHelpListResponseSchema)
  }

  getHelpArticle(slug: string, locale?: ResellerLocale): Promise<ResellerHelpDetailResponse> {
    const qs = locale ? `?locale=${encodeURIComponent(locale)}` : ''
    return this.getJson(`/help/${encodeURIComponent(slug)}${qs}`, resellerHelpDetailResponseSchema)
  }

  listBuyerOrders(buyerToken: string, opts?: ResellerBuyerOrdersQuery): Promise<ResellerBuyerOrdersResponse> {
    const query = new URLSearchParams()
    if (opts?.page) {
      query.set('page', String(opts.page))
      if (opts.tab && opts.tab !== 'ALL') query.set('status', opts.tab)
      if (opts.order) query.set('order', opts.order)
    }
    if (opts?.q) query.set('q', opts.q)
    const legacyId = opts?.page ? undefined : opts?.q || opts?.orderId
    if (legacyId) query.set('orderId', legacyId)
    const qs = query.size ? `?${query}` : ''
    return this.getJson(`/orders${qs}`, resellerBuyerOrdersResponseSchema, {
      buyerToken,
    })
  }

  getBuyerOrder(orderId: string, buyerToken: string): Promise<ResellerOrderDetailResponse> {
    return this.getJson(`/orders/${encodeURIComponent(orderId)}`, resellerOrderDetailResponseSchema, {
      buyerToken,
    })
  }

  submitOrderCredential(
    orderId: string,
    input: ResellerOrderCredentialInput,
    buyerToken: string,
  ): Promise<ResellerOrderMutationResponse> {
    return this.postJson(`/orders/${encodeURIComponent(orderId)}/credentials`, resellerOrderMutationResponseSchema, {
      input,
      inputSchema: resellerOrderCredentialInputSchema,
      buyerToken,
    })
  }

  cancelBuyerOrder(orderId: string, buyerToken: string): Promise<ResellerOrderMutationResponse> {
    return this.postJson(`/orders/${encodeURIComponent(orderId)}/cancel`, resellerOrderMutationResponseSchema, {
      body: {},
      buyerToken,
    })
  }

  refundBuyerOrder(orderId: string, buyerToken: string, items?: number[]): Promise<ResellerOrderMutationResponse> {
    return this.postJson(`/orders/${encodeURIComponent(orderId)}/refund`, resellerOrderMutationResponseSchema, {
      input: items ? { items } : {},
      inputSchema: resellerRefundInputSchema,
      buyerToken,
    })
  }

  getBuyerRefundOptions(orderId: string, buyerToken: string): Promise<ResellerRefundOptionsResponse> {
    return this.getJson(`/orders/${encodeURIComponent(orderId)}/refund-options`, resellerRefundOptionsResponseSchema, {
      buyerToken,
    })
  }

  getBuyerOriginalRefund(orderId: string, buyerToken: string): Promise<ResellerOriginalRefundResponse> {
    return this.getJson(`/orders/${encodeURIComponent(orderId)}/original-refund`, resellerOriginalRefundResponseSchema, {
      buyerToken,
    })
  }

  updateBuyerOriginalRefund(
    orderId: string,
    input: ResellerOriginalRefundInput,
    buyerToken: string,
  ): Promise<ResellerOriginalRefundResponse> {
    return this.postJson(`/orders/${encodeURIComponent(orderId)}/original-refund`, resellerOriginalRefundResponseSchema, {
      input,
      inputSchema: resellerOriginalRefundInputSchema,
      buyerToken,
    })
  }
}

/** Factory instantiating `ResellerEdgeClient` instances with fetch or custom `IEdgeTransport`. */
export class ResellerClientFactory {
  create(options: ResellerClientOptions): ResellerEdgeClient {
    const transport =
      options.transport ?? new FetchEdgeTransport(options.upstreamOrigin, options.apiKey, options.fetcher ?? fetch)
    return new ResellerEdgeClient(transport)
  }
}

export const defaultResellerClientFactory = new ResellerClientFactory()

/** Create a typed client for Misebako reseller store edge endpoints (`/api/v1/reseller-edge/*`). */
export function createResellerClient(options: ResellerClientOptions): ResellerEdgeClient {
  return defaultResellerClientFactory.create(options)
}
