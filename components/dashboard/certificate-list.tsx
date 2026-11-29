"use client"

import Link from "next/link"
import { useRef, useState } from "react"
import { Dialog } from "@base-ui/react/dialog"
import { ArrowUpRight, ChevronLeft, ChevronRight, Download, ShieldAlert } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { formatDate } from "@/lib/format"
import { getInitials } from "@/lib/session"
import { cn } from "@/lib/utils"
import type { CertificateSummary } from "@/lib/types"

const statusStyles: Record<CertificateSummary["status"], string> = {
  Issued: "bg-success/10 text-success",
  Pending: "bg-warning/10 text-warning",
  Revoked: "bg-destructive/10 text-destructive",
  Failed: "bg-destructive/10 text-destructive",
}

export function CertificateList({ items, showEvent = false, onRevoke }: {
  items: CertificateSummary[]
  showEvent?: boolean
  onRevoke: () => void
}) {
  const trigger = useRef<HTMLButtonElement | null>(null)
  const [certificate, setCertificate] = useState<CertificateSummary | null>(null)
  const [reason, setReason] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  async function revoke(event: React.FormEvent) {
    event.preventDefault()
    if (!certificate || !reason.trim() || busy) return
    setBusy(true)
    setError("")
    try {
      const response = await fetch(`/api/certificates/${encodeURIComponent(certificate.publicId)}/revoke`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reason.trim() }),
      })
      if (!response.ok) {
        const data = await response.json().catch(() => ({}))
        throw new Error(data.error || "Could not revoke the certificate. Try again.")
      }
      toast.success("Certificate revoked")
      setCertificate(null)
      onRevoke()
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not revoke the certificate.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div aria-hidden="true" className="staff-record-grid hidden gap-3 border-y border-border bg-muted/65 px-5 py-2.5 text-xs font-bold text-muted-foreground xl:grid">
        <span>Recipient</span><span>{showEvent ? "Event / Certificate" : "Certificate ID"}</span><span>Issued</span><span>Status</span><span className="text-right">Actions</span>
      </div>
      <ul aria-label="Certificates" className="divide-y divide-border">
        {items.map((item) => {
          const id = encodeURIComponent(item.publicId)
          return (
            <li key={item.publicId} className="staff-record-grid grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2.5 gap-y-3 px-3 py-4 transition-colors hover:bg-muted/40 min-[360px]:px-4 sm:px-5 xl:items-center xl:gap-3">
              <div className="row-start-1 flex min-w-0 items-start gap-2.5 xl:col-start-1 xl:items-center">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-xs font-bold text-primary" aria-hidden="true">{getInitials(item.participantName)}</span>
                <span className="min-w-0 break-words">
                  <span className="block text-sm font-bold">{item.participantName}</span>
                  {item.participantEmail && <span className="mt-0.5 block break-all text-xs text-muted-foreground">{item.participantEmail}</span>}
                </span>
              </div>
              <div className="col-span-2 min-w-0 pl-0 min-[380px]:pl-11 xl:col-span-1 xl:col-start-2 xl:row-start-1 xl:pl-0">
                {showEvent && <Link className="block break-words text-sm font-semibold hover:text-primary" href={`/events/${encodeURIComponent(item.eventId)}`}>{item.eventName}</Link>}
                <span className="block break-all font-mono text-xs text-muted-foreground">{item.certificateNumber}</span>
                {item.issuedAtUtc && <span className="mt-1 block text-xs text-muted-foreground xl:hidden">Issued {formatDate(item.issuedAtUtc)}</span>}
              </div>
              <span className="hidden text-xs whitespace-nowrap text-muted-foreground xl:col-start-3 xl:row-start-1 xl:block">{item.issuedAtUtc ? formatDate(item.issuedAtUtc) : "—"}</span>
              <span title={item.revocationReason || undefined} className={cn("col-start-2 row-start-1 inline-flex w-fit items-center gap-1.5 rounded-full px-2 py-1 text-[11px] leading-tight font-bold xl:col-start-4", statusStyles[item.status])}>
                <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />{item.status}
              </span>
              <div className="col-span-2 flex flex-wrap items-center gap-1 min-[380px]:pl-11 xl:col-span-1 xl:col-start-5 xl:row-start-1 xl:justify-end xl:pl-0">
                {item.status === "Issued" && <a href={`/api/certificates/${id}/download`} download className="staff-record-action" aria-label={`Download PDF for ${item.participantName}`}><Download aria-hidden="true" /> PDF</a>}
                <Link href={`/verify/${id}`} target="_blank" rel="noopener noreferrer" className="staff-record-action" aria-label={`Verify certificate for ${item.participantName} (opens in a new tab)`}>
                  <ArrowUpRight aria-hidden="true" /> Verify
                </Link>
                {item.status !== "Revoked" && <button type="button" className="staff-record-action text-destructive hover:bg-destructive/10" aria-label={`Revoke certificate for ${item.participantName}`} onClick={(event) => {
                  trigger.current = event.currentTarget
                  setReason("")
                  setError("")
                  setCertificate(item)
                }}>Revoke</button>}
              </div>
            </li>
          )
        })}
      </ul>

      <Dialog.Root open={certificate !== null} onOpenChange={(open) => { if (!open && !busy) setCertificate(null) }}>
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-50 bg-[#192144]/55" />
          <Dialog.Viewport className="fixed inset-0 z-50 grid overflow-auto p-4">
            {certificate && <Dialog.Popup finalFocus={trigger} className="staff-theme my-auto w-full max-w-md justify-self-center rounded-2xl border border-border bg-card p-5 text-foreground shadow-2xl sm:p-6">
              <div className="mb-3 grid size-10 place-items-center rounded-xl bg-destructive/10 text-destructive"><ShieldAlert className="size-5" aria-hidden="true" /></div>
              <Dialog.Title className="text-xl font-extrabold tracking-tight">Revoke certificate</Dialog.Title>
              <Dialog.Description className="mt-2 text-sm leading-relaxed text-muted-foreground">
                The public verification page will show this certificate for <strong className="text-foreground">{certificate.participantName}</strong> as revoked.
              </Dialog.Description>
              <form onSubmit={revoke} className="mt-5">
                <label htmlFor="staff-revocation-reason" className="text-sm font-bold">Reason for revocation</label>
                <textarea id="staff-revocation-reason" rows={3} required maxLength={1000} value={reason} onChange={(event) => setReason(event.target.value)}
                  className="mt-2 block w-full rounded-lg border border-input bg-card px-3 py-2 text-base sm:text-sm" placeholder="For example, issued to the wrong recipient" />
                {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
                <div className="mt-5 flex flex-wrap justify-end gap-2">
                  <Dialog.Close render={<Button type="button" variant="outline" disabled={busy} />}>Cancel</Dialog.Close>
                  <Button type="submit" disabled={!reason.trim() || busy} className="bg-destructive text-white hover:bg-destructive/85">{busy ? "Revoking…" : "Revoke certificate"}</Button>
                </div>
              </form>
            </Dialog.Popup>}
          </Dialog.Viewport>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  )
}

export function CertificatePagination({ page, size, count, visible, onPage }: {
  page: number
  size: number
  count: number
  visible: number
  onPage: (page: number) => void
}) {
  if (!count) return null
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-3 py-3 min-[360px]:px-4 sm:px-5">
      <p className="text-xs font-semibold text-muted-foreground" role="status">{visible === 1 ? (page - 1) * size + 1 : `${(page - 1) * size + 1}–${(page - 1) * size + visible}`} of {count.toLocaleString("en-US")} {count === 1 ? "certificate" : "certificates"}</p>
      {count > size && <nav aria-label="Certificate pages" className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={page === 1} onClick={() => onPage(page - 1)}><ChevronLeft data-icon="inline-start" /> Previous</Button>
        <Button variant="outline" disabled={page * size >= count} onClick={() => onPage(page + 1)}>Next <ChevronRight data-icon="inline-end" /></Button>
      </nav>}
    </div>
  )
}
