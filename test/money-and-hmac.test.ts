import { describe, expect, it } from 'vitest'
import { exactMinor, formatMoney, refundPreview, signResellerRevalidate, verifyResellerRevalidate } from '../src/index.js'

describe('@misebako/sdk core money & hmac', () => {
  it('formats and parses integer minor units accurately', () => {
    expect(exactMinor('12.50', 'USD')).toBe(1250n)
    expect(formatMoney(1250n, 'USD', 'en-US')).toBe('USD 12.50')
    expect(() => exactMinor('1.234', 'USD')).toThrow()
  })

  it('previews partial refunds with cumulative rounding and the server minimum', () => {
    const details = { currency: 'USD', available: '500', minimum: '50', principal: '500', gross: '400', paid: '1' }
    expect(refundPreview('0.50', details)).toEqual({ minor: 50n, output: 40n, canRequest: true, valid: true })
    expect(refundPreview('0.51', details).output).toBe(41n)
    expect(refundPreview('5.00', details).valid).toBe(true)
    for (const input of ['0.49', '5.01', '0.501', '']) expect(refundPreview(input, details).valid).toBe(false)
    expect(refundPreview('0.50', { ...details, available: '49' }).canRequest).toBe(false)
    expect(refundPreview('1.00', { ...details, principal: '0' })).toEqual({ minor: 100n, output: 0n, canRequest: false, valid: false })
    expect(refundPreview('1.00', { ...details, gross: '0' }).canRequest).toBe(false)
    expect(refundPreview('0.01', { ...details, gross: '1', minimum: undefined }).valid).toBe(false)
  })

  it('signs and verifies revalidate payloads and rejects stale timestamps', async () => {
    const secret = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'
    const now = 1_700_000_000_000
    const body = JSON.stringify({ resellerId: '11111111-1111-4111-8111-111111111111', revision: 3, timestamp: now })
    const sig = await signResellerRevalidate(secret, now, body)
    expect(await verifyResellerRevalidate(secret, now, body, sig, 300_000, now + 5000)).toBe(true)
    expect(await verifyResellerRevalidate(secret, now, body, sig, 300_000, now + 600_000)).toBe(false)
    expect(await verifyResellerRevalidate(secret, now, `${body} `, sig, 300_000, now)).toBe(false)
  })
})
