import { z } from 'zod'

const href = z.string().max(2048).refine(value => {
  if (value.startsWith('/') && !/[\\\s]/.test(value) && !value.startsWith('//')) return true
  try { return new URL(value).protocol === 'https:' } catch { return false }
})

const mark = z.discriminatedUnion('type', [
  z.object({ type: z.literal('bold') }),
  z.object({ type: z.literal('italic') }),
  z.object({ type: z.literal('link'), attrs: z.object({ href }) }),
])

const inline = z.discriminatedUnion('type', [
  z.object({ type: z.literal('text'), text: z.string().min(1).max(24000), marks: z.array(mark).max(3).optional() }),
  z.object({ type: z.literal('hardBreak') }),
])

const content = z.array(inline).max(500).optional()
const paragraph = z.object({ type: z.literal('paragraph'), content })
const heading = z.object({ type: z.literal('heading'), attrs: z.object({ level: z.union([z.literal(2), z.literal(3)]) }), content })
const listContent = z.array(z.object({ type: z.literal('listItem'), content: z.array(paragraph).min(1).max(32) })).min(1).max(150)
const block = z.discriminatedUnion('type', [
  paragraph,
  heading,
  z.object({ type: z.literal('bulletList'), content: listContent }),
  z.object({ type: z.literal('orderedList'), attrs: z.object({ start: z.int().min(1).max(9999).optional() }).optional(), content: listContent }),
])

export const richTextSchema = z.object({ type: z.literal('doc'), content: z.array(block).min(1).max(240) })
  .refine(value => JSON.stringify(value).length <= 64000 && value.content.some(blockItem => {
    const paragraphs = blockItem.type === 'bulletList' || blockItem.type === 'orderedList'
      ? blockItem.content.flatMap(item => item.content)
      : [blockItem]
    return paragraphs.some(row => row.content?.some(part => part.type === 'text' && part.text.trim()))
  }))

export type RichText = z.infer<typeof richTextSchema>

/** Extract a concise plain-text summary from a rich text document for cards and metadata. */
export function richTextSummary(doc: RichText, maxLen = 160): string {
  const parts: string[] = []
  for (const blockItem of doc.content) {
    const paragraphs = blockItem.type === 'bulletList' || blockItem.type === 'orderedList'
      ? blockItem.content.flatMap(item => item.content)
      : [blockItem]
    for (const p of paragraphs) {
      for (const node of p.content ?? []) {
        if (node.type === 'text' && node.text.trim()) {
          parts.push(node.text.trim())
        }
      }
    }
  }
  const joined = parts.join(' ').replace(/\s+/g, ' ').trim()
  if (joined.length <= maxLen) return joined
  return `${joined.slice(0, maxLen - 1).trimEnd()}…`
}
