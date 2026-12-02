import { Typography } from '@mantine/core'
import { Fragment, type ReactNode } from 'react'
import type { RichText } from '@misebako/sdk/rich-text'

/** Allow only safe single-slash relative paths or HTTPS links inside rendered rich text. */
export function isSafeHref(href: string): boolean {
  if (href.startsWith('/') && !href.startsWith('//') && !/[\\\s]/.test(href)) {
    return true
  }
  try {
    return new URL(href).protocol === 'https:'
  } catch {
    return false
  }
}

type Block = RichText['content'][number]

function inline(block: Extract<Block, { type: 'paragraph' | 'heading' }>) {
  return block.content?.map((part, index) => {
    if (part.type === 'hardBreak') return <br key={index} />
    let value: ReactNode = part.text
    for (const mark of part.marks ?? []) {
      if (mark.type === 'bold') {
        value = <strong>{value}</strong>
      } else if (mark.type === 'italic') {
        value = <em>{value}</em>
      } else if (mark.type === 'link' && isSafeHref(mark.attrs.href)) {
        const external = !mark.attrs.href.startsWith('/')
        value = (
          <a
            href={mark.attrs.href}
            target={external ? '_blank' : undefined}
            rel={external ? 'noopener noreferrer nofollow' : undefined}
          >
            {value}
            {external && <span aria-hidden="true"> ↗</span>}
          </a>
        )
      }
    }
    return <Fragment key={index}>{value}</Fragment>
  })
}

export interface RichContentProps {
  value: RichText
  lang?: string
}

/** Render sanitized ProseMirror/TipTap rich text inside Mantine Typography styles. */
export function RichContent({ value, lang }: RichContentProps) {
  return (
    <Typography lang={lang} className="misebako-rich-text">
      {value.content.map((block, index) => {
        if (block.type === 'paragraph') return <p key={index}>{inline(block)}</p>
        if (block.type === 'heading') {
          return block.attrs.level === 2
            ? <h2 key={index}>{inline(block)}</h2>
            : <h3 key={index}>{inline(block)}</h3>
        }
        const rows = block.content.map((item, position) => (
          <li key={position}>
            {item.content.map((row, offset) => <p key={offset}>{inline(row)}</p>)}
          </li>
        ))
        return block.type === 'orderedList'
          ? <ol key={index} start={block.attrs?.start}>{rows}</ol>
          : <ul key={index}>{rows}</ul>
      })}
    </Typography>
  )
}
