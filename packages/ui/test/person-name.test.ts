import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MantineProvider } from '@mantine/core'
import { describe, expect, it } from 'vitest'
import { personName } from '@misebako/sdk/person-name'
import { PersonName } from '../src/primitives/person-name.js'

const wrap = (node: ReturnType<typeof createElement>) =>
  renderToStaticMarkup(createElement(MantineProvider, { children: node }))

describe('PersonName', () => {
  it('renders operator lines email first with each line bidi-isolated', () => {
    const markup = wrap(createElement(PersonName, {
      name: personName({ email: 'avery@x.io', name: '\u05D0\u05D1 Avery' }, 'operator'),
      href: '/admin/users/accounts/1',
      notes: ['Noren Store'],
    }))
    expect(markup.indexOf('avery@x.io')).toBeLessThan(markup.indexOf('Avery'))
    expect(markup).toContain('href="/admin/users/accounts/1"')
    expect(markup.match(/<bdi>/g)).toHaveLength(3)
    expect(markup).toContain('Noren Store')
  })

  it('renders inline lines side by side without a separator and omits a missing secondary line', () => {
    const inline = wrap(createElement(PersonName, { name: { primary: 'Avery', secondary: 'avery@x.io' }, layout: 'inline' }))
    expect(inline).not.toContain('·')
    expect(inline.match(/<bdi>/g)).toHaveLength(2)
    const single = wrap(createElement(PersonName, { name: { primary: 'avery@x.io', secondary: null } }))
    expect(single.match(/<bdi>/g)).toHaveLength(1)
  })
})
