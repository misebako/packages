const encoder = new TextEncoder()

function decodeKeyBytes(secret: string): Uint8Array<ArrayBuffer> {
  const trimmed = secret.trim()
  if (/^[0-9a-fA-F]{64,}$/.test(trimmed) && trimmed.length % 2 === 0) {
    const out = new Uint8Array(new ArrayBuffer(trimmed.length / 2))
    for (let i = 0; i < out.length; i++) {
      out[i] = Number.parseInt(trimmed.slice(i * 2, i * 2 + 2), 16)
    }
    return out
  }
  const normalized = trimmed.replace(/-/g, '+').replace(/_/g, '/')
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=')
  const binary = atob(padded)
  const out = new Uint8Array(new ArrayBuffer(binary.length))
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i)
  }
  return out
}

function toHex(bytes: ArrayBuffer | Uint8Array): string {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  return Array.from(view, b => b.toString(16).padStart(2, '0')).join('')
}

function fromHex(hex: string): Uint8Array<ArrayBuffer> | null {
  if (!/^[0-9a-f]{64}$/i.test(hex)) return null
  const out = new Uint8Array(new ArrayBuffer(32))
  for (let i = 0; i < 32; i++) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16)
  }
  return out
}

async function importHmacKey(secret: string, usage: KeyUsage): Promise<CryptoKey> {
  const raw = decodeKeyBytes(secret)
  if (raw.byteLength < 16) throw new RangeError('Webhook secret must be at least 16 bytes')
  return globalThis.crypto.subtle.importKey(
    'raw',
    raw,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    [usage],
  )
}

/** Contract for signing and verifying reseller webhook payloads. */
export interface IWebhookSigner {
  sign(secretHexOrBase64: string, timestamp: number, body: string): Promise<string>
  verify(
    secretHexOrBase64: string,
    timestamp: number,
    body: string,
    signatureHex: string,
    maxSkewMs?: number,
    nowMs?: number,
  ): Promise<boolean>
}

/** Web Crypto HMAC-SHA256 implementation of `IWebhookSigner` with bounded clock-skew enforcement. */
export class HmacSha256WebhookSigner implements IWebhookSigner {
  async sign(secretHexOrBase64: string, timestamp: number, body: string): Promise<string> {
    const key = await importHmacKey(secretHexOrBase64, 'sign')
    const mac = await globalThis.crypto.subtle.sign('HMAC', key, encoder.encode(`${timestamp}.${body}`))
    return toHex(mac)
  }

  async verify(
    secretHexOrBase64: string,
    timestamp: number,
    body: string,
    signatureHex: string,
    maxSkewMs = 5 * 60_000,
    nowMs = Date.now(),
  ): Promise<boolean> {
    if (!Number.isSafeInteger(timestamp) || Math.abs(nowMs - timestamp) > maxSkewMs) return false
    const sigBytes = fromHex(signatureHex)
    if (!sigBytes) return false
    try {
      const key = await importHmacKey(secretHexOrBase64, 'verify')
      return await globalThis.crypto.subtle.verify(
        'HMAC',
        key,
        sigBytes,
        encoder.encode(`${timestamp}.${body}`),
      )
    } catch {
      return false
    }
  }
}

export const defaultWebhookSigner: IWebhookSigner = new HmacSha256WebhookSigner()

/** Sign a reseller revalidate webhook payload using Web Crypto HMAC-SHA256. */
export function signResellerRevalidate(
  secretHexOrBase64: string,
  timestamp: number,
  body: string,
): Promise<string> {
  return defaultWebhookSigner.sign(secretHexOrBase64, timestamp, body)
}

/** Verify a reseller revalidate signature in constant time with bounded clock skew. */
export function verifyResellerRevalidate(
  secretHexOrBase64: string,
  timestamp: number,
  body: string,
  signatureHex: string,
  maxSkewMs = 5 * 60_000,
  nowMs = Date.now(),
): Promise<boolean> {
  return defaultWebhookSigner.verify(secretHexOrBase64, timestamp, body, signatureHex, maxSkewMs, nowMs)
}
