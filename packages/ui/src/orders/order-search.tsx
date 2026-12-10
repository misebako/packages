'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Anchor, CloseButton, Group, Loader, Text, TextInput } from '@mantine/core'
import { Search } from 'lucide-react'
import { navigate } from './navigate.js'

export interface OrderSearchProps {
  /** Where the form goes without scripts: the order list's address. */
  action: string
  /** The search in the address now. */
  value: string
  /** Other parts of the address the form keeps, such as the status tab. */
  hidden?: Record<string, string | undefined>
  label: string
  placeholder: string
  clearLabel: string
  /** Read out while `pending`. */
  searchingLabel: string
  maxLength?: number
  pending?: boolean
  /** Runs after a pause in typing, on Enter, and with '' on clear or Esc. */
  onSearch: (q: string) => void
  /** Milliseconds of quiet before a search runs. */
  delay?: number
}

/**
 * The search box over an order list. It sits in a GET form, so it works before scripts load. With them,
 * the list follows the text after a short pause, Enter searches at once and Esc clears.
 */
export function OrderSearch({
  action, value, hidden, label, placeholder, clearLabel, searchingLabel, maxLength = 100, pending = false, onSearch, delay = 300,
}: OrderSearchProps) {
  const [text, setText] = useState(value)
  const input = useRef<HTMLInputElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const sent = useRef(value)
  // Follows the address, as on Back, unless someone is typing.
  useEffect(() => {
    sent.current = value
    if (document.activeElement !== input.current) setText(value)
  }, [value])
  useEffect(() => () => clearTimeout(timer.current), [])

  const send = (next: string) => {
    clearTimeout(timer.current)
    const q = next.trim()
    if (q === sent.current) return
    sent.current = q
    onSearch(q)
  }
  const change = (next: string) => {
    setText(next)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => send(next), delay)
  }
  const clear = () => {
    setText('')
    send('')
    input.current?.focus()
  }

  return (
    <form action={action} method="get" role="search" className="order-search" onSubmit={event => { event.preventDefault(); send(text) }}>
      {Object.entries(hidden ?? {}).map(([name, field]) => field ? <input key={name} type="hidden" name={name} value={field} /> : null)}
      <TextInput ref={input} type="search" name="q" value={text} maxLength={maxLength} enterKeyHint="search" autoComplete="off"
        spellCheck={false} aria-label={label} placeholder={placeholder} classNames={{ input: 'order-search-input' }}
        leftSection={<Search size={16} aria-hidden="true" />}
        rightSection={pending
          ? <Loader size={14} aria-label={searchingLabel} />
          : text ? <CloseButton size="sm" aria-label={clearLabel} title={clearLabel} onClick={clear} /> : null}
        onChange={event => change(event.currentTarget.value)}
        onKeyDown={event => {
          if (event.key === 'Escape' && text) {
            event.preventDefault()
            clear()
          }
        }} />
    </form>
  )
}

export interface OrderSearchSummaryProps {
  /** Such as "2 orders match “spotify”". */
  children: ReactNode
  clearLabel: string
  /** The list without the search. */
  clearHref: string
  onClear?: () => void
}

/** The line over search results: how many matched, and a way back to the whole list. */
export function OrderSearchSummary({ children, clearLabel, clearHref, onClear }: OrderSearchSummaryProps) {
  return (
    <Group justify="space-between" gap="sm" aria-live="polite">
      <Text size="sm" c="dimmed">{children}</Text>
      <Anchor href={clearHref} size="sm" onClick={onClear && navigate(onClear)}>{clearLabel}</Anchor>
    </Group>
  )
}
