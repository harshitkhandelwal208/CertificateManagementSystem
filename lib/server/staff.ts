import { NextRequest, NextResponse } from 'next/server'
import { SESSION_COOKIE, validSession } from './session'

export function denyCrossOrigin(request: Request): NextResponse | undefined {
  if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return
  const origin = request.headers.get('origin')
  const site = request.headers.get('sec-fetch-site')
  const publicBase = process.env.Platform__PublicBaseUrl || process.env.RENDER_EXTERNAL_URL || request.url
  if (site === 'cross-site' || (origin && origin !== new URL(publicBase).origin)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 })
  }
}

export function withStaff<Context>(
  handler: (request: NextRequest, context: Context) => Promise<Response>,
) {
  return async (request: NextRequest, context: Context): Promise<Response> => {
    const denied = denyCrossOrigin(request)
    if (denied) return denied
    try {
      if (!await validSession(request.cookies.get(SESSION_COOKIE)?.value)) {
        return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })
      }
    } catch {
      return NextResponse.json({ error: 'Sign-in could not be verified. Try again.' }, { status: 503 })
    }
    const response = await handler(request, context)
    response.headers.set('Cache-Control', 'private, no-store')
    return response
  }
}
