"use client"

import { useEffect, useRef, useState } from "react"
import { loadPdfJs } from "@/lib/pdfjs-loader"

interface TamperProofCertificateViewerProps {
  pdfUrl: string
  participantName: string
}

export function TamperProofCertificateViewer({ pdfUrl, participantName }: TamperProofCertificateViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [state, setState] = useState<"loading" | "ready" | "unavailable">("loading")

  useEffect(() => {
    let active = true
    let dispose: (() => void) | undefined
    setState("loading")
    loadPdfJs().then(async (pdfjs) => {
      if (!active) return
      const task = pdfjs.getDocument({ url: pdfUrl, enableXfa: false })
      dispose = () => { void task.destroy().catch(() => {}) }
      const pdf = await task.promise
      const page = await pdf.getPage(1)
      const canvas = canvasRef.current
      if (!canvas || !active) return
      const bounds = page.getViewport({ scale: 1 })
      const viewport = page.getViewport({ scale: 1800 / Math.max(bounds.width, bounds.height) })
      canvas.width = Math.ceil(viewport.width)
      canvas.height = Math.ceil(viewport.height)
      await page.render({ canvas, viewport }).promise
      if (active) setState("ready")
    }).catch(() => { if (active) setState("unavailable") })
    return () => { active = false; dispose?.() }
  }, [pdfUrl])

  return (
    <div className="w-full">
      <canvas ref={canvasRef} role="img" aria-label={`Issued certificate for ${participantName}`}
        hidden={state !== "ready"} className="h-auto w-full rounded-xl border border-border" />
      {state === "loading" && <p role="status" className="py-12 text-center text-sm text-muted-foreground">Loading certificate preview…</p>}
      {state === "unavailable" && <p role="status" className="py-8 text-center text-sm text-muted-foreground">Preview unavailable. Use Download certificate to open the PDF.</p>}
    </div>
  )
}
