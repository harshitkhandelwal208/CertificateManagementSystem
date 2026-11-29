"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowRight, CalendarDays, Plus, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { formatDate } from "@/lib/format"
import { resolveTemplate } from "@/lib/templates"
import type { EventSummary } from "@/lib/types"

export function EventList({ events }: { events: EventSummary[] | null }) {
  const [search, setSearch] = useState("")
  const query = search.trim().toLowerCase()
  const filtered = events?.filter((event) => event.eventName.toLowerCase().includes(query))

  return (
    <section aria-labelledby="events-title" className="staff-panel min-w-0 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
        <h2 id="events-title" className="text-lg font-extrabold tracking-tight">Events</h2>
        {!!events?.length && (
          <div className="relative w-full sm:w-52">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input type="search" aria-label="Search events" placeholder="Search events" value={search} onChange={(event) => setSearch(event.target.value)} className="pl-8" />
          </div>
        )}
      </div>
      {filtered?.length ? (
        <ul className="divide-y divide-border">
          {filtered.map((event) => {
            const complete = event.totalCount > 0 && event.issuedCount === event.totalCount
            const status = event.totalCount === 0 ? "Ready to issue" : complete ? "Complete" : "In progress"
            return (
              <li key={event.eventId}>
                <Link href={`/events/${encodeURIComponent(event.eventId)}`} className="group flex min-w-0 items-center gap-2 px-3 py-3.5 min-[360px]:px-4 transition-colors hover:bg-accent/50 focus-visible:bg-accent/50 sm:gap-3.5 sm:px-5">
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground"><CalendarDays className="size-4" aria-hidden="true" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-sm font-semibold group-hover:text-primary">{event.eventName}</span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                      {event.templateId.toLowerCase().startsWith("custom-") ? "Custom PDF" : resolveTemplate(event.templateId).name}
                      {event.earliestCreatedAt && ` · ${formatDate(event.earliestCreatedAt)}`}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className={`block text-xs font-semibold ${complete ? "text-success" : "text-muted-foreground"}`}>{status}</span>
                    <span className="mt-0.5 block text-xs text-muted-foreground tabular-nums">{event.issuedCount} / {event.totalCount} issued</span>
                  </span>
                  <ArrowRight className="hidden size-4 shrink-0 text-muted-foreground sm:block" aria-hidden="true" />
                </Link>
              </li>
            )
          })}
        </ul>
      ) : (
        <div className="flex min-h-57 flex-col items-center justify-center px-5 py-8 text-center">
          <span className="mb-3 grid size-11 place-items-center rounded-xl bg-accent text-accent-foreground">
            {query ? <Search className="size-5" aria-hidden="true" /> : <CalendarDays className="size-5" aria-hidden="true" />}
          </span>
          <h3 className="text-sm font-bold">{!events ? "Events unavailable" : query ? "No matching events" : "No events yet"}</h3>
          <p className="mt-1 max-w-xs text-sm leading-relaxed text-muted-foreground">
            {!events ? "The events could not be loaded. Try refreshing the page." : query ? "Try a different event name." : "Create an event to choose a template and add your recipients."}
          </p>
          {events && !query && <Button variant="outline" size="sm" render={<Link href="/events/new" />} className="mt-4"><Plus data-icon="inline-start" /> Create an event</Button>}
        </div>
      )}
    </section>
  )
}
