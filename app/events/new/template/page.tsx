"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { AppShell } from "@/components/dashboard/app-shell"
import { newEventSteps } from "@/components/dashboard/stepper"
import { WorkspaceHeading } from "@/components/dashboard/workspace-heading"
import { TemplateUploadStep } from "@/components/template/template-upload-step"
import { loadDraft, type EventDraft } from "@/lib/event-draft"

export default function NewEventTemplatePage() {
  const router = useRouter()
  const [draft, setDraft] = useState<EventDraft | null>(null)
  useEffect(() => {
    const current = loadDraft()
    if (current) setDraft(current)
    else router.replace("/events/new")
  }, [router])

  return <AppShell>{draft ? (
    <TemplateUploadStep storageKey={draft.templateKey} title="Upload a certificate template" backHref="/events/new" nextHref="/events/new/preview" steps={newEventSteps} current={2} />
  ) : <WorkspaceHeading title="Upload a certificate template" />}</AppShell>
}
