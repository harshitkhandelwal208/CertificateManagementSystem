import { NextResponse } from 'next/server'
export class ApiError extends Error {
  constructor(message: string, public status = 400) { super(message) }
}
export function apiError(error: unknown) {
  if (error instanceof ApiError) return NextResponse.json({ error: error.message }, { status: error.status })
  if (error instanceof SyntaxError) return NextResponse.json({ error: 'Invalid JSON request.' }, { status: 400 })
  if (typeof error === 'object' && error && 'code' in error && error.code === '23505') return NextResponse.json({ error: 'This record already exists.' }, { status: 409 })
  console.error('API request failed', error instanceof Error ? error.name : 'unknown')
  return NextResponse.json({ error: 'The request could not be completed. Please try again.' }, { status: 500 })
}
export function stringField(value: unknown, name: string, max = 200, required = true): string {
  if ((value === undefined || value === null || value === '') && !required) return ''
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new ApiError(`A valid ${name} is required (maximum ${max} characters).`)
  return value.trim()
}
export function emailField(value: unknown): string {
  const email = stringField(value, 'email', 254)
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ApiError('A valid recipient email is required.')
  return email
}
export function pageNumber(value: string | null, fallback: number, max = 1000000) {
  if (value === null) return fallback
  if (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > max) throw new ApiError('Invalid pagination parameters.')
  return Number(value)
}

export async function readRequestBytes(request: Request, maxBytes: number): Promise<Uint8Array<ArrayBuffer>> {
  const declaredLength = request.headers.get('content-length')
  if (declaredLength !== null && Number(declaredLength) > maxBytes) throw new ApiError('Request is too large.', 413)
  const reader = request.body?.getReader()
  if (!reader) return new Uint8Array()
  const chunks: Uint8Array[] = []
  let length = 0
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      length += value.byteLength
      if (length > maxBytes) {
        void reader.cancel().catch(() => {})
        throw new ApiError('Request is too large.', 413)
      }
      chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }
  const bytes = new Uint8Array(length)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return bytes
}

export async function readJsonObject(request: Request, maxBytes = 16384, allowEmpty = false): Promise<Record<string, unknown>> {
  const bytes = await readRequestBytes(request, maxBytes)
  if (allowEmpty && bytes.length === 0) return {}
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new ApiError('Expected a JSON request.', 415)
  }
  const value: unknown = JSON.parse(new TextDecoder().decode(bytes))
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new ApiError('Expected a JSON object.')
  return value as Record<string, unknown>
}
