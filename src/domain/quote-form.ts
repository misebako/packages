import { z } from 'zod'

export const quoteFieldTypes = ['text', 'select', 'integer_step', 'credential'] as const
export type QuoteFieldType = typeof quoteFieldTypes[number]

export const quoteFieldKeySchema = z
  .string()
  .regex(/^[a-z][a-z0-9_]{0,31}$/)
  .refine(key => !Object.hasOwn(Object.prototype, key) && key !== 'prototype')

export const quoteFieldLabelSchema = z.string().trim().min(1).max(100)

export const publicQuoteFieldSchema = z.object({
  key: z.string(),
  label: z.string(),
  type: z.enum(quoteFieldTypes).optional(),
  options: z.array(z.string()).optional(),
  min: z.int().optional(),
  max: z.int().optional(),
  step: z.int().optional(),
})

export type QuoteFieldLike = z.infer<typeof publicQuoteFieldSchema>

const utf8Encoder = new TextEncoder()

/** Determine the effective input control type of a quote form field. */
export function resolvedQuoteFieldType(field: Pick<QuoteFieldLike, 'type' | 'options'>): QuoteFieldType {
  return field.type ?? (field.options ? 'select' : 'text')
}

/** Check whether a raw string satisfies `integer_step` bounds and step increments. */
export function isIntegerStepValid(
  field: Pick<QuoteFieldLike, 'type' | 'options' | 'min' | 'max' | 'step'>,
  raw: string | undefined,
): boolean {
  if (resolvedQuoteFieldType(field) !== 'integer_step') return true
  if (!raw || !/^[1-9][0-9]{0,9}$/.test(raw)) return false
  const n = Number(raw)
  const min = field.min ?? 1
  const max = field.max ?? Number.MAX_SAFE_INTEGER
  const step = field.step ?? 1
  return Number.isSafeInteger(n) && n >= min && n <= max && (n - min) % step === 0
}

/** Validate buyer-supplied answers against a SKU quote form definition (runtime-agnostic). */
export function validateQuoteFieldAnswers(
  fields: readonly QuoteFieldLike[],
  inputs: Record<string, string>,
): boolean {
  if (Object.keys(inputs).length !== fields.length) return false
  for (const field of fields) {
    if (!Object.hasOwn(inputs, field.key)) return false
    const raw = inputs[field.key]
    if (typeof raw !== 'string') return false
    const kind = resolvedQuoteFieldType(field)
    if (kind === 'select') {
      if (!field.options?.includes(raw)) return false
    } else if (kind === 'integer_step') {
      if (!isIntegerStepValid(field, raw)) return false
    } else if (kind === 'credential') {
      const trimmed = raw.trim()
      if (!trimmed.length || utf8Encoder.encode(trimmed).byteLength > 32768) return false
    } else {
      const trimmed = raw.trim()
      if (!trimmed.length || trimmed.length > 256 || /[\p{Cc}]/u.test(trimmed)) return false
    }
  }
  return true
}

/** Strip `credential` fields from persisted quote answers once fulfillment succeeds. */
export function stripCredentialAnswers(
  fields: readonly Pick<QuoteFieldLike, 'key' | 'type' | 'options'>[],
  inputs: Record<string, string>,
): Record<string, string> | null {
  const credentialKeys = new Set(fields.filter(f => resolvedQuoteFieldType(f) === 'credential').map(f => f.key))
  const kept: Record<string, string> = {}
  for (const [k, v] of Object.entries(inputs)) {
    if (!credentialKeys.has(k)) kept[k] = v
  }
  return Object.keys(kept).length > 0 ? kept : null
}
