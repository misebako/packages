/** Short, human-friendly form of a UUID: the first eight characters, upper-cased. Used as order and payment numbers. */
export function shortRef(id: string): string {
  return id.replace(/-/g, '').slice(0, 8).toUpperCase()
}

/** Reduces "#3F9A1C2B", "P-3f9a1c2b" or a full UUID to a lower-case id prefix; null when it cannot be one. */
export function idPrefix(raw: string): string | null {
  const value = raw.trim().replace(/^#/, '').replace(/^[op]-/i, '').toLowerCase()
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value)) return value
  if (/^[0-9a-f]{6,8}$/.test(value)) return value
  return null
}

/** True when a checkout record or pending checkout is still open / waiting for buyer payment. */
export function isCheckoutAwaitingPayment(checkout: { state: string }): boolean {
  return checkout.state === 'OPEN' || checkout.state === 'AWAITING_PAYMENT'
}
