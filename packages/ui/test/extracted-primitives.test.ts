import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MantineProvider } from '@mantine/core'
import { describe, expect, it } from 'vitest'
import { OriginalRefundCard, originalRefundStateTone } from '../src/orders/original-refund.js'
import { OfferPrice } from '../src/storefront/offer-price.js'
import { ProductDetailLayout, VariantSelector } from '../src/storefront/product-detail.js'
import {
  DisplayCurrencyProvider,
  filterLiveDisplayRates,
  resolveDisplayCurrency,
  useDisplayCurrency,
  type DisplayCurrencyRate,
} from '../src/primitives/display-currency.js'
import { FaqAccordion, InfoArticleLayout } from '../src/storefront/info-page.js'
import { AccountAvatar } from '../src/primitives/account-avatar.js'
import { AccountProfileCard } from '../src/primitives/account-profile-card.js'

const wrap = (node: ReturnType<typeof createElement>) =>
  renderToStaticMarkup(createElement(MantineProvider, { children: node }))

describe('extracted shared UI primitives', () => {
  it('maps original-refund states to semantic StatusBadge tones and renders buyer summary', () => {
    expect(originalRefundStateTone('SUCCEEDED')).toBe('success')
    expect(originalRefundStateTone('PENDING')).toBe('progress')
    expect(originalRefundStateTone('FAILED')).toBe('danger')
    expect(originalRefundStateTone('WITHDRAWN')).toBe('neutral')
    expect(originalRefundStateTone('AVAILABLE')).toBe('info')

    const markup = wrap(
      createElement(OriginalRefundCard, {
        details: {
          state: 'AVAILABLE',
          currency: 'USD',
          wireCurrency: 'JPY',
          available: '1000',
          principal: '1000',
          gross: '1000',
          paid: '1500',
        },
        locale: 'en-US',
        labels: {
          title: 'Original Payment Refund',
          stateLabel: 'Available',
          amount: 'Refund Amount',
          channelAmount: 'Payment Channel Amount',
          available: 'Available',
          request: 'Request Refund',
          closeRequest: 'Close & Refund',
          withdraw: 'Withdraw',
          back: 'Back',
          requestHint: 'Enter refund amount.',
          closeHint: 'This closes the order.',
          withdrawHint: 'Withdraw pending refund?',
          amountRangeError: (min, max) => `Enter between ${min} and ${max}.`,
        },
        onRequest: () => undefined,
        onWithdraw: () => undefined,
      }),
    )
    expect(markup).toContain('Original Payment Refund')
    expect(markup).toContain('misebako-status-badge')
    expect(markup).toContain('Request Refund')
    expect(markup).toContain('10.00')
  })

  it('renders OfferPrice with FX conversion, compare-at strikethrough, savings badge, and expiry note', () => {
    const markup = wrap(
      createElement(OfferPrice, {
        minor: '800',
        compareAtMinor: '1000',
        currency: 'USD',
        locale: 'en-US',
        rate: {
          currency: 'EUR',
          factorE8: '90000000',
          rounding: { digits: 2, mode: 'half-up' },
        },
        showSavingsBadge: true,
        priceUntilNote: 'Price valid until 14:30',
      }),
    )
    expect(markup).toContain('≈ ')
    expect(markup).toContain('<del')
    expect(markup).toContain('−20%')
    expect(markup).toContain('USD')
    expect(markup).toContain('Price valid until 14:30')
  })

  it('renders VariantSelector only for multiple options and ProductDetailLayout with breadcrumbs and details', () => {
    expect(
      VariantSelector({
        label: 'Variant',
        items: [{ key: 'only', label: 'Standard', href: '/products/only', active: true }],
      }),
    ).toBeNull()

    const markup = wrap(
      createElement(ProductDetailLayout, {
        breadcrumbs: [
          { label: 'Products', href: '/products' },
          { label: 'Gift Cards', href: '/products?category=gift' },
          { label: 'Starter Pack' },
        ],
        gallery: createElement('div', null, 'Gallery'),
        title: 'Starter Pack',
        description: 'Instant digital voucher.',
        selectors: createElement(VariantSelector, {
          label: 'Variant',
          items: [
            { key: 'a', label: '$10', href: '/products/a', active: true },
            { key: 'b', label: '$20', href: '/products/b', active: false, unavailable: true },
          ],
        }),
        buyPanel: createElement('div', null, 'Buy Panel'),
        details: {
          heading: 'Product Details',
          content: {
            type: 'doc',
            content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Redeemable globally.' }] }],
          },
          locale: 'en-US',
        },
      }),
    )
    expect(markup).toContain('Starter Pack')
    expect(markup).toContain('aria-current="page"')
    expect(markup).toContain('aria-label="Variant"')
    expect(markup).toContain('misebako-buy-panel')
    expect(markup).toContain('Product Details')
    expect(markup).toContain('Redeemable globally.')
  })

  it('filters live display currency rates and resolves active currency with missingRate flag', () => {
    const now = Date.parse('2026-12-01T10:00:00Z')
    const rates: DisplayCurrencyRate[] = [
      { currency: 'USD', factorE8: '100000000', rounding: { digits: 2, mode: 'half-up' }, expiresAt: '2026-12-01T12:00:00Z' },
      { currency: 'EUR', factorE8: '92000000', rounding: { digits: 2, mode: 'half-up' }, expiresAt: '2026-12-01T12:00:00Z' },
      { currency: 'JPY', factorE8: '15000000000', rounding: { digits: 0, mode: 'half-up' }, expiresAt: '2026-12-01T09:00:00Z' },
    ]
    const live = filterLiveDisplayRates(rates, 'USD', now)
    expect(live.map(r => r.currency)).toEqual(['EUR'])

    expect(resolveDisplayCurrency('EUR', 'USD', live)).toEqual({
      selectedCurrency: 'EUR',
      activeRate: live[0],
      missingRate: false,
    })
    expect(resolveDisplayCurrency('JPY', 'USD', live)).toEqual({
      selectedCurrency: 'USD',
      activeRate: null,
      missingRate: true,
    })

    function Probe() {
      const ctx = useDisplayCurrency()
      return createElement('span', null, `${ctx.selectedCurrency}:${ctx.missingRate}`)
    }
    const markup = wrap(
      createElement(
        DisplayCurrencyProvider,
        {
          baseCurrency: 'USD',
          initialCurrency: 'EUR',
          currencies: ['USD', 'EUR'],
          rates,
          renderedAt: now,
          children: createElement(Probe),
        },
      ),
    )
    expect(markup).toContain('EUR:false')
  })

  it('renders InfoArticleLayout and FaqAccordion without use client or compound dots', () => {
    expect(FaqAccordion({ heading: 'FAQ', groups: [] })).toBeNull()

    const markup = wrap(
      createElement(InfoArticleLayout, {
        title: 'About Store',
        intro: 'Digital goods delivered fast.',
        sections: [{ id: 'mission', heading: 'Our Mission', body: 'Reliable fulfillment.' }],
        footer: createElement(FaqAccordion, {
          heading: 'Quick FAQ',
          groups: [{ title: 'Orders', items: [{ question: 'How fast?', answer: 'Instantly.' }] }],
        }),
      }),
    )
    expect(markup).toContain('<article')
    expect(markup).toContain('About Store')
    expect(markup).toContain('Our Mission')
    expect(markup).toContain('<details')
    expect(markup).toContain('How fast?')

    for (const file of ['storefront/product-detail.js', 'storefront/info-page.js']) {
      const code = readFileSync(resolve(import.meta.dirname, '..', 'dist', file), 'utf8')
      expect(code).not.toMatch(/^['"]use client['"]/)
      expect(code).not.toMatch(/_jsxs?\((Card|EmptyState|Grid|Table)\.[A-Z]/)
    }

    const css = readFileSync(resolve(import.meta.dirname, '..', 'dist', 'styles.css'), 'utf8')
    const loaderMatches = css.match(/\.mantine-Button-loader\s*\{/g) ?? []
    expect(loaderMatches).toHaveLength(1)
  })

  it('renders AccountAvatar and AccountProfileCard with optional phone section', () => {
    const avatarMarkup = wrap(
      createElement(AccountAvatar, {
        profile: { initial: 'A', hue: 180, hash: 'a'.repeat(64) },
        size: 40,
      }),
    )
    expect(avatarMarkup).toContain('gravatar.com/avatar/')

    const cardMarkup = wrap(
      createElement(AccountProfileCard, {
        currentName: 'Avery Chen',
        fallbackLabel: 'avery',
        labels: {
          sectionTitle: 'Profile',
          sectionSubtitle: 'Set the name shown on your account.',
          nameLabel: 'Display Name',
          nameHint: 'Leave blank to use your email prefix.',
          save: 'Save',
          verifyEmailFirstHint: 'Verify email first.',
          verifyEmailFirstButton: 'Verify Email',
        },
        onSaveName: async () => undefined,
        phone: {
          verified: true,
          mask: '+86 138****8000',
          labels: {
            sectionTitle: 'Phone Verification',
            verifiedBadge: 'Verified',
            unverifiedBadge: 'Not Verified',
            currentPhone: 'Number',
            bindButton: 'Verify',
            rebindButton: 'Change',
            verifyEmailFirstHint: 'Verify email first.',
            verifyEmailFirstButton: 'Verify Email',
          },
          onAction: () => undefined,
        },
      }),
    )
    expect(cardMarkup).toContain('Profile')
    expect(cardMarkup).toContain('Display Name')
    expect(cardMarkup).toContain('Avery Chen')
    expect(cardMarkup).toContain('id="phone"')
    expect(cardMarkup).toContain('+86 138****8000')
  })
})
