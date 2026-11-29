"use client"

import { useParams, useRouter } from "next/navigation"
import { AppShell } from "@/components/dashboard/app-shell"
import { replaceTemplateSteps } from "@/components/dashboard/stepper"
import { TemplateReviewStep } from "@/components/template/template-review-step"
import { normalizeTemplateId } from "@/lib/template-layout"

export default function ReplacementPreviewPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const base = `/events/${encodeURIComponent(id)}`
  const storageKey = `event:${id}`

  async function continueToIssue() {
    const params = new URLSearchParams({ template: normalizeTemplateId(storageKey), custom: "1", customKey: storageKey })
    router.push(`${base}/issue?${params}`)
  }

  return <AppShell><TemplateReviewStep storageKey={storageKey} backHref={`${base}/template`} steps={replaceTemplateSteps} current={2}
    submitLabel="Save and continue" onContinue={continueToIssue} /></AppShell>
}
