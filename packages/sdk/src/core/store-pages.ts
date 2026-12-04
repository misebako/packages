import { z } from 'zod'
import { heroLocales } from './hero.js'
import { richTextSchema, type RichText } from './rich-text.js'

/** Locales a store can publish About, Privacy and FAQ content in. Same set as the hero. */
export const storePageLocales = heroLocales
export type StorePageLocale = typeof storePageLocales[number]

export const storeInfoPageKinds = ['about', 'privacy'] as const
export type StoreInfoPageKind = typeof storeInfoPageKinds[number]

export const storeInfoPageLimits = { title: 160, intro: 600 } as const
export const storeFaqLimits = { groups: 12, items: 30, groupTitle: 120, question: 240, answer: 2000 } as const

/** One language of an About or Privacy page. Every field is optional; an empty entry means "not published". */
export const storeInfoPageLocaleSchema = z.strictObject({
  title: z.string().trim().min(1).max(storeInfoPageLimits.title).optional(),
  intro: z.string().trim().min(1).max(storeInfoPageLimits.intro).optional(),
  body: richTextSchema.optional(),
})
export type StoreInfoPageLocale = z.infer<typeof storeInfoPageLocaleSchema>

export const storeInfoPageByLocaleSchema = z.partialRecord(z.enum(storePageLocales), storeInfoPageLocaleSchema)
export type StoreInfoPageByLocale = z.infer<typeof storeInfoPageByLocaleSchema>

/** A store's own About and Privacy pages, by language. */
export const storeInfoPagesSchema = z.strictObject({
  about: storeInfoPageByLocaleSchema.optional(),
  privacy: storeInfoPageByLocaleSchema.optional(),
})
export type StoreInfoPages = z.infer<typeof storeInfoPagesSchema>

export const storeFaqItemSchema = z.strictObject({
  question: z.string().trim().min(1).max(storeFaqLimits.question),
  answer: z.string().trim().min(1).max(storeFaqLimits.answer),
})
export type StoreFaqItem = z.infer<typeof storeFaqItemSchema>

export const storeFaqGroupSchema = z.strictObject({
  title: z.string().trim().min(1).max(storeFaqLimits.groupTitle),
  items: z.array(storeFaqItemSchema).max(storeFaqLimits.items),
})
export type StoreFaqGroup = z.infer<typeof storeFaqGroupSchema>

/**
 * A store's FAQ, by language. A missing language uses the built-in FAQ;
 * an empty list hides the FAQ for that language.
 */
export const storeFaqByLocaleSchema = z.partialRecord(z.enum(storePageLocales), z.array(storeFaqGroupSchema).max(storeFaqLimits.groups))
export type StoreFaqByLocale = z.infer<typeof storeFaqByLocaleSchema>

export function hasStoreInfoPageContent(entry?: StoreInfoPageLocale | null): entry is StoreInfoPageLocale {
  return Boolean(entry && (entry.title?.trim() || entry.intro?.trim() || entry.body))
}

/** Trim fields, drop empty entries and bodies that fail validation. */
export function sanitizeStoreInfoPageByLocale(raw?: StoreInfoPageByLocale | null): StoreInfoPageByLocale {
  if (!raw) return {}
  const out: StoreInfoPageByLocale = {}
  for (const code of storePageLocales) {
    const entry = raw[code]
    if (!entry) continue
    const clean: StoreInfoPageLocale = {}
    const title = entry.title?.trim()
    const intro = entry.intro?.trim()
    if (title) clean.title = title
    if (intro) clean.intro = intro
    if (entry.body) {
      const body = richTextSchema.safeParse(entry.body)
      if (body.success) clean.body = body.data
    }
    if (Object.keys(clean).length) out[code] = clean
  }
  return out
}

export function sanitizeStoreInfoPages(raw?: StoreInfoPages | null): StoreInfoPages {
  if (!raw) return {}
  const out: StoreInfoPages = {}
  for (const kind of storeInfoPageKinds) {
    const map = sanitizeStoreInfoPageByLocale(raw[kind])
    if (Object.keys(map).length) out[kind] = map
  }
  return out
}

/**
 * Trim questions and answers, then drop blank questions and empty groups.
 * A language that was explicitly set to an empty list stays empty (FAQ hidden).
 */
export function sanitizeStoreFaqByLocale(raw?: StoreFaqByLocale | null): StoreFaqByLocale {
  if (!raw) return {}
  const out: StoreFaqByLocale = {}
  for (const code of storePageLocales) {
    if (!Object.prototype.hasOwnProperty.call(raw, code)) continue
    const groups = raw[code]
    if (!Array.isArray(groups)) continue
    out[code] = groups
      .map(group => ({
        title: group.title.trim(),
        items: group.items
          .map(item => ({ question: item.question.trim(), answer: item.answer.trim() }))
          .filter(item => item.question && item.answer),
      }))
      .filter(group => group.title && group.items.length > 0)
  }
  return out
}

export function parseStoreInfoPages(raw: unknown): StoreInfoPages {
  const parsed = storeInfoPagesSchema.safeParse(raw ?? {})
  return parsed.success ? parsed.data : {}
}

export function parseStoreFaqByLocale(raw: unknown): StoreFaqByLocale {
  const parsed = storeFaqByLocaleSchema.safeParse(raw ?? {})
  return parsed.success ? parsed.data : {}
}

/** Turn plain heading/body sections (like the built-in page text) into a rich-text document an editor can load. */
export function sectionsToRichText(sections: ReadonlyArray<{ title: string; body: string }>): RichText {
  return {
    type: 'doc',
    content: sections.flatMap(({ title, body }) => [
      { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: title }] },
      { type: 'paragraph', content: [{ type: 'text', text: body }] },
    ]),
  } as RichText
}
