export class ResellerClientError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message?: string) {
    super(message ?? `${code} (${status})`)
    this.name = 'ResellerClientError'
    this.status = status
    this.code = code
  }
}

export async function parseResellerError(res: Response): Promise<ResellerClientError> {
  let code = `http_${res.status}`
  let msg: string | undefined
  try {
    const body = await res.json() as Record<string, unknown>
    if (typeof body.code === 'string' && body.code) code = body.code
    else if (typeof body.error === 'string' && body.error) code = body.error
    if (typeof body.detail === 'string') msg = body.detail
    else if (typeof body.title === 'string') msg = body.title
  } catch {
    // Fallback to HTTP status code
  }
  return new ResellerClientError(res.status, code, msg)
}
