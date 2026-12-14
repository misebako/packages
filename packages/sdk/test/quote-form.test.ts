import { describe, expect, it } from 'vitest'
import {
  compactQuoteFieldAnswers,
  credentialDefaultMaxChars,
  isIntegerStepValid,
  isQuoteFieldVisible,
  publicQuoteFieldSchema,
  quoteFieldOptionLabel,
  resolvedQuoteFieldType,
  stripCredentialAnswers,
  validateQuoteFieldAnswers,
  visibleQuoteFields,
} from '../src/domain/quote-form.js'
import { resellerOrderCredentialInputSchema } from '../src/schemas/orders.js'

describe('@misebako/sdk quote-form helpers', () => {
  const fields = [
    { key: 'account', label: 'Account ID', type: 'text' as const },
    { key: 'region', label: 'Region', type: 'select' as const, options: ['US', 'JP'] },
    { key: 'points', label: 'Points', type: 'integer_step' as const, min: 100, max: 500, step: 100 },
    { key: 'pin', label: 'PIN Code', type: 'credential' as const },
  ]

  it('resolves field kinds and validates integer steps cleanly', () => {
    expect(resolvedQuoteFieldType({ type: undefined, options: ['A'] })).toBe('select')
    expect(resolvedQuoteFieldType({ type: undefined })).toBe('text')
    expect(isIntegerStepValid(fields[2]!, '200')).toBe(true)
    expect(isIntegerStepValid(fields[2]!, '250')).toBe(false)
    expect(isIntegerStepValid(fields[2]!, '50')).toBe(false)
    expect(isIntegerStepValid(fields[2]!, '600')).toBe(false)
    expect(isIntegerStepValid(fields[2]!, '0200')).toBe(false)
  })

  it('validates all quote field answers and strips credentials', () => {
    const validInputs = { account: 'user@example.com', region: 'JP', points: '300', pin: 'secret-123' }
    expect(validateQuoteFieldAnswers(fields, validInputs)).toBe(true)
    expect(validateQuoteFieldAnswers(fields, { ...validInputs, region: 'EU' })).toBe(false)
    expect(validateQuoteFieldAnswers(fields, { ...validInputs, account: 'line\nbreak' })).toBe(false)
    expect(validateQuoteFieldAnswers(fields, { account: 'user@example.com', region: 'JP', points: '300' })).toBe(false)

    expect(stripCredentialAnswers(fields, validInputs)).toEqual({
      account: 'user@example.com',
      region: 'JP',
      points: '300',
    })
    expect(stripCredentialAnswers([fields[3]!], { pin: 'only-secret' })).toBeNull()
  })

  it('defaults credential answers to 32768 and honours plugin-declared limits above it', () => {
    const base = { account: 'user@example.com', region: 'JP', points: '300' }
    const atDefault = 'x'.repeat(credentialDefaultMaxChars)
    const declared = 65536
    const atDeclared = 'x'.repeat(declared)
    expect(credentialDefaultMaxChars).toBe(32768)
    expect(validateQuoteFieldAnswers(fields, { ...base, pin: atDefault })).toBe(true)
    expect(validateQuoteFieldAnswers(fields, { ...base, pin: atDefault + 'x' })).toBe(false)
    expect(validateQuoteFieldAnswers([{ ...fields[3]!, maxLength: declared }], { pin: atDeclared })).toBe(true)
    expect(resellerOrderCredentialInputSchema.safeParse({ fieldKey: 'pin', value: atDeclared }).success).toBe(true)
  })

  it('honours plugin-declared control and maxLength without a platform ceiling', () => {
    const declared = publicQuoteFieldSchema.parse({ key: 'session', label: 'ChatGPT Session', type: 'credential', control: 'textarea', maxLength: 65000 })
    const narrow = [{ ...declared, maxLength: 12 }]
    expect(validateQuoteFieldAnswers(narrow, { session: 'x'.repeat(12) })).toBe(true)
    expect(validateQuoteFieldAnswers(narrow, { session: 'x'.repeat(13) })).toBe(false)
    expect(validateQuoteFieldAnswers([{ ...declared, maxLength: 8 }], { session: 'x'.repeat(9) })).toBe(false)
    expect(publicQuoteFieldSchema.safeParse({ key: 'session', label: 'x', control: 'text', maxLength: 200_000 }).success).toBe(true)
  })

  it('lets the buyer leave an optional field blank and drops it before sending', () => {
    const form = [
      { key: 'session', label: 'Session', type: 'credential' as const },
      { key: 'gift_note', label: 'Gift Note', optional: true, maxLength: 64 },
    ]
    expect(publicQuoteFieldSchema.parse(form[1]).optional).toBe(true)
    expect(validateQuoteFieldAnswers(form, { session: '{}' })).toBe(true)
    expect(validateQuoteFieldAnswers(form, { session: '{}', gift_note: '   ' })).toBe(true)
    expect(validateQuoteFieldAnswers(form, { session: '{}', gift_note: 'Surprise!' })).toBe(true)
    expect(validateQuoteFieldAnswers(form, { session: '{}', gift_note: 'x'.repeat(65) })).toBe(false)
    expect(validateQuoteFieldAnswers(form, { session: '{}', gift_note: 'line\nbreak' })).toBe(false)
    // Optional does not excuse the required field, nor allow keys the form does not have.
    expect(validateQuoteFieldAnswers(form, { gift_note: 'Surprise!' })).toBe(false)
    expect(validateQuoteFieldAnswers(form, { session: '{}', other: 'x' })).toBe(false)
    expect(validateQuoteFieldAnswers(form, { session: '' })).toBe(false)

    expect(compactQuoteFieldAnswers(form, { session: ' ', gift_note: ' ' })).toEqual({ session: ' ' })
    expect(compactQuoteFieldAnswers(form, { session: '{}', gift_note: 'Surprise!' })).toEqual({ session: '{}', gift_note: 'Surprise!' })
  })

  describe('conditional fields', () => {
    const form = [
      { key: 'name', label: 'Name', optional: true },
      { key: 'address', label: 'Address', type: 'select' as const, control: 'segmented' as const, options: ['default', 'custom'],
        optionLabels: ['Default', 'Custom'], defaultValue: 'default', optional: true },
      { key: 'line1', label: 'Line 1', showWhen: { key: 'address', value: 'custom' } },
      { key: 'line2', label: 'Line 2', optional: true, showWhen: { key: 'address', value: 'custom' } },
      { key: 'country', label: 'Country', type: 'select' as const, options: ['US'], optionLabels: ['United States'],
        defaultValue: 'US', showWhen: { key: 'address', value: 'custom' } },
    ]

    it('shows dependent fields only while the controlling answer matches, using its default when blank', () => {
      expect(visibleQuoteFields(form, {}).map(f => f.key)).toEqual(['name', 'address'])
      expect(visibleQuoteFields(form, { address: 'custom' }).map(f => f.key)).toEqual(['name', 'address', 'line1', 'line2', 'country'])
      // A field judged without its controller stays shown.
      expect(isQuoteFieldVisible(form[2]!, [form[2]!], {})).toBe(true)
      expect(quoteFieldOptionLabel(form[4]!, 'US')).toBe('United States')
      expect(quoteFieldOptionLabel({ options: ['A'] }, 'A')).toBe('A')
    })

    it('ignores hidden answers, requires shown ones, and fills defaults', () => {
      expect(validateQuoteFieldAnswers(form, {})).toBe(true)
      expect(validateQuoteFieldAnswers(form, { address: 'default', line1: 'stale' })).toBe(true)
      expect(compactQuoteFieldAnswers(form, { address: '', line1: 'stale', name: '' })).toEqual({ address: 'default' })
      expect(validateQuoteFieldAnswers(form, { address: 'custom' })).toBe(false)
      expect(validateQuoteFieldAnswers(form, { address: 'custom', line1: '1 Main St' })).toBe(true)
      expect(validateQuoteFieldAnswers(form, { address: 'custom', line1: '1 Main St', country: 'CA' })).toBe(false)
      expect(compactQuoteFieldAnswers(form, { address: 'custom', line1: '1 Main St', line2: ' ', country: '' }))
        .toEqual({ address: 'custom', line1: '1 Main St', country: 'US' })
    })

    it('parses the new public field properties', () => {
      expect(publicQuoteFieldSchema.parse(form[4])).toMatchObject({ optionLabels: ['United States'], defaultValue: 'US', showWhen: { key: 'address', value: 'custom' } })
      expect(publicQuoteFieldSchema.parse(form[1]).control).toBe('segmented')
    })
  })
})
