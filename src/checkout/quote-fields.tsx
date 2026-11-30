'use client'

import type { ReactNode } from 'react'
import { Anchor, NativeSelect, NumberInput, PasswordInput, Stack, Text, Textarea, TextInput } from '@mantine/core'
import { credentialDefaultMaxChars, isIntegerStepValid, resolvedQuoteFieldType, textMaxChars } from '@misebako/sdk/quote-form'
import type { ResellerQuoteField } from '@misebako/sdk/schemas'

export interface QuoteFormFieldsProps {
  fields: readonly ResellerQuoteField[]
  values: Record<string, string>
  onChange: (key: string, value: string) => void
  disabled?: boolean
  locale?: string
  labels?: {
    stepRange?: (min: string, max: string, step: string) => string
    invalidStep?: string
    toggleSecret?: string
    selectPlaceholder?: string
    /** Shown beside the label of a field the buyer may leave blank. Defaults to "Optional". */
    optional?: string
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

function fieldLabel(field: ResellerQuoteField, optional: string | undefined): ReactNode {
  if (field.optional !== true) return field.label
  return <>{field.label} <Text component="span" inherit c="dimmed" fw={400}>({optional ?? 'Optional'})</Text></>
}

/** Render dynamic fulfillment / quote input fields declared by a product SKU matching Misebako's storefront modal. */
export function QuoteFormFields({
  fields,
  values,
  onChange,
  disabled,
  locale = 'en-US',
  labels,
}: QuoteFormFieldsProps) {
  if (fields.length === 0) return null
  const thousandSeparator = groupSeparator(locale)

  return (
    <Stack gap="sm">
      {fields.map(field => {
        const kind = resolvedQuoteFieldType(field)
        const value = values[field.key] ?? ''
        const required = field.optional !== true
        const label = fieldLabel(field, labels?.optional)

        if (kind === 'select' && field.options?.length) {
          return (
            <NativeSelect
              key={field.key}
              label={label}
              description={describe(field.description)}
              required={required}
              disabled={disabled}
              value={value}
              data={[
                { value: '', label: labels?.selectPlaceholder ?? '—', disabled: required },
                ...field.options.map(option => ({ value: option, label: option })),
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
