'use client'

import { useMemo } from 'react'
import { Group, Select, Text, type ComboboxItem, type OptionsFilter, type SelectProps } from '@mantine/core'
import { currencySymbol } from '@misebako/sdk/money'

const displayNames = new Map<string, Intl.DisplayNames | null>()

function currencyNames(locale: string): Intl.DisplayNames | null {
  if (!displayNames.has(locale)) {
    let names: Intl.DisplayNames | null = null
    try { names = new Intl.DisplayNames([locale], { type: 'currency' }) } catch { /* unsupported locale */ }
    displayNames.set(locale, names)
  }
  return displayNames.get(locale) ?? null
}

/** A currency's name in the reader's language with its symbol, as the header's currency menu shows it ("US Dollar $"). */
export function currencyLabel(code: string, locale: string): string {
  const name = currencyNames(locale)?.of(code) ?? code
  const symbol = currencySymbol(code)
  return name === symbol ? name : `${name} ${symbol}`
}

/** Words a search can match for a currency: its code, its localized label and its English name. */
export function currencyKeywords(code: string, locale: string): string {
  return [code, currencyLabel(code, locale), currencyNames('en-US')?.of(code) ?? ''].join(' ').toLowerCase()
}

/** Select options for currency codes: the code is the value, the localized name the label. Duplicates are dropped. */
export function currencyOptions(currencies: ReadonlyArray<string>, locale: string): ComboboxItem[] {
  return [...new Set(currencies)].map(code => ({ value: code, label: currencyLabel(code, locale) }))
}

/** A Select filter that matches a currency by code, localized name or English name. */
export function currencyFilter(locale: string): OptionsFilter {
  return ({ options, search }) => {
    const term = search.trim().toLowerCase()
    if (!term) return options
    return (options as ComboboxItem[]).filter(option => currencyKeywords(option.value, locale).includes(term))
  }
}

export interface CurrencySelectProps extends Omit<SelectProps, 'data' | 'value' | 'onChange' | 'renderOption' | 'filter' | 'allowDeselect'> {
  /** ISO 4217 codes to offer, in display order. */
  currencies: ReadonlyArray<string>
  value: string | null
  onChange: (code: string) => void
  /** Locale used to name the currencies. */
  locale: string
  /**
   * Size the field to its widest option instead of filling the row, so no name is cut off and the
   * width stays put when the choice changes. Use it where the picker sits inline beside another field.
   */
  fit?: boolean
}

/**
 * Pick a currency by name ("US Dollar $"), with its code beside each option. Search matches the code,
 * the localized name and the English name; it turns on once the list is long enough to need it.
 */
export function CurrencySelect({ currencies, value, onChange, locale, fit = false, comboboxProps, ...rest }: CurrencySelectProps) {
  const data = useMemo(() => currencyOptions(currencies, locale), [currencies, locale])
  const filter = useMemo(() => currencyFilter(locale), [locale])
  const select = (
    <Select
      searchable={data.length > 6}
      {...rest}
      data={data}
      value={value}
      onChange={code => { if (code) onChange(code) }}
      allowDeselect={false}
      filter={filter}
      comboboxProps={{ width: 'max-content', position: 'bottom-end', ...comboboxProps }}
      renderOption={({ option }) => (
        <Group gap="md" justify="space-between" wrap="nowrap" w="100%">
          <Text size="sm" span>{option.label}</Text>
          <Text size="xs" c="dimmed" span className="tabular-nums">{option.value}</Text>
        </Group>
      )}
    />
  )
  if (!fit) return select
  // Every label sits invisibly in the same grid cell as the field, so the cell is as wide as the widest one.
  return (
    <div className="misebako-currency-select">
      {data.map(option => <span key={option.value} className="misebako-currency-select-sizer" aria-hidden="true">{option.label}</span>)}
      {select}
    </div>
  )
}
