import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { validSession } from '@/lib/server/session'

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname
  // Render terminates TLS before the standalone server. The configured
  // public origin is authoritative even when Next.js sees a container URL.
  const publicBase = process.env.Platform__PublicBaseUrl || process.env.RENDER_EXTERNAL_URL
  const publicOrigin = publicBase ? new URL(publicBase).origin : request.nextUrl.origin
  const token = request.cookies.get('credentia-session')?.value
  let authenticated = false
  if (token) authenticated = validSession(token)
  const publicApi = pathname === '/api/health' || pathname === '/api/auth/login' || pathname === '/api/auth/logout' || /^\/api\/certificates\/[^/]+\/download$/.test(pathname)
  if (pathname.startsWith('/api/')) {
    if (!publicApi && !authenticated) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
    if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
      const origin = request.headers.get('origin')
      if (origin && origin !== publicOrigin) return NextResponse.json({ error: 'Invalid origin' }, { status: 403 })
    }
    return NextResponse.next()
  }
  if (pathname === '/login') return authenticated ? NextResponse.redirect(new URL('/events', publicOrigin)) : NextResponse.next()
  if ((pathname === '/' || /^\/(events|certificates)(\/|$)/.test(pathname)) && !authenticated) return NextResponse.redirect(new URL('/login', publicOrigin))
  if (pathname === '/') return NextResponse.redirect(new URL('/events', publicOrigin))
  return NextResponse.next()
}

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] }
