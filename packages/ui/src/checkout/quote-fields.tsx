'use client'

import type { ReactNode } from 'react'
import { Anchor, Input, NativeSelect, NumberInput, PasswordInput, SegmentedControl, Stack, Textarea, TextInput } from '@mantine/core'
import {
  credentialDefaultMaxChars,
  isIntegerStepValid,
  quoteFieldOptionLabel,
  resolvedQuoteFieldType,
  textMaxChars,
  visibleQuoteFields,
} from '@misebako/sdk/quote-form'
import type { ResellerQuoteField } from '@misebako/sdk/schemas'

export interface QuoteFormFieldsProps {
  fields: readonly ResellerQuoteField[]
  /** The whole form, when `fields` is part of it, so fields shown only for another field's answer are judged correctly. */
  form?: readonly ResellerQuoteField[]
  values: Record<string, string>
  onChange: (key: string, value: string) => void
  disabled?: boolean
  locale?: string
  labels?: {
    stepRange?: (min: string, max: string, step: string) => string
    invalidStep?: string
    toggleSecret?: string
    selectPlaceholder?: string
  }
}

function groupSeparator(locale: string): string {
  try {
    return new Intl.NumberFormat(locale).formatToParts(1000).find(part => part.type === 'group')?.value ?? ','
  } catch {
    return ','
  }
}

// Stops at whitespace and CJK punctuation so a URL embedded in Chinese copy ends where the URL does.
const urlPattern = /https:\/\/[A-Za-z0-9\-._~:/?#[\]@!$&'*+,;=%]+/g

function trimUrl(url: string): string {
  return url.replace(/[.,;:!?'\]]+$/, '')
}

/** Description text with https links made clickable, so instructions like "open this page" are one tap away. */
function FieldDescription({ text }: { text: string }) {
  const parts: ReactNode[] = []
  let last = 0
  for (const match of text.matchAll(urlPattern)) {
    const url = trimUrl(match[0])
    const start = match.index
    if (start > last) parts.push(text.slice(last, start))
    parts.push(
      <Anchor key={start} href={url} target="_blank" rel="noopener noreferrer" inherit style={{ overflowWrap: 'anywhere' }}>
        {url}
      </Anchor>,
    )
    last = start + url.length
  }
  if (last === 0) return text
  if (last < text.length) parts.push(text.slice(last))
  return <>{parts}</>
}

function describe(text: string | undefined, extra?: string): ReactNode {
  if (!text) return extra
  if (!extra) return <FieldDescription text={text} />
  return <><FieldDescription text={text} /><br />{extra}</>
}

/** Render dynamic fulfillment / quote input fields declared by a product SKU matching Misebako's storefront modal. */
export function QuoteFormFields({
  fields,
  form,
  values,
  onChange,
  disabled,
  locale = 'en-US',
  labels,
}: QuoteFormFieldsProps) {
  const shown = new Set(visibleQuoteFields(form ?? fields, values).map(field => field.key))
  const visible = fields.filter(field => shown.has(field.key))
  if (visible.length === 0) return null
  const thousandSeparator = groupSeparator(locale)

  return (
    <Stack gap="sm">
      {visible.map(field => {
        const kind = resolvedQuoteFieldType(field)
        const value = values[field.key] ?? ''
        const required = field.optional !== true
        const label = field.label

        if (kind === 'select' && field.options?.length) {
          const selected = value || field.defaultValue || ''
          const options = field.options.map(option => ({ value: option, label: quoteFieldOptionLabel(field, option) }))
          if (field.control === 'segmented') {
            return (
              <Input.Wrapper key={field.key} labelElement="div" label={label} description={describe(field.description)}>
                <SegmentedControl
                  role="radiogroup"
                  aria-label={label}
                  fullWidth
                  mt={4}
                  disabled={disabled}
                  value={selected || field.options[0]!}
                  data={options}
                  onChange={next => onChange(field.key, next)}
                />
              </Input.Wrapper>
            )
          }
          return (
            <NativeSelect
              key={field.key}
              label={label}
              description={describe(field.description)}
              required={required}
              disabled={disabled}
              value={selected}
              data={[
                ...(field.defaultValue === undefined ? [{ value: '', label: labels?.selectPlaceholder ?? '—', disabled: required }] : []),
                ...options,
              ]}
              onChange={event => onChange(field.key, event.currentTarget.value)}
            />
          )
        }

        if (kind === 'integer_step') {
          const invalid = Boolean(value && !isIntegerStepValid(field, value))
          const step = field.step ?? 1
          const rangeDescription = field.min !== undefined && field.max !== undefined && labels?.stepRange
            ? labels.stepRange(
                field.min.toLocaleString(locale),
                field.max.toLocaleString(locale),
                step.toLocaleString(locale),
              )
            : undefined
          const fallbackError = rangeDescription
            ?? (field.min !== undefined && field.max !== undefined
              ? `${field.min.toLocaleString(locale)}–${field.max.toLocaleString(locale)} (×${step.toLocaleString(locale)})`
              : 'Enter a valid whole number.')

          return (
            <NumberInput
              key={field.key}
              required={required}
              label={label}
              min={field.min}
              max={field.max}
              step={step}
              value={value}
              allowDecimal={false}
              allowNegative={false}
              thousandSeparator={thousandSeparator}
              styles={{ input: { fontVariantNumeric: 'tabular-nums' } }}
              description={describe(field.description, rangeDescription)}
              error={invalid ? (labels?.invalidStep ?? fallbackError) : undefined}
              disabled={disabled}
              onChange={next => onChange(field.key, next === '' ? '' : String(next))}
            />
          )
        }

        if (kind === 'credential') {
          const maxLength = field.maxLength ?? credentialDefaultMaxChars
          if (field.control === 'text') {
            return (
              <PasswordInput
                key={field.key}
                required={required}
                label={label}
                description={describe(field.description)}
                maxLength={maxLength}
                autoComplete="off"
                spellCheck={false}
                disabled={disabled}
                value={value}
                visibilityToggleButtonProps={{ 'aria-label': labels?.toggleSecret ?? 'Show or Hide Value' }}
                onChange={event => onChange(field.key, event.currentTarget.value)}
              />
            )
          }
          return (
            <Textarea
              key={field.key}
              required={required}
              label={label}
              description={describe(field.description)}
              maxLength={maxLength}
              autoComplete="off"
              spellCheck={false}
              autosize
              minRows={3}
              maxRows={8}
              styles={{ input: { fontFamily: 'var(--mantine-font-family-monospace)' } }}
              disabled={disabled}
              value={value}
              onChange={event => onChange(field.key, event.currentTarget.value)}
            />
          )
        }

        return (
          <TextInput
            key={field.key}
            required={required}
            label={label}
            description={describe(field.description)}
            maxLength={field.maxLength ?? textMaxChars}
            autoComplete="off"
            disabled={disabled}
            value={value}
            onChange={event => onChange(field.key, event.currentTarget.value)}
          />
        )
      })}
    </Stack>
  )
}
