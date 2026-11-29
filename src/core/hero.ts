import { z } from 'zod'

export const heroLocales = ['en-US', 'zh-CN', 'zh-HK'] as const
export type HeroLocale = typeof heroLocales[number]

const heroLocaleFallbacksMap: Partial<Record<HeroLocale, readonly HeroLocale[]>> = {
  'zh-HK': ['zh-CN'],
}

export function heroLocaleFallbacks(locale: HeroLocale): HeroLocale[] {
  return [...new Set<HeroLocale>([locale, ...(heroLocaleFallbacksMap[locale] ?? []), 'en-US'])]
}

export const heroBulletSchema = z.strictObject({
  strong: z.string().trim().min(1).max(80),
  detail: z.string().trim().min(1).max(240),
})
export type HeroBullet = z.infer<typeof heroBulletSchema>

export const heroLocaleConfigSchema = z.strictObject({
  eyebrow: z.string().trim().min(1).max(80).optional(),
  highlight: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().min(1).max(400).optional(),
  bullets: z.array(heroBulletSchema).max(5).optional(),
})
export type HeroLocaleConfig = z.infer<typeof heroLocaleConfigSchema>

export const heroConfigByLocaleSchema = z.partialRecord(z.enum(heroLocales), heroLocaleConfigSchema)
export type HeroConfigByLocale = z.infer<typeof heroConfigByLocaleSchema>

export function hasHeroLocaleContent(entry?: HeroLocaleConfig | null): entry is HeroLocaleConfig {
  return Boolean(
    entry
      && (entry.eyebrow?.trim()
        || entry.highlight?.trim()
        || entry.description?.trim()
        || entry.bullets !== undefined),
  )
}

export function parseHeroConfigByLocale(raw: unknown): HeroConfigByLocale {
  const parsed = heroConfigByLocaleSchema.safeParse(raw ?? {})
  return parsed.success ? parsed.data : {}
}

export function sanitizeHeroConfigByLocale(raw?: HeroConfigByLocale | null): HeroConfigByLocale {
  if (!raw) return {}
  const out: HeroConfigByLocale = {}
  for (const code of heroLocales) {
    const entry = raw[code]
    if (!entry) continue
    const clean: HeroLocaleConfig = {}
    if (entry.eyebrow?.trim()) clean.eyebrow = entry.eyebrow.trim()
    if (entry.highlight?.trim()) clean.highlight = entry.highlight.trim()
    if (entry.description?.trim()) clean.description = entry.description.trim()
    if (entry.bullets !== undefined) {
      const bullets = entry.bullets
        .map(b => ({ strong: b.strong.trim(), detail: b.detail.trim() }))
        .filter(b => b.strong && b.detail)
        .slice(0, 5)
      if (bullets.length || entry.bullets.length === 0) clean.bullets = bullets
    }
    if (Object.keys(clean).length) out[code] = clean
  }
  return out
}

export function pickHeroLocaleConfig(
  map: HeroConfigByLocale | null | undefined,
  locale: HeroLocale,
): HeroLocaleConfig | null {
  if (!map) return null
  let hideBullets = false
  for (const tag of heroLocaleFallbacks(locale)) {
    const entry = map[tag]
    if (!hasHeroLocaleContent(entry)) continue
    if (entry.bullets?.length === 0 && !entry.eyebrow?.trim() && !entry.highlight?.trim() && !entry.description?.trim()) {
      hideBullets = true
      continue
    }
    return hideBullets ? { ...entry, bullets: [] } : entry
  }
  return hideBullets ? { bullets: [] } : null
}

/**
 * Resolve effective hero config for a reseller store in `locale`.
 * Each field prefers the reseller's resolved entry for `locale` and falls back
 * field-by-field to the main storefront's resolved entry for `locale`.
 */
export function resolveHeroConfig(
  resellerHero: HeroConfigByLocale | null | undefined,
  mainHero: HeroConfigByLocale | null | undefined,
  locale: HeroLocale,
): HeroLocaleConfig | null {
  const resellerEntry = pickHeroLocaleConfig(resellerHero, locale)
  const mainEntry = pickHeroLocaleConfig(mainHero, locale)
  if (!resellerEntry && !mainEntry) return null

  const out: HeroLocaleConfig = {}
  const eyebrow = resellerEntry?.eyebrow?.trim() || mainEntry?.eyebrow?.trim()
  const highlight = resellerEntry?.highlight?.trim() || mainEntry?.highlight?.trim()
  const description = resellerEntry?.description?.trim() || mainEntry?.description?.trim()
  const bullets = resellerEntry?.bullets ?? mainEntry?.bullets

  if (eyebrow) out.eyebrow = eyebrow
  if (highlight) out.highlight = highlight
  if (description) out.description = description
  if (bullets !== undefined) out.bullets = bullets

  return Object.keys(out).length ? out : null
}
