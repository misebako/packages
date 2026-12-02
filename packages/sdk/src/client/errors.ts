function isJsonRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Error returned by Misebako reseller edge endpoints (`/api/v1/reseller-edge/*`). */
export class ResellerClientError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message?: string) {
    super(message ?? `${code} (${status})`)
    this.name = 'ResellerClientError'
    this.status = status
    this.code = code
  }

  /** Narrow an unknown error to `ResellerClientError`, optionally matching a specific error `code`. */
  static is(err: unknown, code?: string): err is ResellerClientError {
    if (!(err instanceof ResellerClientError)) return false
    return code === undefined || err.code === code
  }
}

/** 401/403 authentication or authorization failure from the reseller edge API. */
export class ResellerAuthError extends ResellerClientError {
  constructor(
    status: 401 | 403 = 401,
    code = status === 403 ? 'forbidden' : 'unauthorized',
    message?: string,
  ) {
    super(status, code, message)
  }
}

/** 503 service unavailable error from the reseller edge API. */
export class ResellerUnavailableError extends ResellerClientError {
  constructor(code?: string, message?: string)
  constructor(status: number, code: string, message?: string)
  constructor(statusOrCode?: number | string, codeOrMessage?: string, message?: string) {
    if (typeof statusOrCode === 'number') {
      super(statusOrCode, codeOrMessage ?? 'service_unavailable', message)
    } else {
      super(503, statusOrCode ?? 'service_unavailable', codeOrMessage)
    }
  }
}

/** 400/422 request validation or domain-rule failure from the reseller edge API. */
export class ResellerValidationError extends ResellerClientError {
  constructor(
    status: 400 | 422 = 400,
    code = status === 422 ? 'unprocessable_entity' : 'invalid_request',
    message?: string,
  ) {
    super(status, code, message)
  }
}

/** Parse a non-OK `Response` into the matching `ResellerClientError` semantic subclass. */
export async function parseResellerError(res: Response): Promise<ResellerClientError> {
  let code = `http_${res.status}`
  let msg: string | undefined
  try {
    const raw: unknown = await res.json()
    if (isJsonRecord(raw)) {
      if (typeof raw.code === 'string' && raw.code) code = raw.code
      else if (typeof raw.error === 'string' && raw.error) code = raw.error
      if (typeof raw.detail === 'string') msg = raw.detail
      else if (typeof raw.title === 'string') msg = raw.title
    }
  } catch {
    // Fallback to HTTP status code
  }
  const { status } = res
  if (status === 401 || status === 403) return new ResellerAuthError(status, code, msg)
  if (status === 503) return new ResellerUnavailableError(status, code, msg)
  if (status === 400 || status === 422) return new ResellerValidationError(status, code, msg)
  return new ResellerClientError(status, code, msg)
}
