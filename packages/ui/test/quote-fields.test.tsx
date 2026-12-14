import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MantineProvider } from '@mantine/core'
import { describe, expect, it } from 'vitest'
import type { ResellerQuoteField } from '@misebako/sdk/schemas'
import { QuoteFormFields } from '../src/checkout/quote-fields.js'
import { misebakoTheme } from '../src/theme/index.js'

const form: ResellerQuoteField[] = [
  { key: 'address', label: 'Billing Address', type: 'select', control: 'segmented', options: ['default', 'custom'],
    optionLabels: ['Default', 'Custom'], defaultValue: 'default', optional: true },
  { key: 'line1', label: 'Address Line 1', showWhen: { key: 'address', value: 'custom' } },
  { key: 'state', label: 'State', type: 'select', options: ['OR'], optionLabels: ['Oregon'], showWhen: { key: 'address', value: 'custom' } },
  { key: 'country', label: 'Country', type: 'select', options: ['US'], optionLabels: ['United States'], defaultValue: 'US',
    showWhen: { key: 'address', value: 'custom' } },
]

const render = (values: Record<string, string>, fields = form, whole?: readonly ResellerQuoteField[]) => renderToStaticMarkup(
  createElement(MantineProvider, { theme: misebakoTheme },
    createElement(QuoteFormFields, { fields, form: whole, values, onChange: () => undefined })))

describe('QuoteFormFields', () => {
  it('shows a segmented toggle and hides dependent fields until their answer is chosen', () => {
    const html = render({})
    expect(html).toContain('role="radiogroup"')
    expect(html).toContain('Custom')
    expect(html).not.toContain('Address Line 1')
  })

  it('shows dependent fields with option labels and defaults', () => {
    const html = render({ address: 'custom' })
    expect(html).toContain('Address Line 1')
    expect(html).toContain('>Oregon</option>')
    expect(html).toMatch(/<option value="US" selected="">United States<\/option>/)
    expect(html).not.toContain('>—</option><option value="US"')
  })

  it('judges a single field against the whole form', () => {
    expect(render({}, [form[1]!], form)).not.toContain('Address Line 1')
    expect(render({ address: 'custom' }, [form[1]!], form)).toContain('Address Line 1')
  })
})
