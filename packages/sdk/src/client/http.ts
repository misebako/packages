import { parseResellerError } from './errors.js'

export interface ResellerRequestOptions {
  method?: 'GET' | 'POST'
  body?: unknown
  buyerToken?: string
  quoteSessionToken?: string
  idempotencyKey?: string
  locale?: string
  clientIp?: string | null
  etag?: string | null
}

export function createEdgeRequester(base: string, apiKey: string, fetcher: typeof fetch) {
  const cleanBase = base.replace(/\/+$/, '')

  return async function requestRaw(path: string, opts: ResellerRequestOptions = {}): Promise<Response> {
    const headers = new Headers({
      Authorization: `Bearer ${apiKey}`,
      Accept: 'application/json',
    })
    if (opts.etag) headers.set('If-None-Match', opts.etag)
    if (opts.buyerToken) headers.set('X-Reseller-Buyer-Token', opts.buyerToken)
    if (opts.quoteSessionToken) headers.set('X-Reseller-Quote-Session', opts.quoteSessionToken)
    if (opts.idempotencyKey) headers.set('Idempotency-Key', opts.idempotencyKey)
    if (opts.locale) headers.set('Accept-Language', opts.locale)
    if (opts.clientIp) headers.set('X-Forwarded-For', opts.clientIp)

    let bodyStr: string | undefined
    if (opts.body !== undefined) {
      headers.set('Content-Type', 'application/json')
      bodyStr = JSON.stringify(opts.body)
    }

    return fetcher(`${cleanBase}/api/v1/reseller-edge${path}`, {
      method: opts.method ?? (opts.body !== undefined ? 'POST' : 'GET'),
      headers,
      body: bodyStr,
    })
  }
}

export async function parseJsonOrThrow<T>(
  res: Response,
  parser: { parse: (raw: unknown) => T },
): Promise<T> {
  if (!res.ok) throw await parseResellerError(res)
  return parser.parse(await res.json())
}
