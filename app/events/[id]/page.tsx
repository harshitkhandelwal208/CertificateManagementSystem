"use client"

import { use, useEffect, useState } from "react"
import Link from "next/link"
import { ArrowUpRight, Award, CalendarDays, FileText, LoaderCircle, Send, UsersRound } from "lucide-react"
import { AppShell } from "@/components/dashboard/app-shell"
import { CertificateList, CertificatePagination } from "@/components/dashboard/certificate-list"
import { WorkspaceBack, WorkspaceHeading, WorkspaceState } from "@/components/dashboard/workspace-heading"
import { Button, buttonVariants } from "@/components/ui/button"
import { formatDate } from "@/lib/format"
import { resolveTemplate } from "@/lib/templates"
import type { EventDetail } from "@/lib/types"

const pageSize = 25

export default function EventDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const base = `/events/${encodeURIComponent(id)}`
  const [detail, setDetail] = useState<EventDetail | null>(null)
  const [page, setPage] = useState(1)
  const [refresh, setRefresh] = useState(0)
  const [status, setStatus] = useState<"loading" | "ready" | "missing" | "error">("loading")
  function reload() { setRefresh((previous) => previous + 1) }

  useEffect(() => {
    const controller = new AbortController()
    setStatus("loading")
    async function load() {
      try {
        const response = await fetch(`/api/events/${encodeURIComponent(id)}?page=${page}&pageSize=${pageSize}`, { signal: controller.signal })
        if (controller.signal.aborted) return
        if (response.status === 404) { setStatus("missing"); return }
        if (!response.ok) throw new Error("Could not load event")
        const data: EventDetail = await response.json()
        if (controller.signal.aborted) return
        setDetail(data)
        setStatus("ready")
      } catch {
        if (!controller.signal.aborted) setStatus("error")
      }
    }
    void load()
    return () => controller.abort()
  }, [id, page, refresh])

  const loading = status === "loading"
  const issue = <Link className={buttonVariants()} href={`${base}/issue`}><Send data-icon="inline-start" /> Issue certificates</Link>

  return (
    <AppShell>
      <WorkspaceHeading title={detail?.eventName ?? "Event details"} description={detail?.earliestCreatedAt ? `Created ${formatDate(detail.earliestCreatedAt)}` : undefined} action={detail && issue}>
        <WorkspaceBack href="/events">All events</WorkspaceBack>
      </WorkspaceHeading>
      {detail && <dl className="mb-5 grid gap-2 min-[420px]:grid-cols-3 sm:mb-6 sm:gap-4">
        <div className="staff-panel flex items-center gap-3 px-3 py-3 sm:px-4">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-primary"><Award className="size-4" aria-hidden="true" /></span>
          <div><dt className="text-xs font-semibold text-muted-foreground">Active certificates</dt><dd className="text-lg font-extrabold tabular-nums">{detail.issuedCount}</dd></div>
        </div>
        <div className="staff-panel flex items-center gap-3 px-3 py-3 sm:px-4">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-primary"><UsersRound className="size-4" aria-hidden="true" /></span>
          <div><dt className="text-xs font-semibold text-muted-foreground">Recipient records</dt><dd className="text-lg font-extrabold tabular-nums">{detail.totalCount}</dd></div>
        </div>
        <div className="staff-panel flex min-w-0 items-center gap-3 px-3 py-3 sm:px-4">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-primary"><FileText className="size-4" aria-hidden="true" /></span>
          <div className="min-w-0"><dt className="text-xs font-semibold text-muted-foreground">Template</dt><dd className="text-sm font-extrabold">{resolveTemplate(detail.templateId).name}</dd></div>
        </div>
      </dl>}
      <section aria-labelledby="event-certificates" className="staff-panel" aria-busy={loading}>
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-3 sm:px-5 sm:py-4">
          <h2 id="event-certificates" className="text-lg font-extrabold tracking-tight">Certificates</h2>
          {detail && <div className="flex flex-wrap gap-2">
            <Link className={buttonVariants({ variant: "outline" })} href={`${base}/template`}>Replace template</Link>
            <Link className={buttonVariants({ variant: "outline" })} href={`/certificates?eventId=${encodeURIComponent(id)}`}>Open in registry <ArrowUpRight data-icon="inline-end" /></Link>
          </div>}
        </div>
        {loading ? (
          <div role="status" className="flex min-h-44 items-center justify-center gap-2 border-t border-border text-sm font-semibold text-muted-foreground"><LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> Loading event…</div>
        ) : status === "missing" || status === "error" ? (
          <div role="alert" className="border-t border-border"><WorkspaceState icon={<CalendarDays />} title={status === "missing" ? "Event not found" : "Couldn’t load this event"}>
            {status === "error" && <Button variant="outline" onClick={reload}>Try again</Button>}
          </WorkspaceState></div>
        ) : detail?.certificates.length ? (
          <>
            <CertificateList items={detail.certificates} onRevoke={reload} />
            <CertificatePagination page={page} size={pageSize} count={detail.totalCount} visible={detail.certificates.length} onPage={setPage} />
          </>
        ) : (
          <WorkspaceState className="border-t border-border" icon={<Award />} title="No certificates issued" description="Add recipients to this event to create their signed certificates.">{issue}</WorkspaceState>
        )}
      </section>
    </AppShell>
  )
}
