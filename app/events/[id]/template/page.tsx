"use client"

import { useParams } from "next/navigation"
import { AppShell } from "@/components/dashboard/app-shell"
import { replaceTemplateSteps } from "@/components/dashboard/stepper"
import { TemplateUploadStep } from "@/components/template/template-upload-step"

export default function ReplaceTemplatePage() {
  const { id } = useParams<{ id: string }>()
  const base = `/events/${encodeURIComponent(id)}`
  return <AppShell>
    <TemplateUploadStep storageKey={`event:${id}`} title="Replace the certificate template" backHref={base} nextHref={`${base}/preview`} steps={replaceTemplateSteps} current={1} />
  </AppShell>
}
