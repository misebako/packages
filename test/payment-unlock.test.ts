import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MantineProvider } from '@mantine/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LockedPaymentMethodCard, PaymentMethodChoice } from '../src/checkout/payment-unlock.js'
import { EmailCodeSignIn, type EmailCodeSignInLabels } from '../src/primitives/email-code-sign-in.js'
import { clearUnlockMethod, consumeUnlockMethod, readUnlockMethod, rememberUnlockMethod } from '../src/checkout/unlock-intent.js'

class MemoryStorage {
  private values = new Map<string, string>()
  getItem(key: string) { return this.values.get(key) ?? null }
  setItem(key: string, value: string) { this.values.set(key, value) }
  removeItem(key: string) { this.values.delete(key) }
}

const render = (node: ReturnType<typeof createElement>) =>
  renderToStaticMarkup(createElement(MantineProvider, null, node))

describe('unlock intent', () => {
  beforeEach(() => { vi.stubGlobal('sessionStorage', new MemoryStorage()) })
  afterEach(() => { vi.unstubAllGlobals() })

  it('restores the chosen method once per checkout', () => {
    rememberUnlockMethod('cart', 'alipay', 1_000)
    rememberUnlockMethod('desk:abc', 'plugin:wechat', 1_000)
    expect(readUnlockMethod('cart', 60_000, 2_000)).toBe('alipay')
    expect(consumeUnlockMethod('cart', 60_000, 2_000)).toBe('alipay')
    expect(consumeUnlockMethod('cart', 60_000, 2_000)).toBeNull()
    expect(readUnlockMethod('desk:abc', 60_000, 2_000)).toBe('plugin:wechat')
    clearUnlockMethod('desk:abc')
    expect(readUnlockMethod('desk:abc', 60_000, 2_000)).toBeNull()
  })

  it('drops stale, future-dated, malformed and unsafe entries', () => {
    rememberUnlockMethod('cart', 'alipay', 1_000)
    expect(readUnlockMethod('cart', 60_000, 100_000)).toBeNull()
    rememberUnlockMethod('cart', 'alipay', 5_000)
    expect(readUnlockMethod('cart', 60_000, 1_000)).toBeNull()
    sessionStorage.setItem('misebako.unlock-method.cart', '{not json')
    expect(readUnlockMethod('cart')).toBeNull()
    rememberUnlockMethod('cart', '<script>', 1_000)
    expect(readUnlockMethod('cart', 60_000, 2_000)).toBeNull()
  })

  it('works without sessionStorage', () => {
    vi.stubGlobal('sessionStorage', undefined)
    expect(() => rememberUnlockMethod('cart', 'alipay')).not.toThrow()
    expect(consumeUnlockMethod('cart')).toBeNull()
  })
})

describe('PaymentMethodChoice', () => {
  it('keeps the selected radio and its fee description when payment is busy', () => {
    const html = render(createElement(PaymentMethodChoice, {
      group: 'payment', value: 'crypto', name: 'Crypto', checked: true, disabled: true, onSelect: () => {},
      fee: { label: 'No Fee', free: true }, detail: 'Payment Page',
    }))
    expect(html).toMatch(/<input [^>]*type="radio"[^>]*aria-label="Crypto"[^>]*checked=""/)
    expect(html).toMatch(/<input [^>]*disabled=""/)
    const description = html.match(/aria-describedby="([^"]+) ([^"]+)"/)
    expect(description).not.toBeNull()
    expect(html).toContain(`id="${description![1]}" class="misebako-method-fee" data-free="true">No Fee`)
    expect(html).toContain(`id="${description![2]}" class="misebako-method-detail">Payment Page`)
  })
})

describe('LockedPaymentMethodCard', () => {
  it('is a button that names the fix when it can be unlocked', () => {
    const html = render(createElement(LockedPaymentMethodCard, {
      name: 'Alipay', fee: { label: 'Fee: 6%', free: false }, detail: 'QR code', reason: 'login_required', reasonLabel: 'Sign in to use', onUnlock: () => {},
    }))
    expect(html).toMatch(/<button type="button" class="misebako-locked-method"/)
    expect(html).toContain('data-reason="login_required"')
    expect(html).toContain('class="misebako-method-fee">Fee: 6%')
    expect(html).toContain('Sign in to use')
    expect(html).toContain('misebako-locked-method-chevron')
  })

  it('renders a static card without an unlock action', () => {
    const html = render(createElement(LockedPaymentMethodCard, {
      name: 'WeChat Pay', reason: 'phone_required', reasonLabel: 'Verify phone to use',
    }))
    expect(html).toMatch(/<div class="misebako-locked-method"[^>]*data-static=""/)
    expect(html).not.toContain('<button')
    expect(html).not.toContain('misebako-locked-method-chevron')
  })
})

describe('EmailCodeSignIn', () => {
  const labels: EmailCodeSignInLabels = {
    emailLabel: 'Email', emailPlaceholder: 'you@example.com', continue: 'Continue', checkingEmail: 'Checking',
    codeLabel: 'Code', codeSent: email => `Sent to ${email}`, verify: 'Verify', verifying: 'Verifying',
    resend: 'Resend', resendIn: seconds => `Resend in ${seconds}s`, startOver: 'Start over',
    invalidCodeLength: 'Enter 6 digits', redirecting: 'Redirecting',
    botCheck: { failed: 'Failed', unavailable: 'Unavailable', retry: 'Retry', reload: 'Reload' },
  }

  it('starts on the email step with the checkout email filled in', () => {
    const html = render(createElement(EmailCodeSignIn, {
      locale: 'en-US', botCheck: { enabled: false }, botScene: 'login', initialEmail: 'buyer@example.com', labels,
      formatError: code => code,
      onStart: async () => ({ kind: 'code' as const }),
      onVerify: async () => ({ kind: 'signed_in' as const }),
      onSignedIn: () => {}, onRedirect: () => {},
    }))
    expect(html).toContain('value="buyer@example.com"')
    expect(html).toContain('Continue')
    expect(html).not.toContain('Verify')
  })
})
