import { NextResponse } from 'next/server'
import { createSession, matchesCredential, SESSION_COOKIE, SESSION_LIFETIME, throttleLogin, loginSourceBlocked, LOGIN_WINDOW_SECONDS } from '@/lib/server/session'
import { apiError, readJsonObject } from '@/lib/server/http'
import { denyCrossOrigin } from '@/lib/server/staff'

export const dynamic = 'force-dynamic'

const AUTOMATED_USER_AGENT = /\b(?:bot|crawler|spider|scraper|headlesschrome|headless|phantomjs|selenium|playwright|puppeteer|curl|wget|python|requests|httpx|axios|node|go-http-client|java|okhttp|scrapy|postman|insomnia|libwww|httpclient)\b/i

function isAutomatedClient(request: Request): boolean {
  const userAgent = request.headers.get('user-agent')?.trim()
  return !userAgent || AUTOMATED_USER_AGENT.test(userAgent)
}

function throttledResponse() {
  return NextResponse.json(
    { error: 'Too many sign-in attempts. Try again later.' },
    { status: 429, headers: { 'Retry-After': String(LOGIN_WINDOW_SECONDS), 'Cache-Control': 'private, no-store' } },
  )
}

export async function POST(request: Request) {
  const denied = denyCrossOrigin(request)
  if (denied) return denied
  try {
    const ip = request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim().slice(0, 64) || 'unknown'
    if (await loginSourceBlocked(`ip:${ip}`)) return throttledResponse()
    if (isAutomatedClient(request)) {
      const allowed = await throttleLogin(`ip:${ip}`)
      return allowed
        ? NextResponse.json({ error: 'Automated sign-in requests are not allowed.' }, { status: 403, headers: { 'Cache-Control': 'private, no-store' } })
        : throttledResponse()
    }
    const { email, password } = await readJsonObject(request, 8192)
    if (typeof email !== 'string' || email.length > 254 || typeof password !== 'string' || password.length > 1024) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 })
    }
    const configuredEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase()
    const configuredPassword = process.env.ADMIN_PASSWORD
    if (!configuredEmail || !configuredPassword || configuredPassword.length < 12 || (process.env.SESSION_SECRET?.length ?? 0) < 32) {
      return NextResponse.json({ error: 'Administrator login is unavailable.' }, { status: 503 })
    }
    const accountMatches = matchesCredential(email.trim().toLowerCase(), configuredEmail)
    const passwordMatches = matchesCredential(password, configuredPassword)
    // Account-wide failures must not lock out valid credentials from other sources.
    // Retain both source and account budgets for invalid credentials.
    if (!accountMatches || !passwordMatches) {
      const sourceAllowed = await throttleLogin(`ip:${ip}`)
      const accountAllowed = accountMatches ? await throttleLogin(`account:${configuredEmail}`) : true
      if (!sourceAllowed || !accountAllowed) return throttledResponse()
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 })
    }
    const response = NextResponse.json(
      { accessToken: '', refreshToken: '', user: { id: 1, name: 'Administrator', email: configuredEmail, role: 'admin' } },
      { headers: { 'Cache-Control': 'private, no-store' } },
    )
    response.cookies.set(SESSION_COOKIE, await createSession(), {
      path: '/', maxAge: SESSION_LIFETIME, httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax',
    })
    return response
  } catch (error) {
    return apiError(error)
  }
}
