'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { ActionIcon, Group, Menu, ScrollArea, Text } from '@mantine/core'
import { currencySymbol } from '@misebako/sdk/money'
import { ArrowLeft, Banknote, ChevronRight, Globe, Languages } from 'lucide-react'

export interface RegionMenuLocaleOption {
  code: string
  name: string
}

export interface RegionMenuLabels {
  region: string
  language: string
  currency: string
  back: string
  search: string
  noLanguage: string
  noCurrency: string
  missingFx: string
}

export interface RegionMenuProps {
  locale: string
  locales: ReadonlyArray<RegionMenuLocaleOption>
  onLocaleChange: (locale: string) => void
  selectedCurrency: string
  currencies: ReadonlyArray<string>
  availableCurrencies: ReadonlySet<string> | ReadonlyArray<string>
  onCurrencyChange: (currency: string) => void
  labels: RegionMenuLabels
}

function createDisplayNames(locale: string, type: 'language' | 'currency'): Intl.DisplayNames | null {
  try {
    return new Intl.DisplayNames([locale], { type })
  } catch {
    return null
  }
}

export function RegionMark({ locale }: { locale: string }) {
  let region: string | undefined
  try {
    region = new Intl.Locale(locale).region
  } catch {
    region = undefined
  }
  if (!region || !/^[A-Z]{2}$/.test(region)) {
    return <Globe size={16} aria-hidden="true" />
  }
  return (
    <span aria-hidden="true">
      {Array.from(region, letter => String.fromCodePoint(0x1f1e6 + letter.charCodeAt(0) - 65)).join('')}
    </span>
  )
}

export function RegionMenu({
  locale,
  locales,
  onLocaleChange,
  selectedCurrency,
  currencies,
  availableCurrencies,
  onCurrencyChange,
  labels,
}: RegionMenuProps) {
  const currencyNames = useMemo(() => createDisplayNames(locale, 'currency'), [locale])
  const languageOptions = useMemo(() => {
    const names = createDisplayNames(locale, 'language')
    const english = createDisplayNames('en-US', 'language')
    return locales.map(item => ({
      code: item.code,
      name: item.name,
      keywords: [item.code, item.name, names?.of(item.code) ?? '', english?.of(item.code) ?? ''].join(' '),
    }))
  }, [locale, locales])

  const currencyOptions = useMemo(() => {
    const english = createDisplayNames('en-US', 'currency')
    return currencies.map(code => {
      const name = currencyNames?.of(code) ?? code
      const symbol = currencySymbol(code)
      const label = name === symbol ? name : `${name} ${symbol}`
      return {
        code,
        label,
        keywords: [code, label, english?.of(code) ?? ''].join(' '),
      }
    })
  }, [currencies, currencyNames])

  const [panel, setPanel] = useState<'language' | 'currency' | null>(null)
  const [search, setSearch] = useState('')
  const languageItem = useRef<HTMLButtonElement>(null)
  const currencyItem = useRef<HTMLButtonElement>(null)
  const searchField = useRef<HTMLInputElement>(null)
  const backButton = useRef<HTMLButtonElement>(null)
  const focusAfter = useRef<'language' | 'currency' | 'search' | 'back' | null>(null)

  useEffect(() => {
    const target = focusAfter.current
    if (target) {
      ({ language: languageItem, currency: currencyItem, back: backButton, search: searchField })[target].current?.focus()
    }
    focusAfter.current = null
  }, [panel])

  const available = useMemo(
    () => (Array.isArray(availableCurrencies) ? new Set(availableCurrencies) : (availableCurrencies as ReadonlySet<string>)),
    [availableCurrencies],
  )

  const normalize = (value: string) => {
    const decomposed = value.normalize('NFKD').replace(/\p{M}/gu, '')
    try {
      return decomposed.toLocaleLowerCase(locale)
    } catch {
      return decomposed.toLowerCase()
    }
  }

  const query = normalize(search.trim())
  const results = panel === 'currency' ? currencyOptions.filter(option => normalize(option.keywords).includes(query)) : []
  const matchingLanguages = panel === 'language' ? languageOptions.filter(option => normalize(option.keywords).includes(query)) : []
  const selectedLocaleName = locales.find(item => item.code === locale)?.name ?? locale
  const selectedCurrencyName = currencyNames?.of(selectedCurrency) ?? selectedCurrency

  function enter(next: 'language' | 'currency', keyboard: boolean) {
    focusAfter.current = keyboard ? 'search' : 'back'
    setSearch('')
    setPanel(next)
  }

  function back() {
    focusAfter.current = panel
    setSearch('')
    setPanel(null)
  }

  return (
    <Menu
      position="bottom-end"
      width="min(19rem, calc(100vw - 1rem))"
      closeOnEscape={!panel}
      returnFocus
      onClose={() => {
        focusAfter.current = null
        setPanel(null)
        setSearch('')
      }}
    >
      <Menu.Target>
        <ActionIcon
          size="input-sm"
          variant="subtle"
          color="gray"
          aria-label={`${labels.region}: ${selectedLocaleName}, ${selectedCurrencyName}`}
        >
          <Globe size={20} aria-hidden="true" />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown
        onKeyDownCapture={event => {
          if (
            !event.nativeEvent.isComposing
            && panel
            && (event.key === 'Escape' || (event.key === 'ArrowLeft' && (event.target !== searchField.current || !search)))
          ) {
            event.preventDefault()
            event.stopPropagation()
            back()
          }
        }}
      >
        {!panel ? (
          (['language', 'currency'] as const).map(next => (
            <Menu.Item
              key={next}
              ref={next === 'language' ? languageItem : currencyItem}
              closeMenuOnClick={false}
              aria-haspopup="menu"
              aria-label={labels[next]}
              aria-description={next === 'language' ? selectedLocaleName : selectedCurrencyName}
              leftSection={next === 'language' ? <Languages size={17} /> : <Banknote size={17} />}
              rightSection={<ChevronRight size={15} />}
              onClick={event => enter(next, event.detail === 0)}
              onKeyDown={event => {
                if (event.key === 'ArrowRight') {
                  event.preventDefault()
                  enter(next, true)
                }
              }}
            >
              <Group justify="space-between" gap="xs">
                <span>{labels[next]}</span>
                <Text component="span" size="xs" c="dimmed">
                  {next === 'language' ? selectedLocaleName : selectedCurrencyName}
                </Text>
              </Group>
            </Menu.Item>
          ))
        ) : (
          <>
            <Group gap="xs" px="xs" py={4}>
              <ActionIcon ref={backButton} variant="subtle" color="gray" aria-label={labels.back} onClick={back}>
                <ArrowLeft size={17} />
              </ActionIcon>
              <Text size="sm" fw={600}>
                {labels[panel]}
              </Text>
            </Group>
            <Menu.Divider />
            <Menu.Search
              ref={searchField}
              aria-label={labels.search}
              placeholder={labels.search}
              autoComplete="off"
              value={search}
              onChange={event => setSearch(event.currentTarget.value)}
            />
            <ScrollArea.Autosize key={`${panel}:${query}`} mah="min(52dvh, 22rem)" type="auto">
              {panel === 'language' ? (
                <>
                  <Menu.RadioGroup value={locale} onChange={onLocaleChange}>
                    <div role="group" aria-label={labels.language}>
                      {matchingLanguages.map(({ code: value, name }) => (
                        <Menu.RadioItem key={value} value={value} closeMenuOnClick>
                          <Group component="span" gap="xs" wrap="nowrap">
                            <RegionMark locale={value} />
                            <span lang={value}>{name}</span>
                          </Group>
                        </Menu.RadioItem>
                      ))}
                    </div>
                  </Menu.RadioGroup>
                  {!matchingLanguages.length && (
                    <Text role="status" c="dimmed" size="sm" p="sm">
                      {labels.noLanguage}
                    </Text>
                  )}
                </>
              ) : (
                <>
                  <Menu.RadioGroup value={selectedCurrency} onChange={onCurrencyChange}>
                    <div role="group" aria-label={labels.currency}>
                      {results.map(({ code, label }) => (
                        <Menu.RadioItem
                          key={code}
                          value={code}
                          closeMenuOnClick
                          disabled={!available.has(code)}
                          title={available.has(code) ? code : `${code} — ${labels.missingFx}`}
                          aria-description={available.has(code) ? code : labels.missingFx}
                          bg={code === selectedCurrency ? 'var(--mantine-primary-color-light)' : undefined}
                          c={code === selectedCurrency ? 'var(--mantine-primary-color-light-color)' : undefined}
                        >
                          <span>{label}</span>
                        </Menu.RadioItem>
                      ))}
                    </div>
                  </Menu.RadioGroup>
                  {!results.length && (
                    <Text role="status" c="dimmed" size="sm" p="sm">
                      {labels.noCurrency}
                    </Text>
                  )}
                  {results.length > 0 && results.every(option => !available.has(option.code)) && (
                    <Text role="status" c="dimmed" size="xs" p="xs">
                      {labels.missingFx}
                    </Text>
                  )}
                </>
              )}
            </ScrollArea.Autosize>
          </>
        )}
      </Menu.Dropdown>
    </Menu>
  )
}
