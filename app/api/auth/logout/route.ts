import { NextRequest, NextResponse } from 'next/server'
import { apiError } from '@/lib/server/http'
import { deleteSession, SESSION_COOKIE } from '@/lib/server/session'
import { denyCrossOrigin } from '@/lib/server/staff'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  const denied = denyCrossOrigin(request)
  if (denied) return denied
  try {
    await deleteSession(request.cookies.get(SESSION_COOKIE)?.value)
    const response = new NextResponse(null, { status: 204, headers: { 'Cache-Control': 'private, no-store' } })
    response.cookies.set(SESSION_COOKIE, '', {
      path: '/', maxAge: 0, httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax',
    })
    return response
  } catch (error) {
    return apiError(error)
  }
}
