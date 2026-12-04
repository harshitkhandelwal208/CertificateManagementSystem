import { withStaff } from '@/lib/server/staff'
import { NextResponse } from 'next/server'
import { normalizeTemplateId } from '@/lib/template-layout'
import { readRuntimeFile } from '@/lib/server/files'
import { apiError, stringField } from '@/lib/server/http'
export const GET = withStaff(async (request: Request) => {
  try {
    const id = normalizeTemplateId(stringField(new URL(request.url).searchParams.get('templateKey'), 'template key', 180))
    const bytes = await readRuntimeFile(`templates/${id}.pdf`)
    if (!bytes) return NextResponse.json({ error: 'Template not found.' }, { status: 404 })
    return new NextResponse(new Uint8Array(bytes), { headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'attachment; filename="certificate-template.pdf"',
      'Cache-Control': 'private, no-store',
    } })
  } catch (error) { return apiError(error) }
})
