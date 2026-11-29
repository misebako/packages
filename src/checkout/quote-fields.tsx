'use client'

import { NativeSelect, NumberInput, PasswordInput, Stack, Textarea, TextInput } from '@mantine/core'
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
  }
}

function groupSeparator(locale: string): string {
  try {
    return new Intl.NumberFormat(locale).formatToParts(1000).find(part => part.type === 'group')?.value ?? ','
  } catch {
    return ','
  }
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

        if (kind === 'select' && field.options?.length) {
          return (
            <NativeSelect
              key={field.key}
              label={field.label}
              description={field.description}
              required
              disabled={disabled}
              value={value}
              data={[
                { value: '', label: labels?.selectPlaceholder ?? '—', disabled: true },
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
              required
              label={field.label}
              min={field.min}
              max={field.max}
              step={step}
              value={value}
              allowDecimal={false}
              allowNegative={false}
              thousandSeparator={thousandSeparator}
              styles={{ input: { fontVariantNumeric: 'tabular-nums' } }}
              description={field.description ?? rangeDescription}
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
                required
                label={field.label}
                description={field.description}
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
              required
              label={field.label}
              description={field.description}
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
            required
            label={field.label}
            description={field.description}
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
