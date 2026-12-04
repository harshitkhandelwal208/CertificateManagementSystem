"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { ArrowRight, CalendarDays } from "lucide-react"
import { AppShell } from "@/components/dashboard/app-shell"
import { Stepper, newEventSteps } from "@/components/dashboard/stepper"
import { WorkspaceBack, WorkspaceHeading } from "@/components/dashboard/workspace-heading"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { loadDraft, saveDraft } from "@/lib/event-draft"

export default function NewEventPage() {
  const router = useRouter()
  const [name, setName] = useState("")

  useEffect(() => { setName(loadDraft()?.name ?? "") }, [])

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!name.trim()) return
    saveDraft({ name: name.trim(), templateKey: loadDraft()?.templateKey ?? `draft-${crypto.randomUUID()}` })
    router.push("/events/new/template")
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl">
        <WorkspaceHeading title="Create an event" description="Start with a name for the program, cohort, or activity you’re recognizing.">
          <WorkspaceBack href="/events">All events</WorkspaceBack>
          <Stepper steps={newEventSteps} current={1} />
        </WorkspaceHeading>
        <form onSubmit={handleSubmit} className="staff-panel">
          <div className="border-b border-border p-4 sm:px-6 sm:py-5">
            <div className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent text-primary"><CalendarDays className="size-5" aria-hidden="true" /></span>
              <h2 className="text-base font-extrabold">Event details</h2>
            </div>
            <div className="mt-5 max-w-lg">
              <label htmlFor="event-name" className="text-sm font-bold">Event name</label>
              <Input id="event-name" className="mt-2 bg-card" aria-describedby="event-name-hint" placeholder="e.g. Community Health Workshop" value={name}
                onChange={(event) => setName(event.target.value)} maxLength={200} required />
              <p id="event-name-hint" className="mt-2 text-xs leading-relaxed text-muted-foreground">The name appears in your events list and on public verification pages.</p>
            </div>
          </div>
          <div className="flex flex-wrap justify-end gap-2 p-4 sm:px-6">
            <Link className={buttonVariants({ variant: "outline" })} href="/events">Cancel</Link>
            <Button type="submit" disabled={!name.trim()}>Continue <ArrowRight data-icon="inline-end" /></Button>
          </div>
        </form>
      </div>
    </AppShell>
  )
}
