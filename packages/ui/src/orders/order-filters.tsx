'use client'

import { useEffect, useRef, useState } from 'react'
import {
  ActionIcon, Anchor, Badge, Button, CloseButton, Drawer, Group, Indicator, NativeSelect, Popover, SegmentedControl, Stack, Text,
  TextInput,
} from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import type { SharedOrderFilterMessages } from '@misebako/i18n'
import { ListFilter, X } from 'lucide-react'
import { navigate } from './navigate.js'

export type OrderFilterDate = '30d' | '3m' | '1y' | 'custom'
export type OrderFilterDelivery = 'code' | 'direct' | 'manual'

/** Filters as the address carries them. `from` and `to` are YYYY-MM-DD and only go with `date: 'custom'`. */
export interface OrderFilterValue {
  date?: OrderFilterDate
  from?: string
  to?: string
  category?: string
  delivery?: OrderFilterDelivery
  by?: 'me'
}

/** What the buyer's own orders offer. A field shows only when it has a choice to make. */
export interface OrderFilterChoices {
  categories: Array<{ slug: string; name: string }>
  deliveries: OrderFilterDelivery[]
  /** Others on the account placed orders, so Placed By can narrow to the buyer's own. */
  placedBy: boolean
}

/** How many filters `value` applies; a custom range counts once. */
export function orderFilterCount(value: OrderFilterValue) {
  return [value.date, value.category, value.delivery, value.by].filter(Boolean).length
}

/** `value` without empty fields, and without a custom range that has neither end. */
function tidy(value: OrderFilterValue): OrderFilterValue {
  const custom = value.date === 'custom'
  let { from, to } = custom ? value : {}
  if (from && to && from > to) [from, to] = [to, from]
  return {
    ...(value.date && (!custom || from || to) && { date: value.date }),
    ...(from && { from }),
    ...(to && { to }),
    ...(value.category && { category: value.category }),
    ...(value.delivery && { delivery: value.delivery }),
    ...(value.by && { by: value.by }),
  }
}

const same = (a: OrderFilterValue, b: OrderFilterValue) => JSON.stringify(tidy(a)) === JSON.stringify(tidy(b))

export interface OrderFiltersProps {
  value: OrderFilterValue
  choices: OrderFilterChoices
  labels: SharedOrderFilterMessages
  onApply: (next: OrderFilterValue) => void
  /** Counts the orders a draft would leave, for the panel's footer. Left out, the footer shows no count. */
  count?: (draft: OrderFilterValue, signal: AbortSignal) => Promise<number>
  /** Today as YYYY-MM-DD, the latest day a custom range can pick. */
  today?: string
}

/**
 * The Filter button beside the order search. It opens a panel (a sheet from the bottom on a phone) whose choices
 * apply together on Apply; Esc or a click outside closes it and keeps the filters as they were.
 */
export function OrderFilters({ value, choices, labels, onApply, count, today }: OrderFiltersProps) {
  const phone = useMediaQuery('(max-width: 48em)') ?? false
  const [opened, setOpened] = useState(false)
  const [draft, setDraft] = useState(value)
  const active = orderFilterCount(value)
  const open = () => {
    setDraft(value)
    setOpened(true)
  }
  const close = () => setOpened(false)
  const apply = () => {
    setOpened(false)
    if (!same(draft, value)) onApply(tidy(draft))
  }
  const name = active ? `${labels.button} (${active})` : labels.button

  const trigger = phone
    ? <Indicator label={active} size={16} disabled={!active} offset={4}>
        <ActionIcon variant="default" size="input-sm" aria-label={name} title={labels.button} aria-expanded={opened} onClick={opened ? close : open}>
          <ListFilter size={16} aria-hidden="true" />
        </ActionIcon>
      </Indicator>
    : <Button variant="default" leftSection={<ListFilter size={16} aria-hidden="true" />} aria-label={name} aria-expanded={opened}
        onClick={opened ? close : open}
        rightSection={active ? <Badge size="sm" circle aria-hidden="true">{active}</Badge> : undefined}>
        {labels.button}
      </Button>

  const panel = opened && <OrderFilterPanel draft={draft} setDraft={setDraft} choices={choices} labels={labels} count={count} today={today}
    onApply={apply} />

  if (phone) {
    return <>
      {trigger}
      <Drawer opened={opened} onClose={close} position="bottom" size="auto" title={labels.title}
        classNames={{ content: 'order-filter-sheet' }}>
        {panel}
      </Drawer>
    </>
  }
  return (
    <Popover opened={opened} onChange={setOpened} position="bottom-end" width={360} shadow="md" trapFocus returnFocus>
      <Popover.Target>{trigger}</Popover.Target>
      <Popover.Dropdown aria-label={labels.title}>
        <Text fw={600} mb="sm">{labels.title}</Text>
        {panel}
      </Popover.Dropdown>
    </Popover>
  )
}

function OrderFilterPanel({ draft, setDraft, choices, labels, count, today, onApply }: {
  draft: OrderFilterValue
  setDraft: (next: OrderFilterValue) => void
  choices: OrderFilterChoices
  labels: SharedOrderFilterMessages
  count?: OrderFiltersProps['count']
  today?: string
  onApply: () => void
}) {
  const [counted, setCounted] = useState<number>()
  const [counting, setCounting] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const key = JSON.stringify(tidy(draft))
  useEffect(() => {
    if (!count) return
    const controller = new AbortController()
    setCounting(true)
    timer.current = setTimeout(() => {
      count(tidy(draft), controller.signal)
        .then(result => { if (!controller.signal.aborted) setCounted(result) })
        .catch(() => { if (!controller.signal.aborted) setCounted(undefined) })
        .finally(() => { if (!controller.signal.aborted) setCounting(false) })
    }, 250)
    return () => {
      clearTimeout(timer.current)
      controller.abort()
    }
    // `key` stands for the draft's content, so typing the same value again does not count again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, count])

  const set = (patch: Partial<OrderFilterValue>) => setDraft({ ...draft, ...patch })
  const all = 'all'
  const showCategory = choices.categories.length > 1 || Boolean(draft.category)
  const showDelivery = choices.deliveries.length > 1 || Boolean(draft.delivery)
  const deliveries = Array.from(new Set([...choices.deliveries, ...(draft.delivery ? [draft.delivery] : [])]))
  const categories = draft.category && !choices.categories.some(item => item.slug === draft.category)
    ? [...choices.categories, { slug: draft.category, name: draft.category }]
    : choices.categories

  return (
    <form className="order-filter-panel" onSubmit={event => { event.preventDefault(); onApply() }}>
      <Stack gap="md">
        <Stack gap={6} role="group" aria-label={labels.date}>
          <Text size="sm" fw={500} aria-hidden="true">{labels.date}</Text>
          <SegmentedControl fullWidth size="xs" value={draft.date ?? all} aria-label={labels.date}
            onChange={next => set(next === 'custom'
              ? { date: 'custom' }
              : { date: next === all ? undefined : next as OrderFilterDate, from: undefined, to: undefined })}
            data={[
              { value: all, label: labels.all },
              { value: '30d', label: labels.last30Days },
              { value: '3m', label: labels.last3Months },
              { value: '1y', label: labels.lastYear },
              { value: 'custom', label: labels.custom },
            ]} />
          {draft.date === 'custom' && <Group grow gap="sm">
            <TextInput type="date" size="sm" label={labels.from} value={draft.from ?? ''} max={draft.to || today}
              classNames={{ input: 'order-filter-date' }} onChange={event => set({ from: event.currentTarget.value || undefined })} />
            <TextInput type="date" size="sm" label={labels.to} value={draft.to ?? ''} min={draft.from} max={today}
              classNames={{ input: 'order-filter-date' }} onChange={event => set({ to: event.currentTarget.value || undefined })} />
          </Group>}
        </Stack>
        {showCategory && <NativeSelect size="sm" label={labels.category} value={draft.category ?? ''}
          classNames={{ input: 'order-filter-select' }}
          onChange={event => set({ category: event.currentTarget.value || undefined })}
          data={[{ value: '', label: labels.all }, ...categories.map(item => ({ value: item.slug, label: item.name }))]} />}
        {showDelivery && <Stack gap={6} role="group" aria-label={labels.delivery}>
          <Text size="sm" fw={500} aria-hidden="true">{labels.delivery}</Text>
          <SegmentedControl fullWidth size="xs" value={draft.delivery ?? all} aria-label={labels.delivery}
            onChange={next => set({ delivery: next === all ? undefined : next as OrderFilterDelivery })}
            data={[{ value: all, label: labels.all }, ...deliveries.map(kind => ({ value: kind, label: labels[kind] }))]} />
        </Stack>}
        {(choices.placedBy || draft.by) && <Stack gap={6} role="group" aria-label={labels.placedBy}>
          <Text size="sm" fw={500} aria-hidden="true">{labels.placedBy}</Text>
          <SegmentedControl fullWidth size="xs" value={draft.by ?? all} aria-label={labels.placedBy}
            onChange={next => set({ by: next === 'me' ? 'me' : undefined })}
            data={[{ value: all, label: labels.all }, { value: 'me', label: labels.me }]} />
        </Stack>}
        <Group justify="space-between" gap="sm" wrap="nowrap" className="order-filter-footer">
          <Text size="sm" c="dimmed" aria-live="polite" miw={0}>
            {count ? counting ? labels.counting : counted === undefined ? '' : labels.count(counted) : ''}
          </Text>
          <Group gap="xs" wrap="nowrap">
            <Button variant="subtle" color="gray" disabled={!orderFilterCount(tidy(draft))} onClick={() => setDraft({})}>{labels.clear}</Button>
            <Button type="submit">{labels.apply}</Button>
          </Group>
        </Group>
      </Stack>
    </form>
  )
}

export interface OrderFilterChipsProps {
  value: OrderFilterValue
  choices: OrderFilterChoices
  labels: SharedOrderFilterMessages
  /** The list's address with `next` as its filters. */
  href: (next: OrderFilterValue) => string
  onChange?: (next: OrderFilterValue) => void
  /** Formats a YYYY-MM-DD day of a custom range. */
  formatDay?: (day: string) => string
}

/** One chip per applied filter over the order list, each with a way to drop it, and Clear to drop them all. */
export function OrderFilterChips({ value, choices, labels, href, onChange, formatDay = day => day }: OrderFilterChipsProps) {
  const chips: Array<{ key: string; label: string; next: OrderFilterValue }> = []
  const without = (...names: Array<keyof OrderFilterValue>) =>
    Object.fromEntries(Object.entries(value).filter(([name]) => !names.includes(name as keyof OrderFilterValue))) as OrderFilterValue
  if (value.date) {
    chips.push({
      key: 'date',
      label: value.date === 'custom'
        ? labels.chipRange(value.from && formatDay(value.from), value.to && formatDay(value.to))
        : { '30d': labels.chipLast30Days, '3m': labels.chipLast3Months, '1y': labels.chipLastYear }[value.date],
      next: without('date', 'from', 'to'),
    })
  }
  if (value.category) {
    const name = choices.categories.find(item => item.slug === value.category)?.name ?? value.category
    chips.push({ key: 'category', label: labels.chipCategory(name), next: without('category') })
  }
  if (value.delivery) chips.push({ key: 'delivery', label: labels.chipDelivery(labels[value.delivery]), next: without('delivery') })
  if (value.by) chips.push({ key: 'by', label: labels.chipPlacedByMe, next: without('by') })
  if (!chips.length) return null

  return (
    <Group gap="xs" component="ul" className="order-filter-chips" aria-label={labels.applied}>
      {chips.map(chip => (
        <li key={chip.key} className="order-filter-chip">
          <span>{chip.label}</span>
          <CloseButton component="a" href={href(chip.next)} size="xs" radius="xl" aria-label={labels.remove(chip.label)}
            icon={<X size={12} aria-hidden="true" />} onClick={onChange && navigate(() => onChange(chip.next))} />
        </li>
      ))}
      <li>
        <Anchor href={href({})} size="sm" onClick={onChange && navigate(() => onChange({}))}>{labels.clear}</Anchor>
      </li>
    </Group>
  )
}
