import { describe, expect, it } from 'vitest'
import {
  hasStoreInfoPageContent,
  parseStoreFaqByLocale,
  parseStoreInfoPages,
  pickFaqLocale,
  pickInfoPageLocale,
  richTextSchema,
  sanitizeStoreFaqByLocale,
  sanitizeStoreInfoPages,
  sectionsToRichText,
  storeFaqByLocaleSchema,
  storeInfoPagesSchema,
} from '../src/index.js'

const body = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hello' }] }] } as const

describe('store page helpers', () => {
  it('trims info pages and drops empty languages and invalid bodies', () => {
    const cleaned = sanitizeStoreInfoPages({
      about: {
        'en-US': { title: '  About Us  ', intro: '   ' },
        'zh-CN': { title: '   ' },
        'zh-HK': { body: { type: 'doc', content: [{ type: 'paragraph' }] } as never },
      },
      privacy: { 'en-US': { body } },
    })
    expect(cleaned).toEqual({
      about: { 'en-US': { title: 'About Us' } },
      privacy: { 'en-US': { body } },
    })
    expect(storeInfoPagesSchema.safeParse(cleaned).success).toBe(true)
    expect(sanitizeStoreInfoPages({ about: { 'en-US': { title: ' ' } } })).toEqual({})
  })

  it('keeps an explicitly empty FAQ language and drops blank questions and groups', () => {
    const cleaned = sanitizeStoreFaqByLocale({
      'en-US': [
        { title: ' Orders ', items: [{ question: ' Where? ', answer: ' Here. ' }, { question: '', answer: 'x' }] },
        { title: 'Empty', items: [{ question: ' ', answer: ' ' }] },
        { title: '  ', items: [{ question: 'q', answer: 'a' }] },
      ],
      'zh-CN': [],
    })
    expect(cleaned).toEqual({
      'en-US': [{ title: 'Orders', items: [{ question: 'Where?', answer: 'Here.' }] }],
      'zh-CN': [],
    })
    expect(storeFaqByLocaleSchema.safeParse(cleaned).success).toBe(true)
    expect(pickFaqLocale(cleaned, 'zh-HK')).toEqual({ groups: [], locale: 'zh-CN' })
  })

  it('parses stored JSON defensively', () => {
    expect(parseStoreInfoPages(null)).toEqual({})
    expect(parseStoreInfoPages({ about: { 'en-US': { title: 'x', extra: 1 } } })).toEqual({})
    expect(parseStoreFaqByLocale('nope')).toEqual({})
    expect(parseStoreFaqByLocale({ 'en-US': [] })).toEqual({ 'en-US': [] })
  })

  it('detects content and builds an editor template from sections', () => {
    expect(hasStoreInfoPageContent({})).toBe(false)
    expect(hasStoreInfoPageContent({ intro: 'x' })).toBe(true)
    const doc = sectionsToRichText([{ title: 'Heading', body: 'Text' }])
    expect(richTextSchema.safeParse(doc).success).toBe(true)
    expect(pickInfoPageLocale({ 'en-US': { body: doc } }, 'zh-HK')?.locale).toBe('en-US')
  })
})
