import { createElement, useState } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MantineProvider } from '@mantine/core'
import { describe, expect, it, vi } from 'vitest'
import { OtpCodeInput } from '../src/primitives/otp-input.js'
import { initialPhoneVerification, reducePhoneVerification } from '../src/primitives/phone-verification-state.js'
import { HomeHero, type SharedHomeHeroProps } from '../src/storefront/home-hero.js'
import { CheckoutAmounts } from '../src/checkout/checkout-amounts.js'

interface Digit {
  value: string
  onChange(event: { currentTarget: { value: string } }): void
  onKeyDown(event: { key: string; preventDefault(): void }): void
  onPaste(event: { clipboardData: { getData: () => string }; preventDefault(): void }): void
}

type Interaction = (fields: Digit[], value: string, setValue: (next: string) => void) => void

function exerciseOtp(initial: string, steps: Interaction[]) {
  const completed = vi.fn()
  function Probe() {
    const [value, setValue] = useState(initial)
    const [index, setIndex] = useState(0)
    const field = OtpCodeInput({ value, onChange: setValue, onComplete: completed })
    const fields = field.props.children[1].props.children.map((digit: { props: Digit }) => digit.props)
    if (steps[index]) {
      steps[index](fields, value, setValue)
      setIndex(index + 1)
    }
    return null
  }
  vi.stubGlobal('requestAnimationFrame', () => 0)
  try { renderToStaticMarkup(createElement(Probe)) }
  finally { vi.unstubAllGlobals() }
  return completed.mock.calls.map(([code]) => code)
}

const erase = (field: Digit) => field.onKeyDown({ key: 'Backspace', preventDefault() {} })
const enter = (field: Digit, value: string) => field.onChange({ currentTarget: { value } })
const paste = (field: Digit, text: string) => field.onPaste({ clipboardData: { getData: () => text }, preventDefault() {} })
const cells = (fields: Digit[]) => fields.map(field => field.value)

describe('shared verification controls', () => {
  it('keeps later OTP digits in their cells while correcting a middle digit', () => {
    expect(exerciseOtp('123456', [
      fields => erase(fields[2]),
      (fields, value) => {
        expect(cells(fields)).toEqual(['1', '2', '', '4', '5', '6'])
        expect(value).toBe('12456')
        enter(fields[2], '9')
      },
      (fields, value) => { expect(cells(fields).join('')).toBe('129456'); expect(value).toBe('129456') },
    ])).toEqual(['129456'])
  })

  it('honors a controlled reset, partial paste and whole-code autofill', () => {
    expect(exerciseOtp('123456', [
      fields => erase(fields[2]),
      (_fields, _value, setValue) => setValue(''),
      (fields, _value, setValue) => { expect(cells(fields)).toEqual(Array(6).fill('')); setValue('12456') },
      fields => { expect(cells(fields)).toEqual(['1', '2', '4', '5', '6', '']); paste(fields[2], '7-8') },
      fields => { expect(cells(fields)).toEqual(['1', '2', '7', '8', '6', '']); paste(fields[3], '321 654') },
      fields => { expect(cells(fields).join('')).toBe('321654'); enter(fields[0], '987654') },
      (_fields, value) => expect(value).toBe('987654'),
    ])).toEqual(['321654', '987654'])
  })

  it('connects each digit to the actual error and description nodes', () => {
    const html = renderToStaticMarkup(createElement(MantineProvider, null, createElement(OtpCodeInput, {
      value: '', onChange: () => undefined, label: 'Code', description: 'Six digits', error: 'Try again',
    })))
    expect(html.match(/aria-invalid="true"/g)).toHaveLength(6)
    const references = [...html.matchAll(/aria-describedby="([^"]+)"/g)].map(match => match[1])
    expect(references).toHaveLength(6)
    expect(new Set(references).size).toBe(1)
    for (const id of references[0].split(' ')) expect(html).toContain(`id="${id}"`)
  })

  it('locks the sent target until edit, retaining cooldown and the old-phone ticket', () => {
    const challenge = {
      purpose: 'rebind_old' as const, challengeId: 'old', callingCode: '1',
      phoneMask: '+1 ***0001', codeLength: 6, cooldownSeconds: 30, expiresAt: '2027-01-01T00:00:00Z',
    }
    let state = initialPhoneVerification('bind')
    state = reducePhoneVerification(state, { type: 'configure', verified: true, callingCode: '1' })
    state = reducePhoneVerification(state, { type: 'sent', challenge })
    expect(reducePhoneVerification(state, { type: 'changeNumber' })).toBe(state)
    state = reducePhoneVerification(state, { type: 'verifiedOld', ticket: 'mock-rebind-ticket' })
    expect(state).toMatchObject({ step: 'rebind_new', challenge: null, cooldown: 0 })
    state = reducePhoneVerification(state, { type: 'phoneNumber', value: '2025550100' })
    state = reducePhoneVerification(state, { type: 'sent', challenge: { ...challenge, purpose: 'rebind_new', challengeId: 'for-A' } })
    state = reducePhoneVerification(state, { type: 'code', value: '123456' })
    expect(reducePhoneVerification(state, { type: 'phoneNumber', value: '2025550101' })).toBe(state)
    expect(reducePhoneVerification(state, { type: 'callingCode', value: '86' })).toBe(state)
    state = reducePhoneVerification(state, { type: 'changeNumber' })
    expect(state).toMatchObject({ step: 'rebind_new', challenge: null, code: '', cooldown: 30, rebindTicket: 'mock-rebind-ticket' })
    expect(reducePhoneVerification(state, { type: 'code', value: '123456' })).toBe(state)
    state = reducePhoneVerification(state, { type: 'phoneNumber', value: '2025550101' })
    expect(reducePhoneVerification(state, { type: 'tick' })).toMatchObject({ cooldown: 29, phoneNumber: '2025550101' })
    expect(reducePhoneVerification(state, { type: 'reset', mode: 'bind' })).toEqual(initialPhoneVerification('bind'))
  })
})

describe('storefront hero', () => {
  const hero: SharedHomeHeroProps = {
    eyebrow: 'Store', title: 'Catalog', highlight: 'Featured', description: 'Introduction',
    bullets: [{ strong: 'One feature', detail: 'Details' }], bulletsHeading: 'Store Highlights',
    primaryCta: 'Browse Products', secondaryCta: 'Help', panelTitle: 'Quick Search',
    searchPlaceholder: 'Find products', searchButtonLabel: 'Search', categoriesHeading: 'Categories', allProductsChip: 'All', categories: [],
  }
  const render = (props: SharedHomeHeroProps) => renderToStaticMarkup(createElement(MantineProvider, null, createElement(HomeHero, props)))

  it('places a single search after the headline and collapses the mobile highlights by default', () => {
    const html = render(hero)
    expect(html.match(/role="search"/g)).toHaveLength(1)
    expect(html.indexOf('</h1>')).toBeLessThan(html.indexOf('role="search"'))
    expect(html.indexOf('role="search"')).toBeLessThan(html.indexOf('Introduction'))
    expect(html).toMatch(/<details class="misebako-hero-disclosure"><summary>Store Highlights<\/summary>/)
  })

  it('omits both versions of the highlights when disabled', () => {
    const html = render({ ...hero, bullets: [] })
    expect(html).not.toContain('<details')
    expect(html).not.toContain('misebako-hero-highlights-wide')
    expect(html).toContain('role="search"')
  })
})

describe('CheckoutAmounts', () => {
  const render = (reviewed: boolean) => renderToStaticMarkup(createElement(MantineProvider, null, createElement(CheckoutAmounts, {
    total: 3000n, currency: 'USD', locale: 'en-US', reviewed, calculator: true, discount: { code: 'SAVE', savings: 300n },
    labels: { subtotal: 'Subtotal', savings: 'Promo Discount', holdAmount: 'Order Total', cartTotal: 'Order Total' },
  })))

  it('formats the subtotal and discount the same way as the total', () => {
    for (const reviewed of [false, true]) {
      const amounts = [...render(reviewed).matchAll(/<dd[^>]*>(?:<[^>]+>)*([^<]+)/g)].map(match => match[1])
      const style = (value: string) => value.includes('$') ? 'symbol' : 'code'
      expect(new Set(amounts.map(style)).size, `${reviewed}: ${amounts.join(' | ')}`).toBe(1)
    }
  })

  it('lists each applied discount on its own row, in pricing order, under the full subtotal', () => {
    const html = renderToStaticMarkup(createElement(MantineProvider, null, createElement(CheckoutAmounts, {
      total: 7600n, currency: 'CNY', locale: 'en-US', reviewed: true,
      discounts: [
        { kind: 'promo', code: 'SAVE5', savings: 500n },
        { kind: 'sale', savings: 1000n },
        { kind: 'wholesale', savings: 0n },
        { kind: 'member', savings: 900n },
      ],
    })))
    const terms = [...html.matchAll(/<dt[^>]*>(.*?)<\/dt>/g)].map(match => match[1]!.replace(/<[^>]+>/g, ''))
    expect(terms).toEqual(['Subtotal', 'Product Promotion', 'Member Discount', 'Promo Code (SAVE5)', 'Total'])
    const amounts = [...html.matchAll(/<dd[^>]*>(?:<[^>]+>)*([^<]+)/g)].map(match => match[1])
    expect(amounts.slice(0, 4).map(value => value!.replace(/[^\d.−]/g, ''))).toEqual(['100.00', '−10.00', '−9.00', '−5.00'])
  })

  it('shows the legacy single discount as a promo code row', () => {
    const html = render(true)
    expect(html).toContain('Promo Code')
    expect(html).toContain('(SAVE)')
  })
})

describe('HomeHero category chips', () => {
  it('styles every chip as a neutral link, not a selected filter', () => {
    const html = renderToStaticMarkup(createElement(MantineProvider, null, createElement(HomeHero, {
      eyebrow: 'Store', title: 'Catalog', highlight: 'Featured', description: 'Introduction', bullets: [],
      categories: [{ slug: 'passes', name: 'Passes' }], categoriesHeading: 'Categories', allProductsChip: 'All',
    } as unknown as SharedHomeHeroProps)))
    expect(html).toMatch(/href="\/products\?category=passes"[^>]*data-variant="default"|data-variant="default"[^>]*href="\/products\?category=passes"/)
  })
})
