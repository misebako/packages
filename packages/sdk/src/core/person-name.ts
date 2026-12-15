import { z } from 'zod'

/**
 * How a person's name is shown, everywhere Misebako and Noren show one.
 *
 * A display name is unverified text the person typed; the email is the
 * verified identity. Where the difference matters, such as in admin and
 * support views, the two appear together and the email leads.
 *
 * - `self`: the person looking at their own account. Display name, else the
 *   email's local part; the email under it.
 * - `peer`: someone else in the same team or store. Display name with the full
 *   email under it, else the full email alone.
 * - `operator`: staff in the admin console, support and audit views. The email
 *   first, because it is what support searches by and cannot be spoofed, with
 *   the display name dimmed under it.
 *
 * Outbound mail uses {@link customDisplayName} directly: the display name, or
 * no name at all, never the email's local part.
 */
export type PersonNameContext = 'self' | 'peer' | 'operator'

export interface PersonNameSource {
  /** The stored name. It may be raw: unset names default to the email and are ignored. */
  name?: string | null
  email?: string | null
}

export interface PersonNameLines {
  primary: string
  secondary: string | null
}

export const displayNameMaxLength = 80

/** C0/C1 controls (U+0000–U+001F, U+007F–U+009F). */
const controlPattern = /\p{Cc}/u
/**
 * Characters that are invisible or reorder text: soft hyphen, Arabic letter
 * mark, Mongolian vowel separator, zero-width space, LRM/RLM, bidi embeddings
 * and overrides, word joiner and invisible operators, bidi isolates, BOM,
 * interlinear annotations, and Hangul fillers that render as blank. ZWJ and
 * ZWNJ stay allowed: emoji sequences and several scripts need them.
 */
const hiddenPattern = /[\u00AD\u061C\u115F\u1160\u180E\u200B\u200E\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\u3164\uFEFF\uFFA0\uFFF9-\uFFFB]/u
const visiblePattern = /[\p{L}\p{N}\p{S}\p{P}]/u
export type DisplayNameProblem = 'too_long' | 'hidden_characters'

/**
 * Applies NFC, collapses runs of spaces (including wide and no-break spaces)
 * to one ASCII space, and trims. Line breaks and tabs inside the name are
 * kept so that validation rejects them.
 */
export function normalizeDisplayName(value: string): string {
  return value.normalize('NFC').replace(/\p{Zs}+/gu, ' ').trim()
}

/**
 * Why a normalized display name cannot be saved, or null when it can. An empty
 * string is allowed: it clears the name.
 */
export function displayNameProblem(value: string): DisplayNameProblem | null {
  if (value.length === 0) return null
  if (value.length > displayNameMaxLength) return 'too_long'
  if (controlPattern.test(value) || hiddenPattern.test(value) || !visiblePattern.test(value)) return 'hidden_characters'
  return null
}

/** A display name as typed: normalized, and refined with the `invalid_name` message. */
export const displayNameSchema = z.string()
  .overwrite(normalizeDisplayName)
  .max(displayNameMaxLength, { message: 'invalid_name' })
  .refine(value => displayNameProblem(value) === null, { message: 'invalid_name' })

/**
 * The name the person chose, or null when they have not chosen one. New
 * accounts store their own email as the name, so a name equal to the email
 * means none was chosen. Any other name, including another email address, is
 * the person's choice.
 */
export function customDisplayName(email: string | null | undefined, name: string | null | undefined): string | null {
  const trimmed = name?.trim() ?? ''
  if (!trimmed) return null
  const normalizedEmail = email?.trim().toLowerCase()
  if (normalizedEmail && trimmed.toLowerCase() === normalizedEmail) return null
  return trimmed
}

/** The part of an email before the @. */
export function emailLocalPart(email: string): string {
  const at = email.lastIndexOf('@')
  return at > 0 ? email.slice(0, at) : email
}

/**
 * The two lines that name a person in a given context. `fallback` is used
 * when there is neither a display name nor an email, such as a guest whose
 * contact is sealed.
 */
export function personName(person: PersonNameSource, context: PersonNameContext, fallback = ''): PersonNameLines {
  const email = person.email?.trim() || null
  const displayName = customDisplayName(email, person.name)
  switch (context) {
    case 'self': {
      const primary = displayName ?? (email ? emailLocalPart(email) : fallback)
      return { primary, secondary: email && email !== primary ? email : null }
    }
    case 'peer':
      return displayName
        ? { primary: displayName, secondary: email }
        : { primary: email ?? fallback, secondary: null }
    case 'operator':
      return email
        ? { primary: email, secondary: displayName }
        : { primary: displayName ?? fallback, secondary: null }
  }
}

/**
 * The lines as one string, for places that only take text such as select
 * options. Each part is wrapped in bidi isolates so a right-to-left name
 * cannot reorder the other part.
 */
export function personNameText(lines: PersonNameLines): string {
  if (!lines.secondary) return lines.primary
  return `\u2068${lines.primary}\u2069 (\u2068${lines.secondary}\u2069)`
}
