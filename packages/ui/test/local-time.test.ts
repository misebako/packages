import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { LocalTime } from '../src/primitives/local-time.js'

describe('LocalTime', () => {
  const iso = '2026-12-05T02:38:09.000Z'

  it('renders date and minute in UTC during SSR so hydration stays deterministic', () => {
    const html = renderToStaticMarkup(createElement(LocalTime, { iso, locale: 'en-US' }))
    const expected = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(new Date(iso))
    const expectedFull = new Intl.DateTimeFormat('en-US', { dateStyle: 'full', timeStyle: 'long', timeZone: 'UTC' }).format(new Date(iso))
    expect(html).toContain(`dateTime="${iso}"`)
    expect(html).toContain(`title="${expectedFull}"`)
    expect(html).toContain(`>${expected}</time>`)
  })

  it('respects explicit timeZone and style overrides', () => {
    const html = renderToStaticMarkup(createElement(LocalTime, { iso, locale: 'zh-CN', timeZone: 'Asia/Shanghai' }))
    const expected = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Shanghai' }).format(new Date(iso))
    expect(html).toContain(`>${expected}</time>`)

    const dateOnly = renderToStaticMarkup(createElement(LocalTime, { iso, locale: 'en-US', style: 'date', timeZone: 'UTC' }))
    const expectedDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(iso))
    expect(dateOnly).toContain(`>${expectedDate}</time>`)
  })

  it('falls back safely on an invalid timestamp', () => {
    const html = renderToStaticMarkup(createElement(LocalTime, { iso: 'not-a-date', locale: 'en-US' }))
    expect(html).toBe('<time dateTime="not-a-date">not-a-date</time>')
  })
})
