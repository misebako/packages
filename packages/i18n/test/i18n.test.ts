import { describe, expect, it } from 'vitest'
import { sharedBuyerMessages, enUS, zhCN, zhHK } from '../src/all.js'
import {
  DEFAULT_LOCALE,
  SUPPORTED_LOCALES,
  isLocale,
  localeFallbacks,
  negotiateLocale,
  normalizeLocale,
  parseAcceptLanguage,
  resolveRequestLocale,
  resolveTranslation,
} from '../src/locale.js'
import { dictionaryFor, formatBuyerError, overlayMessages } from '../src/overlay.js'

function collectPaths(value: unknown, prefix = ''): string[] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return [prefix]
  return Object.keys(value as Record<string, unknown>)
    .sort()
    .flatMap(key => collectPaths((value as Record<string, unknown>)[key], prefix ? `${prefix}.${key}` : key))
}

describe('@misebako/i18n locale parity', () => {
  it('keeps identical key structures across en-US, zh-CN, and zh-HK', () => {
    const enPaths = collectPaths(enUS)
    expect(collectPaths(zhCN)).toEqual(enPaths)
    expect(collectPaths(zhHK)).toEqual(enPaths)
    expect(Object.keys(sharedBuyerMessages).sort()).toEqual([...SUPPORTED_LOCALES].sort())
  })

  it('enforces copy-glossary terminology invariants', () => {
    // No trailing Chinese period on short button/status labels
    for (const locale of ['zh-CN', 'zh-HK'] as const) {
      const m = sharedBuyerMessages[locale]
      for (const status of Object.values(m.orders.statusLabel)) {
        expect(status.endsWith('。')).toBe(false)
      }
      for (const status of Object.values(m.orders.checkoutRecordState)) {
        expect(status.endsWith('。')).toBe(false)
      }
      for (const label of Object.values(m.appearance)) {
        expect(label.endsWith('。')).toBe(false)
      }
      expect(m.originalRefund.request.endsWith('。')).toBe(false)
      expect(m.originalRefund.withdraw.endsWith('。')).toBe(false)
      expect(m.homeHero.eyebrow.endsWith('。')).toBe(false)
      expect(m.homeHero.highlight.endsWith('。')).toBe(false)
      expect(m.homeHero.primaryCta.endsWith('。')).toBe(false)
      expect(m.homeHero.categoriesHeading.endsWith('。')).toBe(false)
      expect(m.homeHero.allProductsChip.endsWith('。')).toBe(false)
      expect(JSON.stringify(m.homeHero)).not.toContain('直充')
    }

    // Hong Kong vocabulary checks
    expect(zhHK.orders.paid).toBe('已付款')
    expect(zhHK.orders.awaitingPayment).toBe('待付款')
    expect(zhHK.orders.policyValue.REFUND).toContain('餘額')
    expect(zhCN.orders.paid).toBe('已支付')
    expect(zhCN.orders.awaitingPayment).toBe('待支付')
  })
})

describe('@misebako/i18n locale negotiation', () => {
  it('normalizes common locale aliases', () => {
    expect(normalizeLocale('zh-Hans')).toBe('zh-CN')
    expect(normalizeLocale('zh-TW')).toBe('zh-HK')
    expect(normalizeLocale('zh-Hant')).toBe('zh-HK')
    expect(normalizeLocale('en-GB')).toBe('en-US')
    expect(normalizeLocale('fr-FR')).toBeNull()
    expect(isLocale('zh-HK')).toBe(true)
    expect(isLocale('fr-FR')).toBe(false)
  })

  it('parses and negotiates Accept-Language headers with q-weights', () => {
    const tags = parseAcceptLanguage('fr-FR,zh-TW;q=0.8,en-US;q=0.5')
    expect(negotiateLocale(tags)).toBe('zh-HK')
    expect(negotiateLocale(parseAcceptLanguage('zh-SG;q=0.9,en;q=0.5'))).toBe('zh-CN')
    expect(negotiateLocale(parseAcceptLanguage('ja-JP'))).toBe(DEFAULT_LOCALE)
  })

  it('resolves request locale with query > cookie > Accept-Language precedence', () => {
    expect(resolveRequestLocale({ queryLocale: 'zh-HK', cookieLocale: 'zh-CN', acceptLanguage: 'en-US' })).toBe('zh-HK')
    expect(resolveRequestLocale({ queryLocale: 'invalid', cookieLocale: 'zh-CN', acceptLanguage: 'en-US' })).toBe('zh-CN')
    expect(resolveRequestLocale({ acceptLanguage: 'zh-CN,en;q=0.7' })).toBe('zh-CN')
  })

  it('resolves fallback chain zh-HK -> zh-CN -> en-US', () => {
    expect(localeFallbacks('zh-HK')).toEqual(['zh-HK', 'zh-CN', 'en-US'])
    expect(localeFallbacks('zh-CN')).toEqual(['zh-CN', 'en-US'])
    expect(localeFallbacks('en-US')).toEqual(['en-US'])
    expect(resolveTranslation({ 'en-US': 'Hi', 'zh-CN': '你好' }, 'zh-HK')).toEqual({ locale: 'zh-CN', value: '你好' })
  })
})

describe('@misebako/i18n overlay and error lookup', () => {
  it('overlays nested patches without mutating the base dictionary', () => {
    const patched = overlayMessages(enUS, {
      appearance: { title: 'Theme' },
      errors: { custom_code: 'Custom message.' },
    })
    expect(patched.appearance.title).toBe('Theme')
    expect(patched.appearance.dark).toBe('Dark')
    expect(patched.errors.custom_code).toBe('Custom message.')
    expect(enUS.appearance.title).toBe('Appearance')
    expect(enUS.errors.custom_code).toBeUndefined()
  })

  it('resolves dictionaryFor via fallback chain', () => {
    const base = { a: 'A', nested: { x: 'X', y: 'Y' } }
    const resolved = dictionaryFor(base, {
      'zh-CN': { a: '甲', nested: { x: '一' } },
      'zh-HK': { nested: { y: '貳' } },
    }, 'zh-HK')
    expect(resolved).toEqual({ a: '甲', nested: { x: '一', y: '貳' } })
  })

  it('looks up buyer errors safely including prototype keys', () => {
    expect(formatBuyerError(enUS.errors, 'insufficient_stock', 'Fallback')).toContain('Not enough stock')
    expect(formatBuyerError(enUS.errors, 'toString', 'Fallback')).toBe('Fallback')
    expect(formatBuyerError(enUS.errors, null, 'Fallback')).toBe('Fallback')
  })
})
