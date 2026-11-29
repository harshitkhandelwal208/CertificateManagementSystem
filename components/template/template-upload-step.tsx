"use client"

import Link from "next/link"
import { useState } from "react"
import { ArrowRight, FileCheck2, LoaderCircle } from "lucide-react"
import { WorkspaceBack, WorkspaceHeading } from "@/components/dashboard/workspace-heading"
import { Stepper } from "@/components/dashboard/stepper"
import { Button, buttonVariants } from "@/components/ui/button"
import { PdfUploadZone } from "@/components/template/pdf-upload-zone"
import { useCustomPdfTemplate } from "@/components/template/custom-pdf-preview"

export function TemplateUploadStep({ storageKey, title, backHref, nextHref, steps, current }: {
  storageKey: string
  title: string
  backHref: string
  nextHref: string
  steps: string[]
  current: number
}) {
  const template = useCustomPdfTemplate(storageKey)
  const [uploading, setUploading] = useState(false)

  async function upload(file: File) {
    setUploading(true)
    try {
      await template.saveFile(file)
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <WorkspaceHeading title={title} description="Choose a certificate background. You’ll position the recipient’s name in the next step.">
        <WorkspaceBack href={backHref}>{current === 1 ? "Back to event" : "Back to event details"}</WorkspaceBack>
        <Stepper steps={steps} current={current} />
      </WorkspaceHeading>
      <section aria-label="Certificate background" className="staff-panel">
        <div className="p-4 sm:p-6">
          <PdfUploadZone onFileAccepted={upload} disabled={uploading} />
          {template.pdfUrl && !uploading && <p role="status" className="mt-3 flex items-start gap-2 rounded-lg bg-success/8 px-3 py-2 text-xs font-semibold text-success">
            <FileCheck2 className="size-4 shrink-0" aria-hidden="true" /><span className="break-all">{template.fileName} is ready to review.</span>
          </p>}
          {(uploading || template.loading) && <p role="status" className="mt-3 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
            <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />{uploading ? "Uploading template…" : "Checking for an uploaded template…"}
          </p>}
        </div>
        <div className="flex flex-wrap justify-end gap-2 border-t border-border p-4 sm:px-6">
          <Link href={backHref} className={buttonVariants({ variant: "outline" })}>Back</Link>
          {template.pdfUrl && !uploading ? (
            <Link href={nextHref} className={buttonVariants()}>Review design <ArrowRight data-icon="inline-end" /></Link>
          ) : (
            <Button disabled>Review design <ArrowRight data-icon="inline-end" /></Button>
          )}
        </div>
      </section>
    </div>
  )
}
