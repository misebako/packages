import { describe, expect, it } from 'vitest'
import {
  isIntegerStepValid,
  resolvedQuoteFieldType,
  stripCredentialAnswers,
  validateQuoteFieldAnswers,
} from '../src/domain/quote-form.js'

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
})
