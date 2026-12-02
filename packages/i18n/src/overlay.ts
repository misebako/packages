import { DEFAULT_LOCALE, localeFallbacks } from './locale.js'
import type { SharedBuyerErrors, SharedLocale } from './types.js'

export type TranslationPatch<T> = T extends (...args: never[]) => unknown
  ? T
  : T extends object
    ? { [Key in keyof T]?: TranslationPatch<T[Key]> }
    : T

function overlayRecord(base: Record<string, unknown>, patch: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = { ...base }
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) continue
    const original = Object.hasOwn(base, key) ? base[key] : undefined
    result[key] = original && typeof original === 'object' && !Array.isArray(original)
      && value && typeof value === 'object' && !Array.isArray(value)
      ? overlayRecord(original as Record<string, unknown>, value as Record<string, unknown>)
      : value
  }
  return result
}

/** Deep-merge a partial translation patch onto a base message dictionary without mutating either input. */
export function overlayMessages<T extends object>(base: T, patch?: TranslationPatch<NoInfer<T>> | null): T {
  if (!patch) return base
  return overlayRecord(base as Record<string, unknown>, patch as Record<string, unknown>) as T
}

/** Resolve a dictionary for a locale using the fallback chain (`zh-HK -> zh-CN -> en-US`). */
export function dictionaryFor<T extends object>(
  base: T,
  translations: Partial<Record<SharedLocale, TranslationPatch<NoInfer<T>>>>,
  locale: SharedLocale,
): T {
  return localeFallbacks(locale).reduceRight((result, tag) => {
    const patch = translations[tag]
    return tag === DEFAULT_LOCALE || !patch ? result : overlayMessages(result, patch)
  }, base)
}

/** Look up a localized buyer error message by code, falling back cleanly when unknown. */
export function formatBuyerError(
  errors: SharedBuyerErrors,
  code: string | undefined | null,
  fallback: string,
): string {
  if (!code || !Object.hasOwn(errors, code)) return fallback
  return errors[code] ?? fallback
}
