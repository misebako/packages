/** Short, human-friendly form of a UUID: the first eight characters, upper-cased. Used as order and payment numbers. */
export function shortRef(id: string): string {
  return id.replace(/-/g, '').slice(0, 8).toUpperCase()
}

/** Hex digits of a pasted id: drops "#", "O-"/"P-", braces, "urn:uuid:", hyphens and case; null when it is not hex. */
function idHex(raw: string): string | null {
  const value = raw.trim().toLowerCase()
    .replace(/^urn:uuid:/, '')
    .replace(/^\{(.*)\}$/, '$1')
    .replace(/^#/, '')
    .replace(/^[op]-/, '')
  // Hyphens may be missing or in their UUID places, never leading, trailing or doubled.
  if (!/^[0-9a-f]+(?:-[0-9a-f]+)*$/.test(value)) return null
  const hex = value.replace(/-/g, '')
  return hex.length <= 32 ? hex : null
}

/** Puts back the hyphens a UUID has at 8, 12, 16 and 20 hex digits, for as many digits as there are. */
function hyphenate(hex: string): string {
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].filter(Boolean).join('-')
}

/**
 * The stored form of a pasted UUID: lower-case with hyphens. Accepts it with or without hyphens, in any case,
 * in braces or as "urn:uuid:"; null when it is not a whole UUID.
 */
export function canonicalUuid(raw: string): string | null {
  const hex = idHex(raw)
  return hex?.length === 32 ? hyphenate(hex) : null
}

/**
 * Reduces "#3F9A1C2B", "P-3f9a1c2b", a UUID or the start of one, with or without hyphens, to the lower-case
 * hyphenated prefix the stored id begins with; null when it cannot be one. Needs at least six hex digits.
 */
export function idPrefix(raw: string): string | null {
  const hex = idHex(raw)
  return hex && hex.length >= 6 ? hyphenate(hex) : null
}

/** True when a checkout record or pending checkout is still open / waiting for buyer payment. */
export function isCheckoutAwaitingPayment(checkout: { state: string }): boolean {
  return checkout.state === 'OPEN' || checkout.state === 'AWAITING_PAYMENT'
}
