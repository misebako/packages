import { DEFAULT_LOCALE, localeFallbacks } from './locale.js'
import type { SharedBuyerErrors, SharedLocale } from './types.js'

export type TranslationPatch<T> = T extends (...args: never[]) => unknown
  ? T
  : T extends object
    ? { [Key in keyof T]?: TranslationPatch<T[Key]> }
    : T

const FORBIDDEN_OVERLAY_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

function overlayRecord(base: Record<string, unknown>, patch: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = { ...base }
  for (const key of Object.keys(patch)) {
    if (FORBIDDEN_OVERLAY_KEYS.has(key) || !Object.hasOwn(patch, key)) continue
    const value = patch[key]
    if (value === undefined) continue
    const original = Object.hasOwn(base, key) ? base[key] : undefined
    result[key] = isPlainRecord(original) && isPlainRecord(value)
      ? overlayRecord(original, value)
      : value
  }
  return result
}

/** Strategy contract for overlaying partial message patches and resolving locale fallbacks. */
export interface IDictionaryResolver<T extends object> {
  overlay(base: T, patch?: TranslationPatch<NoInfer<T>> | null): T
  resolve(
    base: T,
    translations: Partial<Record<SharedLocale, TranslationPatch<NoInfer<T>>>>,
    locale: SharedLocale,
  ): T
}

/** Immutable recursive dictionary resolver applying fallback chains with prototype-pollution safety. */
export class FallbackDictionaryResolver<T extends object> implements IDictionaryResolver<T> {
  private readonly getFallbacks: (locale: SharedLocale) => readonly SharedLocale[]

  constructor(getFallbacks: (locale: SharedLocale) => readonly SharedLocale[] = localeFallbacks) {
    this.getFallbacks = getFallbacks
  }

  overlay(base: T, patch?: TranslationPatch<NoInfer<T>> | null): T {
    if (!patch) return base
    const baseRecord: unknown = base
    const patchRecord: unknown = patch
    if (!isPlainRecord(baseRecord) || !isPlainRecord(patchRecord)) return base
    return overlayRecord(baseRecord, patchRecord) as T
  }

  resolve(
    base: T,
    translations: Partial<Record<SharedLocale, TranslationPatch<NoInfer<T>>>>,
    locale: SharedLocale,
  ): T {
    return this.getFallbacks(locale).reduceRight<T>((result, tag) => {
      const patch = Object.hasOwn(translations, tag) ? translations[tag] : undefined
      return tag === DEFAULT_LOCALE || !patch ? result : this.overlay(result, patch)
    }, base)
  }
}

/** Deep-merge a partial translation patch onto a base message dictionary without mutating either input. */
export function overlayMessages<T extends object>(base: T, patch?: TranslationPatch<NoInfer<T>> | null): T {
  return new FallbackDictionaryResolver<T>().overlay(base, patch)
}

/** Resolve a dictionary for a locale using the fallback chain (`zh-HK -> zh-CN -> en-US`). */
export function dictionaryFor<T extends object>(
  base: T,
  translations: Partial<Record<SharedLocale, TranslationPatch<NoInfer<T>>>>,
  locale: SharedLocale,
): T {
  return new FallbackDictionaryResolver<T>().resolve(base, translations, locale)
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
