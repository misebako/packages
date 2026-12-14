import { z } from 'zod'

export const quoteFieldTypes = ['text', 'select', 'integer_step', 'credential'] as const
export type QuoteFieldType = typeof quoteFieldTypes[number]

export const quoteFieldKeySchema = z
  .string()
  .regex(/^[a-z][a-z0-9_]{0,31}$/)
  .refine(key => !Object.hasOwn(Object.prototype, key) && key !== 'prototype')

export const quoteFieldLabelSchema = z.string().trim().min(1).max(100)

/** `text`/`textarea` style `credential` fields; `segmented` shows a `select` field's options as a toggle. */
export const quoteFieldControls = ['text', 'textarea', 'segmented'] as const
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
  /** Display labels for `options`, in the same order; the option itself is still the submitted answer. */
  optionLabels: z.array(z.string()).optional(),
  /** Answer used when the buyer leaves this `select` field blank. */
  defaultValue: z.string().optional(),
  /** Show the field only while another `select` field's answer (or its default) equals `value`. */
  showWhen: z.object({ key: z.string(), value: z.string() }).optional(),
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

type VisibilityField = Pick<QuoteFieldLike, 'key' | 'defaultValue' | 'showWhen'>

/** The answer a field takes: the buyer's, or its `defaultValue` when they left it blank. */
export function effectiveQuoteFieldAnswer(field: Pick<QuoteFieldLike, 'key' | 'defaultValue'>, inputs: Record<string, string>): string | undefined {
  const raw = Object.hasOwn(inputs, field.key) ? inputs[field.key] : undefined
  return isBlank(raw) ? field.defaultValue : raw
}

/**
 * Whether a field is shown for these answers. A field without `showWhen` always is; a field whose
 * controlling field is not in `fields` is treated as shown, so a single field can still be judged alone.
 */
export function isQuoteFieldVisible(field: VisibilityField, fields: readonly VisibilityField[], inputs: Record<string, string>): boolean {
  if (!field.showWhen) return true
  const controller = fields.find(f => f.key === field.showWhen!.key)
  if (!controller) return true
  return effectiveQuoteFieldAnswer(controller, inputs) === field.showWhen.value
}

/** The fields shown for these answers, in form order. */
export function visibleQuoteFields<T extends VisibilityField>(fields: readonly T[], inputs: Record<string, string>): T[] {
  return fields.filter(field => isQuoteFieldVisible(field, fields, inputs))
}

/** The label shown for one option of a `select` field. */
export function quoteFieldOptionLabel(field: Pick<QuoteFieldLike, 'options' | 'optionLabels'>, option: string): string {
  const index = field.options?.indexOf(option) ?? -1
  return (index >= 0 ? field.optionLabels?.[index] : undefined) ?? option
}

/** Strategy contract for validating one quote-form field answer. */
export interface QuoteFieldValidator {
  readonly type: QuoteFieldType
  validate(field: QuoteFieldLike, raw: string): boolean
}

/** Base validator handling optional-blank short-circuiting and trimmed length bounds. */
export abstract class AbstractQuoteFieldValidator implements QuoteFieldValidator {
  abstract readonly type: QuoteFieldType

  validate(field: QuoteFieldLike, raw: string): boolean {
    if (field.optional === true && isBlank(raw)) return true
    return this.validateValue(field, raw)
  }

  protected isWithinTrimmedLimit(raw: string, defaultLimit: number, field: QuoteFieldLike): string | null {
    const trimmed = raw.trim()
    const limit = field.maxLength ?? defaultLimit
    if (!trimmed.length || trimmed.length > limit) return null
    return trimmed
  }

  protected abstract validateValue(field: QuoteFieldLike, raw: string): boolean
}

/** Validator for `select` quote fields checking membership in declared `options`. */
export class SelectQuoteFieldValidator extends AbstractQuoteFieldValidator {
  readonly type = 'select' as const

  protected validateValue(field: QuoteFieldLike, raw: string): boolean {
    return Boolean(field.options?.includes(raw))
  }
}

/** Validator for `integer_step` quote fields checking integer bounds and step increment. */
export class IntegerStepQuoteFieldValidator extends AbstractQuoteFieldValidator {
  readonly type = 'integer_step' as const

  protected validateValue(field: QuoteFieldLike, raw: string): boolean {
    return isIntegerStepValid(field, raw)
  }
}

/** Validator for `credential` quote fields honouring declared or default UTF-16 and UTF-8 limits. */
export class CredentialQuoteFieldValidator extends AbstractQuoteFieldValidator {
  readonly type = 'credential' as const

  protected validateValue(field: QuoteFieldLike, raw: string): boolean {
    const trimmed = this.isWithinTrimmedLimit(raw, credentialDefaultMaxChars, field)
    if (trimmed === null) return false
    const limit = field.maxLength ?? credentialDefaultMaxChars
    return utf8Encoder.encode(trimmed).byteLength <= limit * 8
  }
}

/** Validator for plain `text` quote fields rejecting blank values, overflow, and control characters. */
export class TextQuoteFieldValidator extends AbstractQuoteFieldValidator {
  readonly type = 'text' as const

  protected validateValue(field: QuoteFieldLike, raw: string): boolean {
    const trimmed = this.isWithinTrimmedLimit(raw, textMaxChars, field)
    if (trimmed === null) return false
    return !/[\p{Cc}]/u.test(trimmed)
  }
}

const DEFAULT_QUOTE_FIELD_VALIDATORS = {
  text: new TextQuoteFieldValidator(),
  select: new SelectQuoteFieldValidator(),
  integer_step: new IntegerStepQuoteFieldValidator(),
  credential: new CredentialQuoteFieldValidator(),
} satisfies Record<QuoteFieldType, QuoteFieldValidator>

/** Registry resolving concrete `QuoteFieldValidator` strategies by `QuoteFieldType`. */
export class QuoteFieldValidatorFactory {
  private readonly validators: Readonly<Record<QuoteFieldType, QuoteFieldValidator>>

  constructor(
    validators: Readonly<Record<QuoteFieldType, QuoteFieldValidator>> = DEFAULT_QUOTE_FIELD_VALIDATORS,
  ) {
    this.validators = validators
  }

  get(type: QuoteFieldType): QuoteFieldValidator {
    return this.validators[type]
  }
}

export const defaultQuoteFieldValidatorFactory = new QuoteFieldValidatorFactory()

/**
 * Drop answers to hidden fields and blank answers to `optional` fields, so neither is sent at all,
 * and fill a shown field's `defaultValue` when it was left blank.
 * Answers to required fields, and unknown keys, are kept for {@link validateQuoteFieldAnswers} to judge.
 */
export function compactQuoteFieldAnswers(
  fields: readonly Pick<QuoteFieldLike, 'key' | 'optional' | 'defaultValue' | 'showWhen'>[],
  inputs: Record<string, string>,
): Record<string, string> {
  const byKey = new Map(fields.map(f => [f.key, f]))
  const kept: Record<string, string> = {}
  for (const [k, v] of Object.entries(inputs)) {
    const field = byKey.get(k)
    if (field && !isQuoteFieldVisible(field, fields, inputs)) continue
    if (field?.defaultValue !== undefined && isBlank(v)) continue
    if (!(field?.optional === true && isBlank(v))) kept[k] = v
  }
  for (const field of fields) {
    if (field.defaultValue === undefined || !isBlank(kept[field.key]) || !isQuoteFieldVisible(field, fields, inputs)) continue
    kept[field.key] = field.defaultValue
  }
  return kept
}

/**
 * Validate buyer-supplied answers against a SKU quote form definition (runtime-agnostic).
 * Every shown required field needs an answer (or a `defaultValue`); an `optional` field may be absent or blank.
 * Hidden fields are not judged; {@link compactQuoteFieldAnswers} drops their answers.
 * Keys that are not fields of the form are rejected.
 */
export function validateQuoteFieldAnswers(
  fields: readonly QuoteFieldLike[],
  inputs: Record<string, string>,
): boolean {
  const keys = new Set(fields.map(f => f.key))
  if (Object.keys(inputs).some(k => !keys.has(k))) return false
  for (const field of fields) {
    if (!isQuoteFieldVisible(field, fields, inputs)) continue
    if (Object.hasOwn(inputs, field.key) && typeof inputs[field.key] !== 'string') return false
    const raw = effectiveQuoteFieldAnswer(field, inputs)
    if (raw === undefined) {
      if (field.optional === true) continue
      return false
    }
    const validator = defaultQuoteFieldValidatorFactory.get(resolvedQuoteFieldType(field))
    if (!validator.validate(field, raw)) return false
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
