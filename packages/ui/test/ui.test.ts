import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MantineProvider, PasswordInput, Textarea, TextInput } from '@mantine/core'
import { describe, expect, it } from 'vitest'
import { createMisebakoTheme, misebakoAccent, misebakoColors, misebakoTheme, misebakoToneColors, misebakoToneHues, norenTheme } from '../src/theme/index.js'
import { isSafeHref, RichContent } from '../src/primitives/rich-text.js'
import { QuoteFormFields } from '../src/checkout/quote-fields.js'
import { isAwaitingInput, NeedsInputForm, orderStateColor } from '../src/orders/order-status.js'
import { DeliveryCodeList } from '../src/orders/delivery-codes.js'
import { HomeHero } from '../src/storefront/home-hero.js'
import { CheckoutSteps } from '../src/checkout/checkout-steps.js'
import { checkoutStateTone, orderStateTone, StatusBadge, statusToneColor } from '../src/primitives/status-badge.js'

describe('@misebako/ui', () => {
  it('provides accessible theme presets for both Misebako and Noren', () => {
    expect(misebakoColors.teal).toHaveLength(10)
    expect(misebakoTheme.defaultRadius).toBe('md')
    expect(norenTheme).toBe(misebakoTheme)
    expect(misebakoTheme.components?.Modal?.defaultProps).toMatchObject({ centered: true, radius: 'lg' })
    const custom = createMisebakoTheme({ primaryColor: 'orange' })
    expect(custom.primaryColor).toBe('orange')
    expect(custom.colors?.teal).toEqual(misebakoColors.teal)
    expect(createMisebakoTheme({ components: { Tooltip: { defaultProps: { withArrow: false } } } }).components?.Modal).toBeDefined()
  })

  it('registers one color per tone, apart from the accent and from each other', () => {
    expect(misebakoTheme.primaryColor).toBe(misebakoAccent)
    const hues = Object.values(misebakoToneHues)
    expect(new Set(hues).size).toBe(hues.length)
    expect(hues).not.toContain(misebakoAccent)
    for (const [tone, tuple] of Object.entries(misebakoToneColors)) {
      expect(tuple).toHaveLength(10)
      expect(misebakoTheme.colors?.[tone]).toEqual(tuple)
      // Plain arrays, so the theme survives server-to-client serialization.
      expect(JSON.parse(JSON.stringify(tuple))).toEqual([...tuple])
    }
    expect(misebakoTheme.colors?.success).toEqual(misebakoColors.teal)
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
    expect(orderStateColor('DELIVERED')).toBe('success')
    expect(orderStateColor('REFUNDED')).toBe('neutral')
    expect(orderStateColor('RELEASED')).toBe('neutral')
    expect(orderStateColor('WAITING')).toBe('progress')
    expect(orderStateColor('PENDING')).toBe('progress')
    expect(isAwaitingInput({ status: 'WAITING', needsInput: { fieldKey: 'otp', hint: 'Code', reason: null } })).toBe(true)
    expect(isAwaitingInput({ status: 'DELIVERED', needsInput: { fieldKey: 'otp', hint: 'Code', reason: null } })).toBe(false)
    expect(isAwaitingInput({ status: 'WAITING', needsInput: null })).toBe(false)
  })

  it('maps every status tone to one color and marks the current checkout step', () => {
    expect(new Set(Object.values(statusToneColor)).size).toBe(Object.keys(statusToneColor).length)
    expect(orderStateTone('DELIVERED')).toBe('success')
    expect(orderStateTone('RELEASED')).toBe('neutral')
    expect(checkoutStateTone('COMPLETED')).toBe('success')
    expect(checkoutStateTone('FALLBACK_WALLET')).toBe('warning')
    expect(checkoutStateTone('RESELLER_SETTLE_FAILED')).toBe('danger')
    expect(checkoutStateTone('EXPIRED')).toBe('neutral')
    expect(checkoutStateTone('AWAITING_PAYMENT')).toBe('progress')
    const badge = StatusBadge({ tone: 'warning', children: 'Refund Pending' })
    expect(badge.props.color).toBe('warning')
    expect(badge.props['data-tone']).toBe('warning')
    const steps = CheckoutSteps({ steps: ['Details', 'Payment', 'Done'], active: 1, labels: { progress: 'Checkout progress', completed: 'completed' } })
    const items = steps.props.children as Array<{ props: { 'data-state': string; 'aria-current'?: string } }>
    expect(items.map(item => item.props['data-state'])).toEqual(['complete', 'current', 'upcoming'])
    expect(items[1].props['aria-current']).toBe('step')
    expect(items[0].props['aria-current']).toBeUndefined()
  })

  it('preserves leading use client directive and emits accessible base and hero styles in dist', () => {
    for (const file of [
      'primitives/otp-input.js',
      'primitives/phone-verify-modal.js',
      'primitives/bot-check.js',
      'primitives/appearance-menu.js',
      'primitives/appearance-provider.js',
      'primitives/navigation-progress.js',
      'primitives/region-menu.js',
      'primitives/local-time.js',
      'storefront/product-gallery.js',
      'storefront/home-hero.js',
      'checkout/quote-fields.js',
      'checkout/checkout-amounts.js',
      'orders/delivery-codes.js',
      'orders/order-status.js',
      'orders/item-refund.js',
    ]) {
      const code = readFileSync(resolve(import.meta.dirname, '..', 'dist', file), 'utf8')
      expect(code.startsWith("'use client';") || code.startsWith('"use client";')).toBe(true)
    }
    const heroHtml = renderToStaticMarkup(
      createElement(
        MantineProvider,
        null,
        createElement(HomeHero, {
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
        }),
      ),
    )
    expect(heroHtml).toContain('Search')
    expect(heroHtml).not.toContain('>/products<')

    const styles = readFileSync(resolve(import.meta.dirname, '..', 'dist', 'styles.css'), 'utf8')
    expect(styles).toContain('--mantine-color-dimmed: #555e67;')
    expect(styles).toContain('font-size: max(16px, 1em);')
    expect(styles).toContain('outline: 1px solid oklch(0 0 0 / 0.1);')
    expect(styles).toContain('overflow-wrap: break-word;')
    expect(styles).toContain('.misebako-hero-wrapper')
    expect(styles).toContain('.misebako-hero-highlight')
    expect(styles).toContain('.misebako-rich-text')
    expect(styles).toContain('.catalog-card:hover')
    expect(styles).toContain('.mantine-Button-root[data-loading] .mantine-Button-inner')
    expect(styles).toContain('.mantine-Button-label[data-loading]')
    expect(styles).toContain('.mantine-Button-root:has(> .mantine-Button-loader) .mantine-Button-inner')
    expect(styles).toContain('.mantine-Button-loader')
    expect(styles).not.toContain('.theme-switching')
    expect(styles).not.toContain('light-dark(')
    expect(styles).toMatch(/@media \(pointer: coarse\)[\s\S]*--button-height-sm: 2\.75rem/)
    expect(styles).not.toMatch(/body \{[^}]*tabular-nums/)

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

  it('renders credential quote and needs-input fields as multiline Textarea without PasswordInput truncation', () => {
    const multilineSession = '{\n  "accessToken": "tok-123",\n  "user": { "email": "a@example.com" }\n}'
    const quoteEl = QuoteFormFields({
      fields: [{ key: 'session', label: 'ChatGPT Session', type: 'credential' }],
      values: { session: multilineSession },
      onChange: () => undefined,
    })
    const stackChildren = quoteEl?.props?.children as Array<{ props: Record<string, unknown>; type: unknown }>
    expect(stackChildren).toHaveLength(1)
    expect(stackChildren[0].type).toBe(Textarea)
    expect(stackChildren[0].props).toMatchObject({
      label: 'ChatGPT Session',
      autosize: true,
      minRows: 3,
      maxRows: 8,
      maxLength: 32768,
      value: multilineSession,
    })

    const needsInputEl = NeedsInputForm({
      needsInput: { fieldKey: 'session', hint: 'Paste fresh session JSON', reason: null },
      value: multilineSession,
      onChange: () => undefined,
      onSubmit: () => undefined,
      labels: {
        title: 'Action Needed',
        label: 'Updated Details',
        note: 'Paste complete JSON',
        submit: 'Submit',
      },
    })
    const stackKids = needsInputEl.props.children.props.children.props.children as Array<{ type: unknown; props: Record<string, unknown> }>
    expect(stackKids[1].type).toBe(Textarea)
    expect(stackKids[1].props).toMatchObject({
      label: 'Updated Details',
      description: 'Paste complete JSON',
      autosize: true,
      minRows: 3,
      maxRows: 8,
      maxLength: 32768,
      value: multilineSession,
    })
  })

  it('keeps a 65536 character credential answer intact when the plugin declares that limit', () => {
    const longSession = `{"accessToken":"${'a'.repeat(65536 - 18)}"}`
    expect(longSession).toHaveLength(65536)
    const quoteEl = QuoteFormFields({
      fields: [{ key: 'session', label: 'ChatGPT Session', type: 'credential', maxLength: 65536 }],
      values: { session: longSession },
      onChange: () => undefined,
    })
    const quoteField = (quoteEl?.props?.children as Array<{ props: Record<string, unknown> }>)[0]!
    expect(quoteField.props.maxLength).toBe(65536)
    expect(quoteField.props.value).toBe(longSession)
  })

  it('renders the plugin-declared credential control and maxLength', () => {
    const singleLine = QuoteFormFields({
      fields: [{ key: 'otp', label: 'One-time code', type: 'credential', control: 'text', maxLength: 2048 }],
      values: { otp: 'abc123' },
      onChange: () => undefined,
    })
    const singleField = (singleLine?.props?.children as Array<{ type: unknown; props: Record<string, unknown> }>)[0]!
    expect(singleField.type).toBe(PasswordInput)
    expect(singleField.props.description).toBeUndefined()
    expect(singleField.props).toMatchObject({
      maxLength: 2048,
      value: 'abc123',
      visibilityToggleButtonProps: { 'aria-label': 'Show or Hide Value' },
    })

    const multiline = QuoteFormFields({
      fields: [{ key: 'session', label: 'ChatGPT Session', type: 'credential', control: 'textarea', maxLength: 65536 }],
      values: { session: 'json' },
      onChange: () => undefined,
    })
    const multilineField = (multiline?.props?.children as Array<{ type: unknown; props: Record<string, unknown> }>)[0]!
    expect(multilineField.type).toBe(Textarea)
    expect(multilineField.props.description).toBeUndefined()
    expect(multilineField.props).toMatchObject({ maxLength: 65536 })
  })

  it('leaves an optional field unrequired, with a plain label', () => {
    const el = QuoteFormFields({
      fields: [
        { key: 'session', label: 'ChatGPT Session', type: 'credential' },
        { key: 'gift_note', label: 'Gift Note', optional: true, maxLength: 64 },
      ],
      values: {},
      onChange: () => undefined,
    })
    const [session, giftNote] = el?.props?.children as Array<{ type: unknown; props: Record<string, unknown> }>
    expect(session!.props.required).toBe(true)
    expect(giftNote!.type).toBe(TextInput)
    expect(giftNote!.props).toMatchObject({ required: false, maxLength: 64, value: '' })
    expect(giftNote!.props.label).toBe('Gift Note')
  })
})
