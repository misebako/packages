import type { SharedLocale } from './types.js'

export const DEFAULT_LOCALE = 'en-US' as const

export const SUPPORTED_LOCALES = ['en-US', 'zh-CN', 'zh-HK'] as const satisfies readonly SharedLocale[]

/** Concise locale names used in storefront pickers (e.g. Noren). */
export const localeLabels: Record<SharedLocale, string> = {
  'en-US': 'English',
  'zh-CN': '简体中文',
  'zh-HK': '繁體中文',
}

/** Regional locale names used in main-store account/admin settings. */
export const regionalLocaleLabels: Record<SharedLocale, string> = {
  'en-US': 'English (United States)',
  'zh-CN': '中文（中国）',
  'zh-HK': '中文（香港）',
}

export function isLocale(raw?: string | null): raw is SharedLocale {
  return typeof raw === 'string' && (SUPPORTED_LOCALES as readonly string[]).includes(raw)
}

export function normalizeLocale(raw?: string | null): SharedLocale | null {
  if (!raw) return null
  const lower = raw.trim().toLowerCase()
  if (lower === 'zh-cn' || lower === 'zh_hans' || lower === 'zh-hans' || lower === 'zh') return 'zh-CN'
  if (lower === 'zh-hk' || lower === 'zh-tw' || lower === 'zh-mo' || lower === 'zh-hant' || lower === 'zh_hant') return 'zh-HK'
  if (lower === 'en-us' || lower === 'en-gb' || lower === 'en') return 'en-US'
  return null
}

/** Parse an HTTP Accept-Language header into Intl.Locale tags sorted by q-weight descending. */
export function parseAcceptLanguage(header?: string | null): Intl.Locale[] {
  return (header ?? '').slice(0, 2048).split(',').flatMap(entry => {
    const match = /^\s*([a-zA-Z0-9-]+)\s*(?:;\s*q=(0(?:\.\d{0,3})?|1(?:\.0{0,3})?))?\s*$/i.exec(entry)
    if (!match || Number(match[2] ?? 1) === 0) return []
    try {
      return [{ tag: new Intl.Locale(match[1]!), weight: Number(match[2] ?? 1) }]
    } catch {
      return []
    }
  }).sort((left, right) => right.weight - left.weight).map(entry => entry.tag)
}

function findNegotiatedLocale(tags: readonly Intl.Locale[]): SharedLocale | null {
  for (const tag of tags) {
    if (isLocale(tag.baseName)) return tag.baseName
    const direct = normalizeLocale(tag.baseName)
    if (direct) return direct
    const maximized = tag.maximize()
    const match = SUPPORTED_LOCALES.find(locale => {
      const supported = new Intl.Locale(locale).maximize()
      return supported.language === maximized.language && supported.script === maximized.script
    })
    if (match) return match
  }
  return null
}

/** Input sources inspected when negotiating a request locale. */
export interface RequestLocaleInput {
  readonly queryLocale?: string | null
  readonly cookieLocale?: string | null
  readonly acceptLanguage?: string | null
}

/** Chain-of-Responsibility strategy extracting a locale candidate from a request input. */
export interface LocaleSourceStrategy {
  readonly name: string
  resolve(input: RequestLocaleInput): SharedLocale | null
}

/** Contract for negotiating locales from Accept-Language tags and request source inputs. */
export interface ILocaleNegotiator {
  negotiate(tags: readonly Intl.Locale[]): SharedLocale
  resolveRequest(opts: RequestLocaleInput): SharedLocale
}

export class QueryLocaleStrategy implements LocaleSourceStrategy {
  readonly name = 'query'

  resolve(input: RequestLocaleInput): SharedLocale | null {
    return normalizeLocale(input.queryLocale)
  }
}

export class CookieLocaleStrategy implements LocaleSourceStrategy {
  readonly name = 'cookie'

  resolve(input: RequestLocaleInput): SharedLocale | null {
    return normalizeLocale(input.cookieLocale)
  }
}

export class AcceptLanguageLocaleStrategy implements LocaleSourceStrategy {
  readonly name = 'accept-language'

  resolve(input: RequestLocaleInput): SharedLocale | null {
    if (!input.acceptLanguage) return null
    return findNegotiatedLocale(parseAcceptLanguage(input.acceptLanguage))
  }
}

export class DefaultFallbackLocaleStrategy implements LocaleSourceStrategy {
  readonly name = 'default'
  private readonly fallbackLocale: SharedLocale

  constructor(fallbackLocale: SharedLocale = DEFAULT_LOCALE) {
    this.fallbackLocale = fallbackLocale
  }

  resolve(): SharedLocale {
    return this.fallbackLocale
  }
}

/**
 * Default Chain-of-Responsibility locale negotiator:
 * query -> cookie -> Accept-Language -> default (`en-US`).
 */
export class DefaultLocaleNegotiator implements ILocaleNegotiator {
  private readonly strategies: readonly LocaleSourceStrategy[]
  private readonly fallbackLocale: SharedLocale

  constructor(
    strategies: readonly LocaleSourceStrategy[] = [
      new QueryLocaleStrategy(),
      new CookieLocaleStrategy(),
      new AcceptLanguageLocaleStrategy(),
      new DefaultFallbackLocaleStrategy(),
    ],
    fallbackLocale: SharedLocale = DEFAULT_LOCALE,
  ) {
    this.strategies = strategies
    this.fallbackLocale = fallbackLocale
  }

  negotiate(tags: readonly Intl.Locale[]): SharedLocale {
    return findNegotiatedLocale(tags) ?? this.fallbackLocale
  }

  resolveRequest(opts: RequestLocaleInput): SharedLocale {
    for (const strategy of this.strategies) {
      const matched = strategy.resolve(opts)
      if (matched) return matched
    }
    return this.fallbackLocale
  }
}

export const defaultLocaleNegotiator: ILocaleNegotiator = new DefaultLocaleNegotiator()

/** Match sorted Accept-Language tags against supported locales using script maximization. */
export function negotiateLocale(tags: readonly Intl.Locale[]): SharedLocale {
  return defaultLocaleNegotiator.negotiate(tags)
}

export function resolveRequestLocale(opts: RequestLocaleInput): SharedLocale {
  return defaultLocaleNegotiator.resolveRequest(opts)
}

const contentParents: Partial<Record<SharedLocale, readonly SharedLocale[]>> = {
  'zh-HK': ['zh-CN'],
}

export function localeFallbacks(locale: SharedLocale): SharedLocale[] {
  return [...new Set<SharedLocale>([locale, ...(contentParents[locale] ?? []), DEFAULT_LOCALE])]
}

export function resolveTranslation<T>(entries: Partial<Record<SharedLocale, T>> | undefined, locale: SharedLocale) {
  const resolved = localeFallbacks(locale).find(tag => entries?.[tag] !== undefined) ?? DEFAULT_LOCALE
  return { locale: resolved, value: entries?.[resolved] }
}
