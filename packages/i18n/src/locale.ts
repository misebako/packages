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

/** Match sorted Accept-Language tags against supported locales using script maximization. */
export function negotiateLocale(tags: readonly Intl.Locale[]): SharedLocale {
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
  return DEFAULT_LOCALE
}

export function resolveRequestLocale(opts: {
  queryLocale?: string | null
  cookieLocale?: string | null
  acceptLanguage?: string | null
}): SharedLocale {
  const fromQuery = normalizeLocale(opts.queryLocale)
  if (fromQuery) return fromQuery
  const fromCookie = normalizeLocale(opts.cookieLocale)
  if (fromCookie) return fromCookie
  return negotiateLocale(parseAcceptLanguage(opts.acceptLanguage))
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
