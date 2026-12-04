import { withStaff } from '@/lib/server/staff'
import { NextResponse } from 'next/server'
export const POST = withStaff(async () => {
  return NextResponse.json({ error: 'Event polling is not configured for this event.' }, { status: 501 })
})
