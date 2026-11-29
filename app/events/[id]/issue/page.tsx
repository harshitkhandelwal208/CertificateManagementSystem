"use client"

import Link from "next/link"
import { Suspense, useCallback, useState, useEffect } from "react"
import { useParams, useSearchParams, useRouter } from "next/navigation"
import { Award, Loader2, Send, Sheet, FileSpreadsheet, UserPlus } from "lucide-react"
import { toast } from "sonner"
import { AppShell } from "@/components/dashboard/app-shell"
import { Button, buttonVariants } from "@/components/ui/button"
import { WorkspaceBack, WorkspaceHeading } from "@/components/dashboard/workspace-heading"
import { Checkbox } from "@/components/ui/checkbox"
import { FieldLabel } from "@/components/ui/field"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { CsvDropzone, type ParsedRecipient } from "@/components/issue/csv-dropzone"
import { ManualRecipients } from "@/components/issue/manual-recipients"
import { GoogleSheetsPanel } from "@/components/issue/google-sheets-panel"
import { AVAILABLE_FONTS, normalizeTemplateId, type TemplateLayoutConfig } from "@/lib/template-layout"

interface Recipient {
  name: string
  email?: string
}

function IssueContent() {
  const params = useParams<{ id: string }>()
  const searchParams = useSearchParams()
  const router = useRouter()
  const customTemplateKey = searchParams.get("custom") === "1" ? searchParams.get("customKey") : null
  const queryTemplate = searchParams.get("template")
  const customTemplateId = queryTemplate?.startsWith("custom-") ? queryTemplate : customTemplateKey ? normalizeTemplateId(customTemplateKey) : null
  const [templateId, setTemplateId] = useState(customTemplateId ?? "")
  const [layout, setLayout] = useState<TemplateLayoutConfig | null>(null)
  const [timesUnavailable, setTimesUnavailable] = useState(false)
  const [eventLoaded, setEventLoaded] = useState(false)
  const [formError, setFormError] = useState("")
  const [consent, setConsent] = useState(false)
  const [recipientsValid, setRecipientsValid] = useState(false)
  const [manualRecipients, setManualRecipients] = useState<Recipient[]>([])
  const [csvRecipients, setCsvRecipients] = useState<ParsedRecipient[]>([])
  const [mode, setMode] = useState("manual")
  const [submitting, setSubmitting] = useState(false)
  const queryEventName = searchParams.get("name")
  const [eventName, setEventName] = useState(() => queryEventName || params.id)

  useEffect(() => {
    // Try to get real event name and assigned template from API
    fetch(`/api/events/${encodeURIComponent(params.id)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.eventName) setEventName(data.eventName)
        if (typeof data?.templateId === "string" && data.templateId.startsWith("custom-")) {
          setTemplateId((prev) => prev || data.templateId)
        }
      })
      .catch(() => {})
      .finally(() => setEventLoaded(true))
  }, [params.id])

  useEffect(() => {
    if (!templateId) return
    let active = true
    fetch(`/api/templates/layout?templateKey=${encodeURIComponent(templateId)}`)
      .then((res) => res.ok ? res.json() : null)
      .then((saved: TemplateLayoutConfig | null) => {
        if (!active) return
        try {
          const cached = customTemplateKey && localStorage.getItem(`certificate-layout:${customTemplateKey}`)
          if (cached) saved = JSON.parse(cached) as TemplateLayoutConfig
        } catch {}
        setLayout(saved)
      })
      .catch(() => { if (active) setLayout(null) })
    return () => { active = false }
  }, [templateId, customTemplateKey])

  useEffect(() => {
    if (layout?.fontFamily !== "Times New Roman") { setTimesUnavailable(false); return }
    let active = true
    fetch(`/api/templates/times-font?weight=${layout.fontWeight === "bold" ? "bold" : "regular"}`)
      .then((res) => { if (active) setTimesUnavailable(!res.ok) })
      .catch(() => { if (active) setTimesUnavailable(true) })
    return () => { active = false }
  }, [layout?.fontFamily, layout?.fontWeight])

  const base = `/events/${encodeURIComponent(params.id)}`
  const activeRecipientCount = mode === "manual" ? manualRecipients.filter((row) => row.name.trim()).length : mode === "csv" ? csvRecipients.length : 0
  const canSubmit = templateId.startsWith("custom-") && Boolean(layout) && !timesUnavailable && consent && !submitting &&
    activeRecipientCount > 0 && activeRecipientCount <= 100 && (mode === "csv" || recipientsValid)
  const updateManual = useCallback((valid: boolean, rows: Recipient[]) => {
    setRecipientsValid(valid)
    setManualRecipients(rows)
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!canSubmit) return
    setSubmitting(true)
    setFormError("")

    try {
      let recipients: Recipient[] = []
      if (!layout) throw new Error("The template layout could not be loaded.")
      if (mode === "manual") {
        recipients = manualRecipients.filter((row) => row.name.trim()).map((row) => ({ name: row.name.trim(), email: row.email?.trim() || undefined }))
      } else if (mode === "csv") {
        recipients = csvRecipients
      }

      if (recipients.length === 0) {
        toast.error("No recipients", { description: "Add or upload at least one recipient before issuing." })
        setSubmitting(false)
        return
      }

      const saveLayout = await fetch("/api/templates/layout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ templateKey: templateId, layout }),
      })
      if (!saveLayout.ok) throw new Error("Could not save the certificate layout.")
      if (customTemplateKey) {
        try { localStorage.setItem(`certificate-layout:${customTemplateKey}`, JSON.stringify(layout)) } catch {}
      }

      if (recipients.length === 1) {
        const res = await fetch("/api/issue", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fullName: recipients[0].name,
            email: recipients[0].email,
            eventId: params.id,
            eventName: eventName,
            templateId,
            layout,
          }),
        })
        if (!res.ok) {
          const raw = await res.text()
          let errStr = `HTTP ${res.status}: ${raw.slice(0, 80)}`
          try {
            errStr = JSON.parse(raw).error || errStr
          } catch {}
          throw new Error(errStr)
        }
        toast.success("Certificate Issued", {
          description: `Cryptographically signed certificate created for ${recipients[0].name}.`,
        })
      } else {
        const res = await fetch("/api/issue/batch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            recipients,
            eventId: params.id,
            eventName: eventName,
            templateId,
            layout,
          }),
        })
        if (!res.ok) {
          const raw = await res.text()
          let errStr = `HTTP ${res.status}: ${raw.slice(0, 80)}`
          try {
            errStr = JSON.parse(raw).error || errStr
          } catch {}
          throw new Error(errStr)
        }
        const results = await res.json()
        const succeeded = results.filter((r: any) => r.success).length
        const firstError = results.find((r: any) => !r.success)?.error
        if (succeeded === 0) throw new Error(firstError || "No certificates were issued.")
        if (succeeded < recipients.length) {
          toast.warning("Some certificates could not be issued", { description: `Issued ${succeeded} of ${recipients.length}. ${firstError || ""}` })
        } else {
          toast.success("Batch Issuance Complete", { description: `Successfully issued ${succeeded} of ${recipients.length} certificates.` })
        }
      }

      router.push(base)
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Could not issue certificates. Try again.")
      setSubmitting(false)
    }
  }

  return (
    <AppShell>
      <WorkspaceHeading title="Issue certificates" description={eventLoaded ? <>Add recipients for <strong className="text-foreground">{eventName}</strong>, then review before issuing.</> : "Loading event details…"}>
        <WorkspaceBack href={base}>Back to event</WorkspaceBack>
      </WorkspaceHeading>
      <form onSubmit={handleSubmit} className="staff-issue-grid grid min-w-0 gap-4">
        <section aria-labelledby="recipients-heading" className="staff-panel min-w-0 p-3 min-[360px]:p-4 sm:p-5">
          <h2 id="recipients-heading" className="text-lg font-extrabold tracking-tight">Recipients</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Enter names by hand or import a roster of up to 100 recipients.</p>
          <Tabs value={mode} onValueChange={(value) => setMode(String(value))} className="mt-4">
            <TabsList className="grid h-auto! w-full grid-cols-3 items-stretch justify-items-stretch">
              <TabsTrigger className="min-h-11 min-w-0 flex-col gap-0.5 text-[11px] whitespace-normal sm:flex-row sm:gap-1.5 sm:text-xs" value="manual">
                <UserPlus aria-hidden="true" /> Manual
              </TabsTrigger>
              <TabsTrigger className="min-h-11 min-w-0 flex-col gap-0.5 text-[11px] whitespace-normal sm:flex-row sm:gap-1.5 sm:text-xs" value="csv">
                <FileSpreadsheet aria-hidden="true" /> Import CSV
              </TabsTrigger>
              <TabsTrigger className="min-h-11 min-w-0 flex-col gap-0.5 text-[11px] whitespace-normal sm:flex-row sm:gap-1.5 sm:text-xs" value="sheets">
                <Sheet aria-hidden="true" /> Google Sheets
              </TabsTrigger>
            </TabsList>
            <TabsContent value="manual" keepMounted className="mt-3"><fieldset disabled={mode !== "manual" || submitting}><ManualRecipients onChange={updateManual} /></fieldset></TabsContent>
            <TabsContent value="csv" keepMounted className="mt-3">
              <CsvDropzone onFileAccepted={(_file, rows) => setCsvRecipients(rows)} onReset={() => setCsvRecipients([])} />
            </TabsContent>
            <TabsContent value="sheets" className="mt-3"><GoogleSheetsPanel onUploadCsv={() => setMode("csv")} /></TabsContent>
          </Tabs>
          {activeRecipientCount > 100 && <p role="alert" className="mt-3 rounded-lg bg-destructive/10 px-3 py-2 text-sm font-semibold text-destructive">This batch contains more than 100 recipients. Reduce the list before issuing.</p>}
        </section>

        <section aria-labelledby="review-heading" className="staff-panel min-w-0 self-start">
          <div className="border-b border-border p-4 sm:p-5">
            <div className="mb-3 flex items-center gap-2.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-primary"><Award className="size-4" aria-hidden="true" /></span>
              <h2 id="review-heading" className="text-base font-extrabold">Review issuance</h2>
            </div>
            <dl className="rounded-lg bg-muted px-3 py-2.5">
              <div className="flex items-center justify-between gap-2 text-sm"><dt className="font-semibold text-muted-foreground">Recipients selected</dt><dd className="font-extrabold tabular-nums">{activeRecipientCount}</dd></div>
            </dl>
            <div className="mt-4">
              <p className="text-xs font-extrabold">Certificate template</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{!eventLoaded ? "Checking event template…" : templateId ? "Use the uploaded template and its saved name placement." : "Add a template before issuing."}</p>
              {eventLoaded && <Link href={`${base}/template`} className="inline-flex min-h-10 items-center rounded-sm text-xs font-bold text-primary hover:underline">{templateId ? "Replace template" : "Upload template"}</Link>}
            </div>
            {layout && <div className="mt-2">
              <FieldLabel htmlFor="issue-font">Recipient name font</FieldLabel>
              <select id="issue-font" value={layout.fontFamily} onChange={(event) => setLayout({ ...layout, fontFamily: event.target.value })}
                className="mt-2 block min-h-11 w-full rounded-lg border border-input bg-card px-2 text-base sm:text-sm">
                {AVAILABLE_FONTS.map((font) => <option key={font.id} value={font.id}>{font.id}</option>)}
              </select>
              {timesUnavailable && <p role="alert" className="mt-2 text-xs text-destructive">Times New Roman is unavailable. Choose another font to issue these certificates.</p>}
            </div>}
          </div>
          <div className="p-4 sm:p-5">
            <label className="flex cursor-pointer items-start gap-2.5 rounded-lg bg-muted px-3 py-2.5 text-xs leading-relaxed font-semibold">
              <Checkbox checked={consent} onCheckedChange={(value) => setConsent(Boolean(value))} className="mt-0.5 shrink-0" />
              <span>I confirm these recipients are authorized to receive a certificate.</span>
            </label>
            {formError && <p role="alert" className="mt-3 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{formError}</p>}
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <Link href={base} className={buttonVariants({ variant: "outline" })}>Cancel</Link>
              <Button type="submit" disabled={!canSubmit}>
                {submitting ? <><Loader2 data-icon="inline-start" className="animate-spin motion-reduce:animate-none" /> Signing…</> :
                  <><Send data-icon="inline-start" /> {activeRecipientCount === 1 ? "Issue 1 certificate" : activeRecipientCount > 1 ? `Issue ${activeRecipientCount} certificates` : "Issue certificates"}</>}
              </Button>
            </div>
          </div>
        </section>
      </form>
    </AppShell>
  )
}

export default function IssuePage() {
  return <Suspense fallback={<AppShell><WorkspaceHeading title="Issue certificates" description="Loading event details…" /></AppShell>}><IssueContent /></Suspense>
}
