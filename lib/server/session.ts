import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { query } from './db'

export const SESSION_COOKIE = 'credentia-session'
export const SESSION_LIFETIME = 8 * 60 * 60
export const LOGIN_MAX_ATTEMPTS = 5
export const LOGIN_WINDOW_SECONDS = 15 * 60
const LOGIN_WINDOW_MS = LOGIN_WINDOW_SECONDS * 1000

function sessionHash(token: string): string {
  const secret = process.env.SESSION_SECRET
  if (!secret || secret.length < 32) throw new Error('SESSION_SECRET is required')
  return createHmac('sha256', secret).update(token).digest('hex')
}

// Bind sessions to the configured identity and password without storing either.
// Rotating credentials invalidates existing cookies across all updated instances.
function sessionTokenHash(token: string): string {
  return sessionHash(JSON.stringify(['session-v2', token,
    process.env.ADMIN_EMAIL?.trim().toLowerCase(), process.env.ADMIN_PASSWORD,
    process.env.SESSION_VERSION || '1']))
}

function isSessionToken(token?: string): token is string {
  return typeof token === 'string' && /^[a-f0-9]{64}$/.test(token)
}

export async function createSession(): Promise<string> {
  const token = randomBytes(32).toString('hex')
  const now = new Date()
  const expires = new Date(now.getTime() + SESSION_LIFETIME * 1000)
  await query(
    'INSERT INTO auth_sessions(token_hash, expires_at) VALUES ($1, $2)',
    [sessionTokenHash(token), expires.toISOString()],
  )
  await query('DELETE FROM auth_sessions WHERE expires_at <= $1', [now.toISOString()])
  await query('DELETE FROM auth_attempts WHERE window_start <= $1', [new Date(now.getTime() - 86400000).toISOString()])
  return token
}

export async function validSession(token?: string): Promise<boolean> {
  if (!isSessionToken(token)) return false
  const [session] = await query(
    'SELECT 1 FROM auth_sessions WHERE token_hash = $1 AND expires_at > $2',
    [sessionTokenHash(token), new Date().toISOString()],
  )
  return Boolean(session)
}

export async function deleteSession(token?: string): Promise<void> {
  if (isSessionToken(token)) {
    await query('DELETE FROM auth_sessions WHERE token_hash = $1', [sessionTokenHash(token)])
  }
}

export function matchesCredential(input: string, configured: string): boolean {
  return timingSafeEqual(
    Buffer.from(sessionHash(`credential:${input}`), 'hex'),
    Buffer.from(sessionHash(`credential:${configured}`), 'hex'),
  )
}

export async function throttleLogin(clientId: string): Promise<boolean> {
  const keyHash = sessionHash(`login:${clientId}`)
  const now = new Date()
  const windowStart = new Date(now.getTime() - LOGIN_WINDOW_MS).toISOString()
  const [row] = await query<{ attempts: number }>(`INSERT INTO auth_attempts(key_hash, attempts, window_start) VALUES ($1, 1, $2)
    ON CONFLICT(key_hash) DO UPDATE SET attempts = CASE WHEN auth_attempts.window_start < $3 THEN 1 ELSE LEAST(auth_attempts.attempts + 1, $4) END,
    window_start = CASE WHEN auth_attempts.window_start < $3 THEN $2 ELSE auth_attempts.window_start END RETURNING attempts`, [keyHash, now.toISOString(), windowStart, LOGIN_MAX_ATTEMPTS + 1])
  return row.attempts <= LOGIN_MAX_ATTEMPTS
}

export async function loginSourceBlocked(clientId: string): Promise<boolean> {
  const [row] = await query(
    'SELECT 1 FROM auth_attempts WHERE key_hash = $1 AND attempts >= $2 AND window_start > $3',
    [sessionHash(`login:${clientId}`), LOGIN_MAX_ATTEMPTS, new Date(Date.now() - LOGIN_WINDOW_MS).toISOString()],
  )
  return Boolean(row)
}
