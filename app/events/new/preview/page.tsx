"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { AppShell } from "@/components/dashboard/app-shell"
import { newEventSteps } from "@/components/dashboard/stepper"
import { WorkspaceHeading } from "@/components/dashboard/workspace-heading"
import { TemplateReviewStep } from "@/components/template/template-review-step"
import { normalizeTemplateId } from "@/lib/template-layout"
import { clearDraft, loadDraft, type EventDraft } from "@/lib/event-draft"

export default function NewEventPreviewPage() {
  const router = useRouter()
  const [draft, setDraft] = useState<EventDraft | null>(null)

  useEffect(() => {
    const current = loadDraft()
    if (current) setDraft(current)
    else router.replace("/events/new")
  }, [router])

  async function createEvent() {
    if (!draft) return
    const { name: eventName, templateKey } = draft
    const slug = eventName.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 83).replace(/^-|-$/g, "")
    const eventId = `${slug || "event"}-${templateKey.slice(-12)}`
    const response = await fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventId, eventName, templateId: normalizeTemplateId(templateKey) }),
    })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || "Could not create the event.")
    clearDraft()
    router.push(`/events/${encodeURIComponent(data.eventId)}/issue`)
  }

  return <AppShell>{draft ? <TemplateReviewStep storageKey={draft.templateKey} backHref="/events/new/template" steps={newEventSteps} current={3}
    submitLabel="Create event and continue" onContinue={createEvent} /> : <WorkspaceHeading title="Review the certificate design" />}</AppShell>
}
