import Link from "next/link"
import { ArrowDownToLine, ArrowRight, ArrowUpRight, BadgeCheck, CalendarDays, FileText, Plus, ShieldCheck, UsersRound } from "lucide-react"
import { AppShell } from "@/components/dashboard/app-shell"
import { EventList } from "@/components/dashboard/event-list"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { getEventSummaries } from "@/lib/server/certificates"

export const dynamic = "force-dynamic"

export default async function EventsPage() {
  const events = await getEventSummaries().catch((error: unknown) => {
    console.error("Could not load event summaries", error instanceof Error ? error.message : error)
    return null
  })

  const metrics = [
    { label: "Events", value: events?.length, icon: CalendarDays },
    { label: "Active certificates", value: events?.reduce((total, event) => total + event.issuedCount, 0), icon: BadgeCheck },
    { label: "Recipient records", value: events?.reduce((total, event) => total + event.totalCount, 0), icon: UsersRound },
  ]
  const tools = [
    { title: "Certificate registry", description: "Search records, download signed PDFs, and manage revocations.", href: "/certificates", icon: ArrowDownToLine },
    { title: "Public verification", description: "Check the authenticity and status of a certificate by its ID.", href: "/verify", icon: ShieldCheck },
  ]

  return (
    <AppShell>
      <section aria-labelledby="workspace-title" className="workspace-hero relative isolate overflow-hidden rounded-2xl px-5 py-8 text-white sm:px-8 sm:py-10 lg:px-9">
        <div aria-hidden="true" className="workspace-hero-art absolute inset-y-0 right-0 -z-10 hidden w-[46%] sm:block" />
        <div aria-hidden="true" className="absolute inset-y-0 right-0 -z-10 hidden w-[40%] items-center justify-center sm:flex">
          <div className="relative h-32 w-44 lg:h-37 lg:w-53">
            <div className="absolute inset-0 translate-x-2 rotate-12 rounded-xl border border-white/25 bg-violet-300/15" />
            <div className="workspace-hero-certificate absolute inset-0 -rotate-7 rounded-xl border border-white/65 p-2">
              <div className="relative flex h-full flex-col justify-center gap-2 rounded-lg border border-[#a894d7] px-4 lg:px-5">
                <FileText className="mb-1 size-5 text-[#765ab2]" strokeWidth={1.5} />
                <span className="h-1 w-2/3 rounded-full bg-[#9e88cf]" />
                <span className="h-[3px] w-1/2 rounded-full bg-[#b7a5dd]" />
                <span className="absolute right-3 bottom-3 grid size-9 place-items-center rounded-full bg-[#6245ad] text-white shadow-md lg:size-11"><BadgeCheck className="size-5 lg:size-6" /></span>
              </div>
            </div>
          </div>
        </div>
        <div className="max-w-xl sm:max-w-[60%]">
          <h1 id="workspace-title" className="text-3xl font-bold tracking-tight sm:text-4xl xl:text-5xl">Credentials workspace</h1>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-[#e3ddf6] sm:text-base">
            Design certificate templates, issue credentials to your recipients, and track every signed certificate.
          </p>
          <Link href="/events/new" className={cn(buttonVariants({ size: "lg" }), "mt-6 border-white bg-white text-[#392866] hover:bg-[#f0eaff]")}>
            <Plus data-icon="inline-start" /> New event
          </Link>
        </div>
      </section>

      <dl className="mt-4 grid grid-cols-3 divide-x divide-border overflow-hidden rounded-xl border border-border bg-card sm:mt-6">
        {metrics.map(({ label, value, icon: Icon }) => (
          <div key={label} className="p-3 sm:flex sm:items-center sm:gap-3.5 sm:p-5">
            <span className="grid size-8 place-items-center rounded-lg bg-accent text-accent-foreground sm:size-10">
              <Icon className="size-4 sm:size-5" aria-hidden="true" />
            </span>
            <div className="mt-2 flex min-w-0 flex-col-reverse gap-0.5 sm:mt-0">
              <dt className="text-[11px] font-medium leading-snug text-muted-foreground sm:text-xs">{label}</dt>
              <dd className="text-xl font-bold tracking-tight tabular-nums sm:text-2xl">{value?.toLocaleString("en-US") ?? "—"}</dd>
            </div>
          </div>
        ))}
      </dl>

      <div className="mt-7 grid items-start gap-5 sm:mt-8 xl:grid-cols-[minmax(0,1fr)_19rem]">
        <EventList events={events} />
        <section aria-labelledby="certificate-tools-title" className="rounded-xl border border-border bg-card px-4 sm:px-5">
          <h2 id="certificate-tools-title" className="py-4 text-base font-bold tracking-tight">Certificate tools</h2>
          <div className="divide-y divide-border border-t border-border">
            {tools.map(({ title, description, href, icon: Icon }) => (
              <Link key={href} href={href} className="group flex items-start gap-3 rounded-sm py-4">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground"><Icon className="size-4" aria-hidden="true" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold group-hover:text-primary">{title}</span>
                  <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{description}</span>
                </span>
                {href === "/verify" ? <ArrowUpRight className="mt-1 size-4 text-muted-foreground" aria-hidden="true" /> : <ArrowRight className="mt-1 size-4 text-muted-foreground" aria-hidden="true" />}
              </Link>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  )
}
