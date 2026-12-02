import { describe, expect, it } from 'vitest'
import {
  AcceptLanguageLocaleStrategy,
  CookieLocaleStrategy,
  DEFAULT_LOCALE,
  DefaultFallbackLocaleStrategy,
  DefaultLocaleNegotiator,
  defaultLocaleNegotiator,
  QueryLocaleStrategy,
  type ILocaleNegotiator,
  type LocaleSourceStrategy,
} from '../src/locale.js'
import {
  FallbackDictionaryResolver,
  type IDictionaryResolver,
  type TranslationPatch,
} from '../src/overlay.js'

describe('@misebako/i18n locale negotiator & strategies', () => {
  it('applies Chain-of-Responsibility precedence (query -> cookie -> Accept-Language -> default)', () => {
    const negotiator: ILocaleNegotiator = defaultLocaleNegotiator
    expect(negotiator).toBeInstanceOf(DefaultLocaleNegotiator)

    expect(
      negotiator.resolveRequest({
        queryLocale: 'zh-TW',
        cookieLocale: 'zh-CN',
        acceptLanguage: 'en-US',
      }),
    ).toBe('zh-HK')

    expect(
      negotiator.resolveRequest({
        queryLocale: 'unknown',
        cookieLocale: 'zh-Hans',
        acceptLanguage: 'en-US',
      }),
    ).toBe('zh-CN')

    expect(
      negotiator.resolveRequest({
        acceptLanguage: 'fr-FR,zh-Hant;q=0.9,en-US;q=0.5',
      }),
    ).toBe('zh-HK')

    expect(
      negotiator.resolveRequest({
        acceptLanguage: 'ja-JP',
      }),
    ).toBe(DEFAULT_LOCALE)
  })

  it('supports custom LocaleSourceStrategy chains in DefaultLocaleNegotiator', () => {
    const headerOverride: LocaleSourceStrategy = {
      name: 'custom-header',
      resolve: () => 'zh-CN',
    }
    const emptyStrategy: LocaleSourceStrategy = {
      name: 'empty',
      resolve: () => null,
    }
    const custom = new DefaultLocaleNegotiator([
      emptyStrategy,
      new QueryLocaleStrategy(),
      new CookieLocaleStrategy(),
      headerOverride,
      new AcceptLanguageLocaleStrategy(),
      new DefaultFallbackLocaleStrategy('zh-HK'),
    ])

    expect(custom.resolveRequest({ queryLocale: 'en-GB' })).toBe('en-US')
    expect(custom.resolveRequest({ acceptLanguage: 'en-US' })).toBe('zh-CN')

    const fallbackOnly = new DefaultLocaleNegotiator([emptyStrategy], 'zh-HK')
    expect(fallbackOnly.resolveRequest({})).toBe('zh-HK')
    expect(fallbackOnly.negotiate([])).toBe('zh-HK')
  })
})

describe('@misebako/i18n dictionary resolver', () => {
  interface SampleDict {
    title: string
    nested: {
      a: string
      b: string
    }
    fn: (name: string) => string
  }

  const base: SampleDict = {
    title: 'Store',
    nested: { a: 'Alpha', b: 'Beta' },
    fn: name => `Hi ${name}`,
  }

  it('immutably overlays nested dictionaries and resolves locale fallbacks', () => {
    const resolver: IDictionaryResolver<SampleDict> = new FallbackDictionaryResolver<SampleDict>()
    const patched = resolver.overlay(base, {
      nested: { b: 'Beta 2' },
      fn: name => `Hello ${name}`,
    })

    expect(patched.title).toBe('Store')
    expect(patched.nested).toEqual({ a: 'Alpha', b: 'Beta 2' })
    expect(patched.fn('Ada')).toBe('Hello Ada')
    expect(base.nested.b).toBe('Beta')
    expect(base.fn('Ada')).toBe('Hi Ada')

    const resolved = resolver.resolve(
      base,
      {
        'zh-CN': { title: '商店', nested: { a: '甲' } },
        'zh-HK': { nested: { b: '乙' } },
      },
      'zh-HK',
    )
    expect(resolved.title).toBe('商店')
    expect(resolved.nested).toEqual({ a: '甲', b: '乙' })
  })

  it('ignores prototype-pollution keys (__proto__, constructor, prototype)', () => {
    const resolver = new FallbackDictionaryResolver<{ safe: string; nested: { x: string } }>()
    const dirtyPatch = JSON.parse(
      '{"__proto__":{"polluted":"yes"},"constructor":{"prototype":{"polluted":"yes"}},"nested":{"__proto__":{"evil":1},"x":"ok"}}',
    ) as TranslationPatch<{ safe: string; nested: { x: string } }>

    const result = resolver.overlay({ safe: '1', nested: { x: '0' } }, dirtyPatch)
    expect(result).toEqual({ safe: '1', nested: { x: 'ok' } })
    expect(Object.prototype).not.toHaveProperty('polluted')
    expect(Object.hasOwn(result, '__proto__')).toBe(false)
    expect(Object.hasOwn(result.nested, '__proto__')).toBe(false)
    expect(({} as { polluted?: unknown }).polluted).toBeUndefined()
  })
})
