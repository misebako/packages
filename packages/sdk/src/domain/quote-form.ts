import { z } from 'zod'

export const quoteFieldTypes = ['text', 'select', 'integer_step', 'credential'] as const
export type QuoteFieldType = typeof quoteFieldTypes[number]

export const quoteFieldKeySchema = z
  .string()
  .regex(/^[a-z][a-z0-9_]{0,31}$/)
  .refine(key => !Object.hasOwn(Object.prototype, key) && key !== 'prototype')

export const quoteFieldLabelSchema = z.string().trim().min(1).max(100)

export const quoteFieldControls = ['text', 'textarea'] as const
export type QuoteFieldControl = typeof quoteFieldControls[number]

/**
 * Credential answer length in UTF-16 code units used when a plugin does not declare `maxLength`.
 * The platform imposes no ceiling of its own; declared limits are honoured as-is.
 */
export const credentialDefaultMaxChars = 32768

/** Longest answer accepted for a plain `text` field unless the plugin declares a higher `maxLength`. */
export const textMaxChars = 256

export const publicQuoteFieldSchema = z.object({
  key: z.string(),
  label: z.string(),
  description: z.string().optional(),
  type: z.enum(quoteFieldTypes).optional(),
  options: z.array(z.string()).optional(),
  min: z.int().optional(),
  max: z.int().optional(),
  step: z.int().optional(),
  control: z.enum(quoteFieldControls).optional(),
  maxLength: z.int().min(1).optional(),
  /** The buyer may leave this field blank. A blank answer is dropped rather than sent. */
  optional: z.boolean().optional(),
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

function isBlank(raw: unknown): boolean {
  return typeof raw !== 'string' || raw.trim().length === 0
}

/**
 * Drop blank answers to `optional` fields, so a field the buyer left empty is not sent at all.
 * Answers to required fields, and unknown keys, are kept for {@link validateQuoteFieldAnswers} to judge.
 */
export function compactQuoteFieldAnswers(
  fields: readonly Pick<QuoteFieldLike, 'key' | 'optional'>[],
  inputs: Record<string, string>,
): Record<string, string> {
  const optional = new Set(fields.filter(f => f.optional === true).map(f => f.key))
  const kept: Record<string, string> = {}
  for (const [k, v] of Object.entries(inputs)) {
    if (!(optional.has(k) && isBlank(v))) kept[k] = v
  }
  return kept
}

/**
 * Validate buyer-supplied answers against a SKU quote form definition (runtime-agnostic).
 * Every required field needs an answer; an `optional` field may be absent or blank.
 * Keys that are not fields of the form are rejected.
 */
export function validateQuoteFieldAnswers(
  fields: readonly QuoteFieldLike[],
  inputs: Record<string, string>,
): boolean {
  const keys = new Set(fields.map(f => f.key))
  if (Object.keys(inputs).some(k => !keys.has(k))) return false
  for (const field of fields) {
    if (!Object.hasOwn(inputs, field.key)) {
      if (field.optional === true) continue
      return false
    }
    const raw = inputs[field.key]
    if (typeof raw !== 'string') return false
    if (field.optional === true && isBlank(raw)) continue
    const kind = resolvedQuoteFieldType(field)
    if (kind === 'select') {
      if (!field.options?.includes(raw)) return false
    } else if (kind === 'integer_step') {
      if (!isIntegerStepValid(field, raw)) return false
    } else if (kind === 'credential') {
      const trimmed = raw.trim()
      const limit = field.maxLength ?? credentialDefaultMaxChars
      if (!trimmed.length || trimmed.length > limit) return false
      if (utf8Encoder.encode(trimmed).byteLength > limit * 8) return false
    } else {
      const trimmed = raw.trim()
      const limit = field.maxLength ?? textMaxChars
      if (!trimmed.length || trimmed.length > limit || /[\p{Cc}]/u.test(trimmed)) return false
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
