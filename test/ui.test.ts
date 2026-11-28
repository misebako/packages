import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createMisebakoTheme, misebakoColors, misebakoTheme, norenTheme } from '../src/theme/index.js'
import { isSafeHref, RichContent } from '../src/primitives/rich-text.js'
import { isAwaitingInput, orderStateColor } from '../src/orders/order-status.js'
import { DeliveryCodeList } from '../src/orders/delivery-codes.js'
import { HomeHero } from '../src/storefront/home-hero.js'

describe('@misebako/ui', () => {
  it('provides accessible theme presets for both Misebako and Noren', () => {
    expect(misebakoColors.teal).toHaveLength(10)
    expect(misebakoTheme.defaultRadius).toBe('md')
    expect(norenTheme.primaryColor).toBe('teal')
    const custom = createMisebakoTheme({ primaryColor: 'orange' })
    expect(custom.primaryColor).toBe('orange')
    expect(custom.colors?.teal).toEqual(misebakoColors.teal)
  })

  it('validates safe URLs and builds RichContent elements', () => {
    expect(isSafeHref('https://example.com/guide')).toBe(true)
    expect(isSafeHref('/help/faq')).toBe(true)
    expect(isSafeHref('javascript:alert(1)')).toBe(false)
    expect(isSafeHref('http://example.com')).toBe(false)
    expect(isSafeHref('//evil.example.com')).toBe(false)

    const el = RichContent({
      lang: 'en-US',
      value: {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'Hello ' }, { type: 'text', text: 'world', marks: [{ type: 'bold' }] }],
          },
        ],
      },
    })
    expect(el.props.lang).toBe('en-US')
  })

  it('computes consistent order colors and awaiting-input state', () => {
    expect(orderStateColor('DELIVERED')).toBe('teal')
    expect(orderStateColor('REFUNDED')).toBe('gray')
    expect(orderStateColor('RELEASED')).toBe('gray')
    expect(orderStateColor('WAITING')).toBe('orange')
    expect(isAwaitingInput({ status: 'WAITING', needsInput: { fieldKey: 'otp', hint: 'Code', reason: null } })).toBe(true)
    expect(isAwaitingInput({ status: 'DELIVERED', needsInput: { fieldKey: 'otp', hint: 'Code', reason: null } })).toBe(false)
    expect(isAwaitingInput({ status: 'WAITING', needsInput: null })).toBe(false)
  })

  it('preserves leading use client directive and emits accessible base and hero styles in dist', () => {
    for (const file of [
      'primitives/otp-input.js',
      'primitives/phone-verify-modal.js',
      'primitives/bot-check.js',
      'primitives/appearance-menu.js',
      'primitives/region-menu.js',
      'storefront/product-gallery.js',
      'storefront/home-hero.js',
      'checkout/quote-fields.js',
      'checkout/checkout-amounts.js',
      'orders/delivery-codes.js',
      'orders/order-status.js',
    ]) {
      const code = readFileSync(resolve(import.meta.dirname, '..', 'dist', file), 'utf8')
      expect(code.startsWith("'use client';") || code.startsWith('"use client";')).toBe(true)
    }
    const heroEl = HomeHero({
      eyebrow: 'Store',
      title: 'Title',
      highlight: 'Fast',
      description: 'Desc',
      bullets: [{ strong: 'Auto', detail: 'Instant' }],
      primaryCta: 'Browse',
      secondaryCta: 'Help',
      panelTitle: 'Quick Search',
      searchPlaceholder: 'Search products',
      searchButtonLabel: 'Search',
      categoriesHeading: 'Categories',
      allProductsChip: 'All',
      categories: [],
    })
    expect(JSON.stringify(heroEl)).toContain('Search')
    expect(JSON.stringify(heroEl)).not.toContain('"children":"/products"')

    const styles = readFileSync(resolve(import.meta.dirname, '..', 'dist', 'styles.css'), 'utf8')
    expect(styles).toContain('--mantine-color-dimmed: #555e67;')
    expect(styles).toContain('font-size: max(16px, 1em);')
    expect(styles).toContain('outline: 1px solid oklch(0 0 0 / 0.1);')
    expect(styles).toContain('overflow-wrap: break-word;')
    expect(styles).toContain('.misebako-hero-wrapper')
    expect(styles).toContain('.misebako-hero-highlight')
    expect(styles).toContain('.misebako-rich-text')
    expect(styles).toContain('.catalog-card:hover')
    expect(styles).not.toContain('.theme-switching')
    expect(styles).not.toContain('light-dark(')

    const codeListEl = DeliveryCodeList({
      items: ['CODE-1', 'CODE-2'],
      copyAllLabel: 'Copy All',
      copiedAllLabel: 'Copied All',
      downloadLabel: 'Download TXT',
    })
    const serialized = JSON.stringify(codeListEl)
    expect(serialized).toContain('CODE-1\\nCODE-2')
    expect(serialized).toContain('Download TXT')
    const renderCopyAll = codeListEl.props.children[0].props.children[0].props.children
    expect(JSON.stringify(renderCopyAll({ copied: false, copy: () => undefined }))).toContain('Copy All')
    expect(JSON.stringify(renderCopyAll({ copied: true, copy: () => undefined }))).toContain('Copied All')
  })
})
