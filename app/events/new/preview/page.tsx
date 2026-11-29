"use client"

import Link from "next/link"
import { Suspense, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { ArrowLeft, ArrowRight, QrCode, ShieldCheck, PenLine } from "lucide-react"
import { AppShell } from "@/components/dashboard/app-shell"
import { Stepper } from "@/components/dashboard/stepper"
import { Button } from "@/components/ui/button"
import { CustomPdfPreview, useCustomPdfTemplate } from "@/components/template/custom-pdf-preview"
import { normalizeTemplateId } from "@/lib/template-layout"
import type { TemplateLayoutConfig } from "@/lib/template-layout"
import { clearDraft, loadDraft, type EventDraft } from "@/lib/event-draft"

function PreviewContent() {
  const router = useRouter()
  const [layout, setLayout] = useState<TemplateLayoutConfig | null>(null)
  const [saving, setSaving] = useState(false)
  const [draft, setDraft] = useState<EventDraft | null>(null)
  const customTemplate = useCustomPdfTemplate(draft?.templateKey ?? "")

  useEffect(() => {
    const current = loadDraft()
    if (current) setDraft(current)
    else router.replace("/events/new")
  }, [router])

  if (!draft) return null
  const { name: eventName, templateKey } = draft
  const templateId = normalizeTemplateId(templateKey)
  const slug = eventName.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 83).replace(/^-|-$/g, "")
  const eventSlug = `${slug || "event"}-${templateKey.slice(-12)}`

  return (
    <AppShell>
      <Link
        href="/events/new/template"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Back to template
      </Link>

      <div className="mb-8 flex flex-col gap-1.5">
        <Stepper steps={["Event details", "Upload template", "Confirm"]} current={3} />
        <h1 className="font-serif text-2xl font-semibold text-foreground sm:text-3xl">Confirm your sample</h1>
        <p className="max-w-xl text-sm text-muted-foreground">
          Check the certificate background and name placement for your recipients. Continue when you&apos;re happy with the design.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_minmax(0,300px)]">
        <div className="mx-auto w-full max-w-xl">
          {customTemplate.pdfUrl ? (
            <CustomPdfPreview storageKey={templateKey} className="rise" sampleName="John Doe" onLayoutChange={setLayout} />
          ) : (
            <div className="flex min-h-64 items-center justify-center rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">Upload a PDF, PNG, JPG, or JPEG before continuing.</div>
          )}
        </div>

        <div className="flex flex-col gap-4">
          <div className="rounded-xl border border-border bg-card p-5">
            <div className="flex items-center gap-2 text-sm font-medium text-foreground">
              <QrCode className="size-4 text-primary" />
              QR verification
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              Every certificate includes a unique QR code linking to a public, tamper-proof verification page.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-5">
            <div className="flex items-center gap-2 text-sm font-medium text-foreground">
              <PenLine className="size-4 text-primary" />
              Digital signatures
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              Each issued PDF is digitally signed and can be checked in the public verification portal.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-5">
            <div className="flex items-center gap-2 text-sm font-medium text-foreground">
              <ShieldCheck className="size-4 text-success" />
              Instant validation
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              Anyone can verify authenticity in one click — no account or login required.
            </p>
          </div>
        </div>
      </div>

      <div className="mt-10 flex items-center justify-end gap-3 border-t border-border/70 pt-6">
        <Button variant="outline" render={<Link href={`/events/new/template`} />}>
          Back
        </Button>
        <Button disabled={!customTemplate.pdfUrl || !layout || saving} onClick={async () => {
          if (!layout) return
          setSaving(true)
          try {
            const res = await fetch("/api/templates/layout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ templateKey, layout }) })
            if (!res.ok) throw new Error("Could not save the template layout.")
            const created = await fetch("/api/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ eventId: eventSlug, eventName, templateId }) })
            if (!created.ok) throw new Error((await created.json()).error || "Could not create the event.")
            const event = await created.json()
            clearDraft()
            router.push(`/events/${event.eventId}/issue`)
          } catch (error) { toast.error(error instanceof Error ? error.message : "Could not create the event."); setSaving(false) }
        }}>Looks good, continue <ArrowRight data-icon="inline-end" /></Button>
      </div>
    </AppShell>
  )
}

export default function PreviewPage() {
  return (
    <Suspense>
      <PreviewContent />
    </Suspense>
  )
}
