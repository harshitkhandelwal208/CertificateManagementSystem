"use client"

import Link from "next/link"
import { useState } from "react"
import { ArrowRight, FileText, LoaderCircle } from "lucide-react"
import { Stepper } from "@/components/dashboard/stepper"
import { WorkspaceBack, WorkspaceHeading, WorkspaceState } from "@/components/dashboard/workspace-heading"
import { Button, buttonVariants } from "@/components/ui/button"
import { CustomPdfPreview, useCustomPdfTemplate } from "@/components/template/custom-pdf-preview"
import type { TemplateLayoutConfig } from "@/lib/template-layout"

export function TemplateReviewStep({ storageKey, backHref, steps, current, submitLabel, onContinue }: {
  storageKey: string
  backHref: string
  steps: string[]
  current: number
  submitLabel: string
  onContinue: () => Promise<void>
}) {
  const template = useCustomPdfTemplate(storageKey)
  const [layout, setLayout] = useState<TemplateLayoutConfig | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  async function save() {
    if (!layout || busy) return
    setBusy(true)
    setError("")
    try {
      const response = await fetch("/api/templates/layout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ templateKey: storageKey, layout }),
      })
      if (!response.ok) throw new Error("Could not save the template layout. Try again.")
      await onContinue()
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not save the design.")
      setBusy(false)
    }
  }

  return <>
    <WorkspaceHeading title="Review the certificate design" description="Position the sample name and check that it leaves room for the verification QR code.">
      <WorkspaceBack href={backHref}>Back to upload</WorkspaceBack>
      <Stepper steps={steps} current={current} />
    </WorkspaceHeading>
    {template.pdfUrl ? (
      <CustomPdfPreview storageKey={storageKey} pdfUrl={template.pdfUrl} fileName={template.fileName} onLayoutChange={setLayout} />
    ) : (
      <div className="staff-panel" aria-busy={template.loading}>
        {template.loading ? <p role="status" className="px-4 py-8 text-center text-sm text-muted-foreground">Loading template…</p> :
          <WorkspaceState icon={<FileText />} title="No template uploaded" description="Choose a PDF or image to continue."><Link href={backHref} className={buttonVariants()}>Upload a template</Link></WorkspaceState>}
      </div>
    )}
    {error && <p role="alert" className="mt-4 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
    <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-border pt-4">
      <Link href={backHref} className={buttonVariants({ variant: "outline" })}>Back</Link>
      <Button type="button" disabled={!template.pdfUrl || !layout || busy} onClick={save}>
        {busy ? <><LoaderCircle className="animate-spin motion-reduce:animate-none" data-icon="inline-start" /> Saving…</> : <>{submitLabel} <ArrowRight data-icon="inline-end" /></>}
      </Button>
    </div>
  </>
}
