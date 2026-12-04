import { withStaff } from '@/lib/server/staff'
import { NextResponse } from "next/server"
import { replaceTemplateFiles } from "@/lib/server/files"
import { ApiError, apiError, readRequestBytes, stringField } from "@/lib/server/http"

import { normalizeTemplateId } from "@/lib/template-layout"
import { MAX_TEMPLATE_BYTES, prepareTemplate } from "@/lib/prepare-template"

export const dynamic = "force-dynamic"

export const POST = withStaff(async (request: Request) => {
  try {
    const contentType = request.headers.get("content-type")
    if (!contentType?.toLowerCase().startsWith("multipart/form-data;")) {
      throw new ApiError("Expected a multipart file upload.", 415)
    }
    const payload = await readRequestBytes(request, MAX_TEMPLATE_BYTES + 65536)
    const formData = await new Response(payload, { headers: { "Content-Type": contentType } }).formData()
      .catch(() => { throw new ApiError("The upload could not be read.") })
    const file = formData.get("file")
    const key = formData.get("templateKey")

    if (!(file instanceof File) || typeof key !== "string") {
      return NextResponse.json({ error: "A PDF, PNG, JPG, or JPEG file and template key are required." }, { status: 400 })
    }
    if (file.size === 0 || file.size > MAX_TEMPLATE_BYTES) {
      return NextResponse.json({ error: "File must be between 1 byte and 10MB." }, { status: 400 })
    }

    let bytes: Uint8Array
    try { bytes = await prepareTemplate(new Uint8Array(await file.arrayBuffer()), file.name) }
    catch { return NextResponse.json({ error: "Upload a valid PDF, PNG, JPG, or JPEG file." }, { status: 400 }) }

    const templateId = normalizeTemplateId(stringField(key, 'template key', 180))
    await replaceTemplateFiles(templateId, bytes)

    return NextResponse.json({ templateId, fileName: file.name })
  } catch (error) {
    return apiError(error)
  }
})
