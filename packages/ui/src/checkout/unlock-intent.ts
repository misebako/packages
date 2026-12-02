/**
 * Remembers which locked payment method a buyer chose before they left the page to
 * sign in, so checkout can select it again when they come back.
 *
 * Kept in sessionStorage: it stays with the tab, survives the round trip through the
 * sign-in page, and never outlives the browsing session.
 */

const prefix = 'misebako.unlock-method.'
const defaultMaxAgeMs = 30 * 60_000
const methodIdPattern = /^[A-Za-z0-9:._-]{1,64}$/

interface StoredUnlock {
  id: string
  at: number
}

function storage(): Storage | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage
  } catch {
    return null
  }
}

/** Saves the method the buyer wants to unlock for this checkout (`scope`, e.g. "cart" or a checkout token). */
export function rememberUnlockMethod(scope: string, methodId: string, now = Date.now()): void {
  if (!methodIdPattern.test(methodId)) return
  try {
    storage()?.setItem(prefix + scope, JSON.stringify({ id: methodId, at: now } satisfies StoredUnlock))
  } catch {
    // Private mode or a full quota only loses the convenience of reselecting the method.
  }
}

/** Returns the saved method for this checkout without removing it, or null when none is saved or it is stale. */
export function readUnlockMethod(scope: string, maxAgeMs = defaultMaxAgeMs, now = Date.now()): string | null {
  const store = storage()
  if (!store) return null
  try {
    const raw = store.getItem(prefix + scope)
    if (!raw) return null
    const value: unknown = JSON.parse(raw)
    if (
      value && typeof value === 'object' &&
      typeof (value as StoredUnlock).id === 'string' && methodIdPattern.test((value as StoredUnlock).id) &&
      typeof (value as StoredUnlock).at === 'number' &&
      now - (value as StoredUnlock).at >= 0 && now - (value as StoredUnlock).at <= maxAgeMs
    ) {
      return (value as StoredUnlock).id
    }
    store.removeItem(prefix + scope)
  } catch {
    return null
  }
  return null
}

/** Forgets the saved method for this checkout. */
export function clearUnlockMethod(scope: string): void {
  try {
    storage()?.removeItem(prefix + scope)
  } catch {
    // Nothing to clean up when storage is unavailable.
  }
}

/** Returns the saved method for this checkout and forgets it, so it is restored only once. */
export function consumeUnlockMethod(scope: string, maxAgeMs = defaultMaxAgeMs, now = Date.now()): string | null {
  const id = readUnlockMethod(scope, maxAgeMs, now)
  clearUnlockMethod(scope)
  return id
}
