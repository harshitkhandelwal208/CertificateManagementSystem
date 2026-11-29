"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { ArrowUpRight, Award, CalendarDays, ChevronRight, ShieldCheck } from "lucide-react"
import { LogoMark } from "@/components/logo"
import { UserMenu } from "@/components/dashboard/user-menu"
import { cn } from "@/lib/utils"

const sections = [
  { href: "/events", label: "Events", icon: CalendarDays, external: false },
  { href: "/certificates", label: "Certificates", icon: Award, external: false },
  { href: "/verify", label: "Verify", icon: ShieldCheck, external: true },
]

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const section = sections.find(({ href }) => pathname === href || pathname?.startsWith(href + "/"))

  return (
    <div className="workspace staff-theme min-h-dvh lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] xl:grid-cols-[15rem_minmax(0,1fr)]">
      <a href="#workspace-main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-card focus:p-3">Skip to content</a>
      <aside className="flex flex-col border-b border-border bg-card lg:sticky lg:top-0 lg:h-dvh lg:border-r lg:border-b-0">
        <div className="flex min-h-17 items-center justify-between gap-3 px-4 sm:px-7 lg:px-5">
          <Link href="/events" className="flex min-w-0 items-center gap-2.5 rounded-md">
            <LogoMark className="size-9 shadow-none" decorative />
            <span className="min-w-0 leading-tight">
              <span className="block text-sm font-extrabold tracking-tight text-foreground">Clinically Evolve</span>
              <span className="mt-0.5 block text-xs font-medium text-muted-foreground">NGO workspace</span>
            </span>
          </Link>
          <div className="lg:hidden"><UserMenu /></div>
        </div>
        <nav aria-label="Workspace" className="grid grid-cols-3 gap-1 px-3 pb-2 sm:px-6 lg:mt-8 lg:flex lg:flex-1 lg:flex-col lg:gap-1.5 lg:px-3 lg:pb-5">
          {sections.map(({ href, label, icon: Icon, external }) => {
            const active = section?.href === href
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? (pathname === href ? "page" : "location") : undefined}
                className={cn(
                  "flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg px-1.5 text-center text-xs font-bold transition-colors sm:text-sm lg:justify-start lg:gap-3 lg:px-3 lg:text-left",
                  active ? "bg-accent text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  external && "lg:mt-auto",
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                {external ? <><span className="lg:hidden">{label}</span><span className="hidden lg:block">Public verification</span></> : label}
                {external && <ArrowUpRight className="ml-auto hidden size-3.5 lg:block" aria-hidden="true" />}
              </Link>
            )
          })}
        </nav>
      </aside>

      <div className="min-w-0">
        <header className="hidden min-h-17 items-center justify-between gap-3 border-b border-border bg-card px-8 lg:flex xl:px-10">
          <div className="flex items-center gap-2.5 text-sm font-medium text-muted-foreground">
            <span>Workspace</span>
            <ChevronRight className="size-3.5" aria-hidden="true" />
            <Link href={section?.href ?? "/events"} className="rounded-sm font-bold text-foreground hover:text-primary">
              {section?.label ?? "Events"}
            </Link>
          </div>
          <UserMenu showName />
        </header>
        <main id="workspace-main" tabIndex={-1} className="mx-auto w-full max-w-[90rem] px-4 pt-6 pb-10 outline-none sm:px-7 sm:pt-8 lg:px-8 xl:px-10">
          {children}
        </main>
      </div>
    </div>
  )
}
