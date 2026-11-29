"use client"

import { Suspense, useEffect, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { Award, CalendarDays, LoaderCircle, RefreshCw, Search } from "lucide-react"
import { AppShell } from "@/components/dashboard/app-shell"
import { CertificateList, CertificatePagination } from "@/components/dashboard/certificate-list"
import { WorkspaceHeading, WorkspaceState } from "@/components/dashboard/workspace-heading"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { CertificateSummary, PaginatedResult } from "@/lib/types"

const pageSize = 25
const statuses = ["All", "Issued", "Pending", "Revoked", "Failed"]

export default function CertificatesRegistryPage() {
  return <AppShell><Suspense fallback={<WorkspaceHeading title="Certificate registry" description="Loading certificates…" />}><RegistryFilter /></Suspense></AppShell>
}

function RegistryFilter() {
  const eventId = useSearchParams().get("eventId")
  return <RegistryResults key={eventId ?? ""} eventId={eventId} />
}

function RegistryResults({ eventId }: { eventId: string | null }) {
  const [result, setResult] = useState<PaginatedResult<CertificateSummary> | null>(null)
  const [search, setSearch] = useState("")
  const [status, setStatus] = useState("All")
  const [page, setPage] = useState(1)
  const [refresh, setRefresh] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)

  function reload() { setRefresh((previous) => previous + 1) }

  useEffect(() => {
    const controller = new AbortController()
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) })
    if (eventId) params.set("eventId", eventId)
    if (search.trim()) params.set("search", search.trim())
    if (status !== "All") params.set("status", status)

    setLoading(true)
    setLoadError(false)
    const timeout = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/certificates?${params}`, { signal: controller.signal })
        if (!response.ok) throw new Error("Failed to load certificates")
        const data: PaginatedResult<CertificateSummary> = await response.json()
        if (controller.signal.aborted) return
        const lastPage = Math.max(1, Math.ceil(data.totalCount / pageSize))
        if (page > lastPage) { setPage(lastPage); return }
        setResult(data)
        setLoading(false)
      } catch {
        if (!controller.signal.aborted) {
          setLoadError(true)
          setLoading(false)
        }
      }
    }, search ? 200 : 0)
    return () => { window.clearTimeout(timeout); controller.abort() }
  }, [eventId, page, refresh, search, status])

  return (
    <>
      <WorkspaceHeading title="Certificate registry" description="Find issued credentials, download signed PDFs, and manage revocations."
        action={<Button variant="outline" onClick={reload} disabled={loading}><RefreshCw data-icon="inline-start" aria-hidden="true" /> Refresh</Button>} />

      <section aria-label="Certificate records" className="staff-panel">
        <div className="flex flex-wrap items-center gap-3 p-3 sm:p-5">
          <div className="relative min-w-0 flex-[1_1_17rem] sm:max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input type="search" aria-label="Search certificates" placeholder="Name, certificate ID, or event" value={search}
              onChange={(event) => { setSearch(event.target.value); setPage(1) }} className="bg-card pl-9" />
          </div>
          <label className="flex min-w-0 items-center gap-2 text-xs font-bold text-muted-foreground">
            Status
            <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1) }}
              className="min-h-11 rounded-lg border border-input bg-card px-2 text-base text-foreground sm:text-sm">
              {statuses.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          {eventId && <div className="flex flex-wrap items-center gap-2">
            <Link href={`/events/${encodeURIComponent(eventId)}`} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-accent px-2 text-xs font-bold text-primary"><CalendarDays className="size-4" aria-hidden="true" /> Event filter</Link>
            <Link className="inline-flex min-h-10 items-center rounded-md px-1 text-xs font-bold text-primary hover:underline" href="/certificates">Clear</Link>
          </div>}
          {!loading && !loadError && result && <span className="ml-auto text-xs font-semibold text-muted-foreground">{result.totalCount.toLocaleString("en-US")} {result.totalCount === 1 ? "result" : "results"}</span>}
        </div>

        <div aria-busy={loading} className="min-h-44 border-t border-border xl:border-t-0">
          {loading ? (
            <div role="status" className="flex min-h-44 items-center justify-center gap-2 text-sm font-semibold text-muted-foreground"><LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> Loading certificates…</div>
          ) : loadError ? (
            <div role="alert"><WorkspaceState icon={<RefreshCw />} title="Couldn't load certificates" description="Try refreshing the registry."><Button variant="outline" onClick={reload}>Try again</Button></WorkspaceState></div>
          ) : result?.items.length ? (
            <>
              <CertificateList items={result.items} showEvent onRevoke={reload} />
              <CertificatePagination page={page} size={pageSize} count={result.totalCount} visible={result.items.length} onPage={setPage} />
            </>
          ) : (
            <WorkspaceState icon={search.trim() ? <Search /> : <Award />} title={search || eventId || status !== "All" ? "No matching certificates" : "No certificates yet"} description={search || eventId || status !== "All" ? "Try a different search or status." : "Certificates will appear here after you issue them from an event."}>
              {!search && !eventId && status === "All" && <Link className={buttonVariants({ variant: "outline" })} href="/events">Go to events</Link>}
            </WorkspaceState>
          )}
        </div>
      </section>
    </>
  )
}
