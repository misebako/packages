import { describe, expect, it } from 'vitest'
import { currencyFilter, currencyKeywords, currencyLabel, currencyOptions } from '../src/primitives/currency-select.js'

describe('CurrencySelect', () => {
  it('names currencies the way the header currency menu does', () => {
    expect(currencyLabel('USD', 'en-US')).toBe('US Dollar $')
    expect(currencyLabel('JPY', 'zh-CN')).toMatch(/^日元 /)
    expect(currencyKeywords('JPY', 'zh-CN')).toContain('japanese yen')
  })

  it('offers names as labels with codes as values, and searches by code or name', () => {
    const options = currencyOptions(['USD', 'JPY', 'USD'], 'en-US')
    expect(options).toEqual([{ value: 'USD', label: 'US Dollar $' }, { value: 'JPY', label: 'Japanese Yen ¥' }])
    const filter = currencyFilter('en-US')
    const pick = (search: string) => (filter({ options, search, limit: Infinity }) as typeof options).map(option => option.value)
    expect(pick('yen')).toEqual(['JPY'])
    expect(pick('usd')).toEqual(['USD'])
    expect(pick('')).toEqual(['USD', 'JPY'])
  })
})
