import { readFile } from "node:fs/promises"
import path from "node:path"
import { NextResponse } from "next/server"
import { replaceTemplateFiles } from "@/lib/server/files"
import { apiError, stringField } from "@/lib/server/http"
import { normalizeTemplateId } from "@/lib/template-layout"

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const templateId = normalizeTemplateId(stringField(body.templateKey, "template key", 180))
    const pdf = await readFile(path.join(process.cwd(), "lib/server/assets/coastal-care-5.pdf"))
    await replaceTemplateFiles(templateId, pdf, JSON.stringify({
      xPercent: 32.3,
      yPercent: 46.4,
      fontSize: 30,
      fontFamily: "Noto Sans",
      fontWeight: "bold",
      color: "#1B365D",
      textAlign: "center",
    }))
    return new NextResponse(new Uint8Array(pdf), {
      headers: { "Content-Type": "application/pdf", "Cache-Control": "private, no-store" },
    })
  } catch (error) {
    return apiError(error)
  }
}
