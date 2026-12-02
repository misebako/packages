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

/** Lifecycle events emitted by an `IEdgeTransport` during HTTP execution. */
export interface ResellerRequestEventMap {
  'request:start': {
    readonly method: 'GET' | 'POST'
    readonly path: string
    readonly url: string
    readonly hasBody: boolean
  }
  'request:complete': {
    readonly method: 'GET' | 'POST'
    readonly path: string
    readonly url: string
    readonly status: number
    readonly ok: boolean
    readonly durationMs: number
  }
  'request:error': {
    readonly method: 'GET' | 'POST'
    readonly path: string
    readonly url: string
    readonly error: unknown
    readonly durationMs: number
  }
}

/** Transport abstraction for reseller edge API calls with lifecycle event subscription. */
export interface IEdgeTransport {
  requestRaw(path: string, opts?: ResellerRequestOptions): Promise<Response>
  on<K extends keyof ResellerRequestEventMap>(
    event: K,
    listener: (payload: ResellerRequestEventMap[K]) => void,
  ): () => void
}

type ListenerBuckets = {
  [K in keyof ResellerRequestEventMap]: Set<(payload: ResellerRequestEventMap[K]) => void>
}

/** Fetch-backed `IEdgeTransport` emitting request lifecycle events with zero overhead when unsubscribed. */
export class FetchEdgeTransport implements IEdgeTransport {
  private readonly cleanBase: string
  private readonly apiKey: string
  private readonly fetcher: typeof fetch
  private readonly listeners: ListenerBuckets = {
    'request:start': new Set(),
    'request:complete': new Set(),
    'request:error': new Set(),
  }
  private totalListeners = 0

  constructor(base: string, apiKey: string, fetcher: typeof fetch = fetch) {
    this.cleanBase = base.replace(/\/+$/, '')
    this.apiKey = apiKey
    this.fetcher = fetcher
  }

  on<K extends keyof ResellerRequestEventMap>(
    event: K,
    listener: (payload: ResellerRequestEventMap[K]) => void,
  ): () => void {
    const bucket = this.listeners[event]
    if (!bucket.has(listener)) {
      bucket.add(listener)
      this.totalListeners += 1
    }
    return () => {
      if (bucket.delete(listener)) {
        this.totalListeners -= 1
      }
    }
  }

  async requestRaw(path: string, opts: ResellerRequestOptions = {}): Promise<Response> {
    const headers = new Headers({
      Authorization: `Bearer ${this.apiKey}`,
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

    const method = opts.method ?? (opts.body !== undefined ? 'POST' : 'GET')
    const url = `${this.cleanBase}/api/v1/reseller-edge${path}`
    const init: RequestInit = { method, headers, body: bodyStr }

    if (this.totalListeners === 0) {
      return this.fetcher(url, init)
    }

    const startedAt = Date.now()
    this.emit('request:start', { method, path, url, hasBody: bodyStr !== undefined })
    try {
      const res = await this.fetcher(url, init)
      this.emit('request:complete', {
        method,
        path,
        url,
        status: res.status,
        ok: res.ok,
        durationMs: Date.now() - startedAt,
      })
      return res
    } catch (error) {
      this.emit('request:error', {
        method,
        path,
        url,
        error,
        durationMs: Date.now() - startedAt,
      })
      throw error
    }
  }

  private emit<K extends keyof ResellerRequestEventMap>(event: K, payload: ResellerRequestEventMap[K]): void {
    const bucket = this.listeners[event]
    if (bucket.size === 0) return
    for (const listener of [...bucket]) {
      listener(payload)
    }
  }
}

export function createEdgeRequester(base: string, apiKey: string, fetcher: typeof fetch) {
  const transport = new FetchEdgeTransport(base, apiKey, fetcher)
  return (path: string, opts?: ResellerRequestOptions): Promise<Response> => transport.requestRaw(path, opts)
}

export async function parseJsonOrThrow<T>(
  res: Response,
  parser: { parse: (raw: unknown) => T },
): Promise<T> {
  if (!res.ok) throw await parseResellerError(res)
  return parser.parse(await res.json())
}
