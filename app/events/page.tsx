import Link from "next/link"
import { ArrowRight, ArrowUpRight, Award, CalendarDays, Plus, ShieldCheck, UsersRound } from "lucide-react"
import { AppShell } from "@/components/dashboard/app-shell"
import { EventList } from "@/components/dashboard/event-list"
import { buttonVariants } from "@/components/ui/button"
import { getEventSummaries } from "@/lib/server/certificates"

export const dynamic = "force-dynamic"

export default async function EventsPage() {
  const events = await getEventSummaries().catch((error: unknown) => {
    console.error("Could not load event summaries", error instanceof Error ? error.message : error)
    return null
  })

  const metrics = [
    { label: "Events", value: events?.length, icon: CalendarDays },
    { label: "Active certificates", value: events?.reduce((total, event) => total + event.issuedCount, 0), icon: Award },
    { label: "Recipient records", value: events?.reduce((total, event) => total + event.totalCount, 0), icon: UsersRound },
  ]

  return (
    <AppShell>
      <section aria-labelledby="workspace-title" className="grid overflow-hidden rounded-2xl border border-[#d8def7] bg-[#edf1ff] sm:min-h-66 sm:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="min-w-0 px-5 py-7 sm:p-8 xl:p-10">
          <h1 id="workspace-title" className="staff-page-title max-w-lg text-[#16245f]">Certificate workspace</h1>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#465582] sm:text-base">
            Manage events, issue signed certificates, and keep track of your recipients.
          </p>
          <Link href="/events/new" className={buttonVariants({ className: "mt-5 sm:mt-6" })}><Plus data-icon="inline-start" /> New event</Link>
        </div>
        <div className="staff-artwork min-h-32 border-t border-[#d8def7] sm:min-h-full sm:border-t-0 sm:border-l" aria-hidden="true" />
      </section>

      <dl className="mt-4 grid grid-cols-3 gap-1.5 min-[350px]:gap-2 sm:mt-5 sm:gap-4">
        {metrics.map(({ label, value, icon: Icon }) => (
          <div key={label} className="staff-panel min-w-0 px-2 py-3 min-[350px]:px-3 sm:flex sm:items-center sm:gap-4 sm:p-5">
            <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-accent text-primary sm:size-11"><Icon className="size-4 sm:size-5" aria-hidden="true" /></span>
            <div className="mt-2 flex min-w-0 flex-col-reverse gap-1 sm:mt-0">
              <dt className="text-[10px] font-semibold leading-tight text-muted-foreground sm:text-xs">{label}</dt>
              <dd className="text-xl leading-none font-extrabold tracking-tight tabular-nums sm:text-3xl">{value?.toLocaleString("en-US") ?? "—"}</dd>
            </div>
          </div>
        ))}
      </dl>

      <div className="mt-5 grid items-start gap-4 sm:mt-6 xl:grid-cols-[minmax(0,1fr)_18rem]">
        <EventList events={events} />
        <section aria-labelledby="certificate-tools-title" className="staff-panel px-4 sm:px-5">
          <h2 id="certificate-tools-title" className="py-4 text-base font-extrabold tracking-tight">Certificate tools</h2>
          <div className="divide-y divide-border border-t border-border">
            <Link href="/certificates" className="group flex items-start gap-3 rounded-sm py-4">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent text-primary"><Award className="size-4" aria-hidden="true" /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold group-hover:text-primary">Certificate registry</span>
                <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">Search, download, or revoke certificates.</span>
              </span>
              <ArrowRight className="mt-1 size-4 text-muted-foreground" aria-hidden="true" />
            </Link>
            <Link href="/verify" className="group flex items-start gap-3 rounded-sm py-4">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent text-primary"><ShieldCheck className="size-4" aria-hidden="true" /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold group-hover:text-primary">Public verification</span>
                <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">Check a certificate’s authenticity by ID.</span>
              </span>
              <ArrowUpRight className="mt-1 size-4 text-muted-foreground" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </div>
    </AppShell>
  )
}
