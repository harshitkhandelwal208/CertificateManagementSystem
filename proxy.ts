import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { SESSION_COOKIE, validSession } from '@/lib/server/session'

export async function proxy(request: NextRequest) {
  const { pathname, origin } = request.nextUrl
  const publicBase = process.env.Platform__PublicBaseUrl || process.env.RENDER_EXTERNAL_URL || origin
  let authenticated: boolean
  try {
    authenticated = await validSession(request.cookies.get(SESSION_COOKIE)?.value)
  } catch {
    return new NextResponse('Sign-in could not be verified. Try again.', { status: 503 })
  }
  if (!authenticated && pathname !== '/login') return NextResponse.redirect(new URL('/login', publicBase))
  if (authenticated && (pathname === '/' || pathname === '/login')) return NextResponse.redirect(new URL('/events', publicBase))
  return NextResponse.next()
}

export const config = { matcher: ['/', '/login', '/events/:path*', '/certificates/:path*'] }
