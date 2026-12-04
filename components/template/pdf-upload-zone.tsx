"use client"

import { useRef, useState } from "react"
import { FileUp } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export function PdfUploadZone({ onFileAccepted, disabled }: {
  onFileAccepted: (file: File) => Promise<void>
  disabled?: boolean
}) {
  const input = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const unavailable = disabled || busy

  async function upload(file: File) {
    setError("")
    if (!/\.(pdf|png|jpe?g)$/i.test(file.name)) {
      setError("Choose a PDF, PNG, JPG, or JPEG file.")
      return
    }
    if (!file.size || file.size > 10 * 1024 * 1024) {
      setError("Choose a file smaller than 10 MB.")
      return
    }
    try {
      setBusy(true)
      await onFileAccepted(file)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not upload the template.")
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ""
    }
  }

  return <>
    <div className={cn("rounded-xl border border-dashed border-primary/30 bg-accent/35 px-3 py-8 text-center sm:py-12", dragging && "border-primary bg-accent")}
      onDragOver={(event) => { event.preventDefault(); if (!unavailable) setDragging(true) }}
      onDragLeave={() => setDragging(false)} onDrop={(event) => {
        event.preventDefault()
        setDragging(false)
        const file = event.dataTransfer.files[0]
        if (file && !unavailable) void upload(file)
      }}>
      <span className="mx-auto mb-3 grid size-12 place-items-center rounded-xl bg-accent text-primary"><FileUp className="size-5" aria-hidden="true" /></span>
      <p className="text-sm font-extrabold">Upload your certificate background</p>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">Drop a PDF, PNG, or JPG here. Maximum size is 10 MB.</p>
      <Button type="button" variant="outline" className="mt-4 bg-card" onClick={() => input.current?.click()} disabled={unavailable}>Choose a file</Button>
      <input ref={input} type="file" accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg" hidden onChange={(event) => {
        const file = event.target.files?.[0]
        if (file) void upload(file)
      }} />
    </div>
    {error && <p role="alert" className="mt-3 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
  </>
}
