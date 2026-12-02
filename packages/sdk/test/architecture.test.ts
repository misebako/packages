import { describe, expect, it, vi } from 'vitest'
import {
  AbstractEdgeResourceClient,
  createEdgeRequester,
  createResellerClient,
  FetchEdgeTransport,
  parseJsonOrThrow,
  parseResellerError,
  ResellerAuthError,
  ResellerClientError,
  ResellerClientFactory,
  ResellerEdgeClient,
  ResellerUnavailableError,
  ResellerValidationError,
  type IEdgeTransport,
  type IResellerClient,
  type ResellerRequestEventMap,
} from '../src/client/index.js'
import { HmacSha256WebhookSigner, type IWebhookSigner } from '../src/core/hmac.js'
import {
  AbstractQuoteFieldValidator,
  CredentialQuoteFieldValidator,
  IntegerStepQuoteFieldValidator,
  QuoteFieldValidatorFactory,
  SelectQuoteFieldValidator,
  TextQuoteFieldValidator,
} from '../src/domain/quote-form.js'
import { z } from 'zod'

describe('@misebako/sdk error hierarchy', () => {
  it('narrows with ResellerClientError.is and preserves Error/ResellerClientError compatibility', () => {
    const authErr = new ResellerAuthError(401, 'invalid_key')
    const unavailErr = new ResellerUnavailableError('reseller_disabled', 'Offline')
    const valErr = new ResellerValidationError(422, 'bad_state')

    expect(authErr).toBeInstanceOf(Error)
    expect(authErr).toBeInstanceOf(ResellerClientError)
    expect(authErr).toBeInstanceOf(ResellerAuthError)
    expect(authErr.name).toBe('ResellerClientError')
    expect(unavailErr).toBeInstanceOf(ResellerUnavailableError)
    expect(unavailErr.status).toBe(503)
    expect(unavailErr.message).toBe('Offline')
    expect(valErr).toBeInstanceOf(ResellerValidationError)
    expect(valErr.status).toBe(422)

    expect(ResellerClientError.is(authErr)).toBe(true)
    expect(ResellerClientError.is(authErr, 'invalid_key')).toBe(true)
    expect(ResellerClientError.is(authErr, 'other_code')).toBe(false)
    expect(ResellerClientError.is(new Error('plain'))).toBe(false)
    expect(ResellerClientError.is({ status: 401, code: 'invalid_key' })).toBe(false)
  })

  it('instantiates semantic subclasses in parseResellerError by HTTP status', async () => {
    const err401 = await parseResellerError(new Response(JSON.stringify({ code: 'invalid_key', detail: 'Bad key' }), { status: 401 }))
    expect(err401).toBeInstanceOf(ResellerAuthError)
    expect(err401.code).toBe('invalid_key')
    expect(err401.message).toBe('Bad key')

    const err403 = await parseResellerError(new Response(JSON.stringify({ error: 'forbidden' }), { status: 403 }))
    expect(err403).toBeInstanceOf(ResellerAuthError)
    expect(err403.code).toBe('forbidden')

    const err503 = await parseResellerError(new Response(JSON.stringify({ code: 'reseller_disabled' }), { status: 503 }))
    expect(err503).toBeInstanceOf(ResellerUnavailableError)
    expect(err503.status).toBe(503)

    const err400 = await parseResellerError(new Response(JSON.stringify({ code: 'bad_input', title: 'Invalid' }), { status: 400 }))
    expect(err400).toBeInstanceOf(ResellerValidationError)
    expect(err400.message).toBe('Invalid')

    const err422 = await parseResellerError(new Response('not-json', { status: 422 }))
    expect(err422).toBeInstanceOf(ResellerValidationError)
    expect(err422.code).toBe('http_422')

    const err500 = await parseResellerError(new Response(JSON.stringify({ code: 'internal' }), { status: 500 }))
    expect(err500).toBeInstanceOf(ResellerClientError)
    expect(err500).not.toBeInstanceOf(ResellerAuthError)
    expect(err500).not.toBeInstanceOf(ResellerUnavailableError)
    expect(err500).not.toBeInstanceOf(ResellerValidationError)
  })
})

describe('@misebako/sdk transport & client hierarchy', () => {
  it('emits request lifecycle events on FetchEdgeTransport and stops cleanly after unsubscribe', async () => {
    const started: ResellerRequestEventMap['request:start'][] = []
    const completed: ResellerRequestEventMap['request:complete'][] = []
    const errored: ResellerRequestEventMap['request:error'][] = []

    const transport = new FetchEdgeTransport('https://store.example.com/', 'mbk_key', async (_url, init) => {
      if (init?.method === 'POST') throw new TypeError('network down')
      return new Response(JSON.stringify({ categories: [], articles: [] }), { status: 200 })
    })

    const offStart = transport.on('request:start', e => started.push(e))
    const offComplete = transport.on('request:complete', e => completed.push(e))
    const offError = transport.on('request:error', e => errored.push(e))

    const okRes = await transport.requestRaw('/help', { method: 'GET' })
    expect(okRes.status).toBe(200)
    expect(started).toEqual([
      {
        method: 'GET',
        path: '/help',
        url: 'https://store.example.com/api/v1/reseller-edge/help',
        hasBody: false,
      },
    ])
    expect(completed).toHaveLength(1)
    expect(completed[0]).toMatchObject({ method: 'GET', path: '/help', status: 200, ok: true })
    expect(completed[0]!.durationMs).toBeGreaterThanOrEqual(0)

    await expect(transport.requestRaw('/auth/remember', { method: 'POST', body: {} })).rejects.toThrow('network down')
    expect(errored).toHaveLength(1)
    expect(errored[0]).toMatchObject({ method: 'POST', path: '/auth/remember' })
    expect(errored[0]!.error).toBeInstanceOf(TypeError)

    offStart()
    offStart() // idempotent double unsubscribe
    offComplete()
    offError()

    await transport.requestRaw('/help', { method: 'GET' })
    expect(started).toHaveLength(2) // second call was POST before unsubscribe, third was unsubscribed
    expect(completed).toHaveLength(1)
  })

  it('keeps createEdgeRequester and parseJsonOrThrow compatible', async () => {
    const requester = createEdgeRequester('https://store.example.com', 'mbk_key', async () => {
      return new Response(JSON.stringify({ value: 42 }), { status: 200 })
    })
    const res = await requester('/ping')
    expect(await parseJsonOrThrow(res, z.object({ value: z.number() }))).toEqual({ value: 42 })

    const errRequester = createEdgeRequester('https://store.example.com', 'mbk_key', async () => {
      return new Response(JSON.stringify({ code: 'bad_req' }), { status: 400 })
    })
    await expect(parseJsonOrThrow(await errRequester('/bad'), z.object({}))).rejects.toBeInstanceOf(ResellerValidationError)
  })

  it('instantiates ResellerEdgeClient via ResellerClientFactory and prevents transport calls on invalid Zod input', async () => {
    const fetcher = vi.fn<typeof fetch>(async () => Response.json({ details: null }))
    const factory = new ResellerClientFactory()
    const client: IResellerClient = factory.create({
      upstreamOrigin: 'https://store.example.com',
      apiKey: 'mbk_key',
      fetcher,
    })

    expect(client).toBeInstanceOf(ResellerEdgeClient)
    expect(client).toBeInstanceOf(AbstractEdgeResourceClient)

    const edgeClient = createResellerClient({
      upstreamOrigin: 'https://store.example.com',
      apiKey: 'mbk_key',
      fetcher,
    })
    const events: string[] = []
    edgeClient.on('request:start', e => events.push(`start:${e.path}`))
    edgeClient.on('request:complete', e => events.push(`complete:${e.status}`))

    await expect(
      edgeClient.updateBuyerOriginalRefund(
        '11111111-1111-4111-8111-111111111111',
        { action: 'request', amountMinor: '0' },
        'buyer-tok',
      ),
    ).rejects.toThrow()
    expect(fetcher).not.toHaveBeenCalled()
    expect(events).toEqual([])

    await edgeClient.getBuyerOriginalRefund('11111111-1111-4111-8111-111111111111', 'buyer-tok')
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(events).toEqual([
      'start:/orders/11111111-1111-4111-8111-111111111111/original-refund',
      'complete:200',
    ])
  })

  it('supports custom AbstractEdgeResourceClient subclasses with a custom IEdgeTransport', async () => {
    class CustomClient extends AbstractEdgeResourceClient {
      ping(): Promise<{ ok: boolean }> {
        return this.getJson('/ping', z.object({ ok: z.boolean() }))
      }
    }
    const transport: IEdgeTransport = {
      async requestRaw() {
        return Response.json({ ok: true })
      },
      on() {
        return () => {}
      },
    }
    const custom = new CustomClient(transport)
    expect(await custom.ping()).toEqual({ ok: true })
  })
})

describe('@misebako/sdk quote-form validators & factory', () => {
  it('validates each field type through concrete QuoteFieldValidator implementations', () => {
    const select = new SelectQuoteFieldValidator()
    const integerStep = new IntegerStepQuoteFieldValidator()
    const credential = new CredentialQuoteFieldValidator()
    const text = new TextQuoteFieldValidator()

    expect(select).toBeInstanceOf(AbstractQuoteFieldValidator)
    expect(select.validate({ key: 'r', label: 'R', type: 'select', options: ['US'] }, 'US')).toBe(true)
    expect(select.validate({ key: 'r', label: 'R', type: 'select', options: ['US'] }, 'JP')).toBe(false)
    expect(select.validate({ key: 'r', label: 'R', type: 'select', options: ['US'], optional: true }, '  ')).toBe(true)

    expect(integerStep.validate({ key: 'q', label: 'Q', type: 'integer_step', min: 10, max: 30, step: 10 }, '20')).toBe(true)
    expect(integerStep.validate({ key: 'q', label: 'Q', type: 'integer_step', min: 10, max: 30, step: 10 }, '25')).toBe(false)

    expect(credential.validate({ key: 'c', label: 'C', type: 'credential', maxLength: 5 }, '12345')).toBe(true)
    expect(credential.validate({ key: 'c', label: 'C', type: 'credential', maxLength: 5 }, '123456')).toBe(false)

    expect(text.validate({ key: 't', label: 'T', type: 'text' }, 'ok')).toBe(true)
    expect(text.validate({ key: 't', label: 'T', type: 'text' }, 'bad\u0007bell')).toBe(false)
  })

  it('resolves validators cleanly from QuoteFieldValidatorFactory', () => {
    const factory = new QuoteFieldValidatorFactory()
    expect(factory.get('select')).toBeInstanceOf(SelectQuoteFieldValidator)
    expect(factory.get('integer_step')).toBeInstanceOf(IntegerStepQuoteFieldValidator)
    expect(factory.get('credential')).toBeInstanceOf(CredentialQuoteFieldValidator)
    expect(factory.get('text')).toBeInstanceOf(TextQuoteFieldValidator)
  })
})

describe('@misebako/sdk webhook signer', () => {
  it('signs and verifies payloads via HmacSha256WebhookSigner', async () => {
    const signer: IWebhookSigner = new HmacSha256WebhookSigner()
    const secret = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'
    const now = 1_700_000_000_000
    const body = JSON.stringify({ event: 'catalog.revalidate' })
    const sig = await signer.sign(secret, now, body)

    expect(sig).toMatch(/^[0-9a-f]{64}$/)
    expect(await signer.verify(secret, now, body, sig, 60_000, now + 10_000)).toBe(true)
    expect(await signer.verify(secret, now, body, sig, 60_000, now + 120_000)).toBe(false)
    expect(await signer.verify(secret, now, body, 'not-hex', 60_000, now)).toBe(false)
    await expect(signer.sign(btoa('short-secret'), now, body)).rejects.toThrow(RangeError)
    const b64Secret = btoa('0123456789abcdef0123456789abcdef')
    const b64Sig = await signer.sign(b64Secret, now, body)
    expect(await signer.verify(b64Secret, now, body, b64Sig, 60_000, now)).toBe(true)
  })
})
