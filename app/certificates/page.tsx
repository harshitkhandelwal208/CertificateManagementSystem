"use client"

import { Suspense, useEffect, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { 
  Award, 
  Search, 
  Download, 
  ExternalLink, 
  ShieldCheck, 
  ShieldX, 
  AlertTriangle, 
  X, 
  Loader2, 
  ChevronLeft,
  ChevronRight,
  RefreshCw
} from "lucide-react"
import { toast } from "sonner"
import { AppShell } from "@/components/dashboard/app-shell"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription } from "@/components/ui/empty"
import { formatDate } from "@/lib/format"
import type { CertificateSummary, PaginatedResult } from "@/lib/types"

const statusStyles: Record<string, string> = {
  Issued: "bg-success/10 text-success border-success/20",
  Pending: "bg-warning/15 text-warning border-warning/20",
  Revoked: "bg-destructive/10 text-destructive border-destructive/20",
  Failed: "bg-destructive/10 text-destructive border-destructive/20",
}

function getInitials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase()
}

export default function CertificatesRegistryPage() {
  return <Suspense fallback={<AppShell><p role="status" className="text-sm text-muted-foreground">Loading certificates…</p></AppShell>}><CertificatesRegistry /></Suspense>
}

function CertificatesRegistry() {
  const eventId = useSearchParams().get("eventId")
  return <RegistryResults key={eventId ?? ""} eventId={eventId} />
}

function RegistryResults({ eventId }: { eventId: string | null }) {
  const [certificates, setCertificates] = useState<CertificateSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("All")
  const [page, setPage] = useState(1)
  const [totalCount, setTotalCount] = useState(0)
  const [refresh, setRefresh] = useState(0)
  const [loadError, setLoadError] = useState(false)
  const pageSize = 25
  
  // Revocation modal state
  const [revokingCert, setRevokingCert] = useState<CertificateSummary | null>(null)
  const [revocationReason, setRevocationReason] = useState("")
  const [isSubmittingRevocation, setIsSubmittingRevocation] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) })
    if (eventId) params.set("eventId", eventId)
    if (search.trim()) params.set("search", search.trim())
    if (statusFilter !== "All") params.set("status", statusFilter)

    setLoading(true)
    setLoadError(false)
    const timeout = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/certificates?${params}`, { signal: controller.signal })
        if (!res.ok) throw new Error("Failed to load certificates")
        const data: PaginatedResult<CertificateSummary> = await res.json()
        if (controller.signal.aborted) return
        const lastPage = Math.max(1, Math.ceil(data.totalCount / pageSize))
        if (page > lastPage) {
          setPage(lastPage)
          return
        }
        setCertificates(data.items)
        setTotalCount(data.totalCount)
        setLoading(false)
      } catch {
        if (!controller.signal.aborted) {
          setLoadError(true)
          setLoading(false)
        }
      }
    }, search ? 200 : 0)

    return () => {
      window.clearTimeout(timeout)
      controller.abort()
    }
  }, [eventId, page, refresh, search, statusFilter])

  async function handleConfirmRevocation() {
    if (!revokingCert) return
    if (!revocationReason.trim()) {
      toast.error("Reason required", { description: "Please provide a reason for certificate revocation." })
      return
    }

    setIsSubmittingRevocation(true)
    try {
      const res = await fetch(`/api/certificates/${revokingCert.publicId}/revoke`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: revocationReason.trim() }),
      })

      if (!res.ok) {
        const errorText = await res.text()
        throw new Error(errorText || "Revocation request failed")
      }

      toast.success("Certificate Revoked", {
        description: `Certificate for ${revokingCert.participantName} has been revoked.`,
      })

      setRefresh((previous) => previous + 1)
      setRevokingCert(null)
      setRevocationReason("")
    } catch (err: any) {
      toast.error("Revocation failed", { description: err.message })
    } finally {
      setIsSubmittingRevocation(false)
    }
  }

  return (
    <AppShell
      action={
        <Button variant="outline" size="sm" onClick={() => setRefresh((previous) => previous + 1)} disabled={loading}>
          <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      }
    >
      <div className="mb-8 flex flex-col gap-1.5">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Certificate registry</h1>
        <p className="text-sm text-muted-foreground">
          Find certificates across events, download signed PDFs, verify credentials, and manage revocations.
        </p>
      </div>

      {eventId && (
        <div className="mb-3 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          Event filter
          <Link className="font-semibold text-primary hover:underline" href={`/events/${encodeURIComponent(eventId)}`}>View event</Link>
          <Link className="ml-auto text-primary hover:underline" href="/certificates">Clear event filter</Link>
        </div>
      )}

      {/* Filters & Search Toolbar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3">
        <div className="relative w-full max-w-sm">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Search certificates"
            placeholder="Search by name, ID, or event"
            value={search}
            onChange={(event) => { setSearch(event.target.value); setPage(1) }}
            className="pl-9"
          />
        </div>

        <label className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          Status
          <select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1) }} className="h-8 rounded-md border border-input bg-card px-2 text-sm text-foreground focus-visible:outline-2">
            {["All", "Issued", "Pending", "Revoked", "Failed"].map((status) => <option key={status}>{status}</option>)}
          </select>
        </label>
      </div>

      {loading ? (
        <div className="flex h-48 items-center justify-center gap-2 text-sm text-muted-foreground" role="status">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Loading certificates…
        </div>
      ) : loadError ? (
        <p role="alert" className="rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground">Could not load certificates. Use Refresh to try again.</p>
      ) : certificates.length > 0 ? (
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Recipient</TableHead>
                <TableHead>Event / Cohort</TableHead>
                <TableHead>Certificate #</TableHead>
                <TableHead>Issued</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {certificates.map((cert) => (
                <TableRow key={cert.publicId}>
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <Avatar className="size-7">
                        <AvatarFallback className="text-[11px] font-medium">
                          {getInitials(cert.participantName)}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-medium text-foreground">{cert.participantName}</p>
                        <p className="text-xs text-muted-foreground">{cert.participantEmail || "—"}</p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className="text-sm font-medium text-foreground">{cert.eventName}</span>
                  </TableCell>
                  <TableCell>
                    <span className="font-mono text-xs text-muted-foreground">{cert.certificateNumber}</span>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {cert.issuedAtUtc ? formatDate(cert.issuedAtUtc) : "—"}
                  </TableCell>
                  <TableCell>
                    <Badge className={statusStyles[cert.status] ?? ""} variant="secondary">
                      {cert.status === "Issued" && <ShieldCheck className="size-3" data-icon="inline-start" />}
                      {cert.status === "Revoked" && <ShieldX className="size-3" data-icon="inline-start" />}
                      {cert.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      {/* Download PDF */}
                      {cert.status === "Issued" && (
                        <a
                          href={`/api/certificates/${cert.publicId}/download`}
                          download
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                          title="Download cryptographically signed PDF"
                        >
                          <Download className="size-3.5" />
                          <span className="hidden lg:inline">PDF</span>
                        </a>
                      )}

                      {/* Verify on independent portal */}
                      <a
                        href={`/verify/${encodeURIComponent(cert.publicId)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                        title="Open public verification"
                      >
                        <ExternalLink className="size-3.5" />
                        <span className="hidden lg:inline">Verify</span>
                      </a>

                      {/* Revoke button */}
                      {cert.status !== "Revoked" ? (
                        <button
                          type="button"
                          onClick={() => {
                            setRevokingCert(cert)
                            setRevocationReason("")
                          }}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-destructive/80 transition-colors hover:bg-destructive/10 hover:text-destructive"
                          title="Revoke certificate"
                        >
                          <ShieldX className="size-3.5" />
                          <span className="hidden lg:inline">Revoke</span>
                        </button>
                      ) : (
                        <span
                          className="text-[11px] italic text-muted-foreground"
                          title={cert.revocationReason || "Revoked"}
                        >
                          Revoked
                        </span>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3">
            <p className="text-xs text-muted-foreground" role="status">
              {(page - 1) * pageSize + 1}–{(page - 1) * pageSize + certificates.length} of {totalCount.toLocaleString("en-US")} certificates
            </p>
            <nav aria-label="Certificate pages" className="flex gap-2">
              <Button size="sm" variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}><ChevronLeft data-icon="inline-start" /> Previous</Button>
              <Button size="sm" variant="outline" disabled={page * pageSize >= totalCount} onClick={() => setPage(page + 1)}>Next <ChevronRight data-icon="inline-end" /></Button>
            </nav>
          </div>
        </div>
      ) : (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Award />
            </EmptyMedia>
            <EmptyTitle>No certificates found</EmptyTitle>
            <EmptyDescription>
              {search || eventId || statusFilter !== "All"
                ? "No credentials match your search criteria."
                : "No certificates have been issued yet. Create an event to begin."}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}

      {/* Revocation Confirmation Dialog */}
      {revokingCert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex size-10 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                <AlertTriangle className="size-5" />
              </div>
              <button
                type="button"
                onClick={() => setRevokingCert(null)}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>

            <h3 className="mt-4 font-serif text-xl font-semibold text-foreground">
              Revoke Certificate?
            </h3>
            <p className="mt-1.5 text-sm text-muted-foreground">
              You are revoking the credential for <strong className="text-foreground">{revokingCert.participantName}</strong> ({revokingCert.certificateNumber}). The public verification portal will immediately flag this certificate as revoked.
            </p>

            <div className="mt-4">
              <label htmlFor="revocation-reason" className="block text-xs font-medium text-foreground mb-1.5">
                Revocation Reason (Required for audit trail)
              </label>
              <textarea
                id="revocation-reason"
                rows={3}
                placeholder="e.g. Issued in error, failed requirements, or student requested replacement"
                value={revocationReason}
                onChange={(e) => setRevocationReason(e.target.value)}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                autoFocus
              />
            </div>

            <div className="mt-6 flex items-center justify-end gap-3">
              <Button variant="outline" onClick={() => setRevokingCert(null)} disabled={isSubmittingRevocation}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={handleConfirmRevocation}
                disabled={isSubmittingRevocation || !revocationReason.trim()}
              >
                {isSubmittingRevocation ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Revoking…
                  </>
                ) : (
                  "Confirm Revocation"
                )}
              </Button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  )
}
