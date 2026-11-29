"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { ArrowUpRight, Award, CalendarDays, ShieldCheck } from "lucide-react"
import { LogoMark } from "@/components/logo"
import { UserMenu } from "@/components/dashboard/user-menu"
import { cn } from "@/lib/utils"

const sections = [
  { href: "/events", label: "Events", icon: CalendarDays },
  { href: "/certificates", label: "Certificates", icon: Award },
  { href: "/verify", label: "Public verification", icon: ShieldCheck },
]

export function AppShell({ children, action }: {
  children: React.ReactNode
  action?: React.ReactNode
}) {
  const pathname = usePathname()
  const section = sections.find(({ href }) => pathname === href || pathname?.startsWith(href + "/"))

  return (
    <div className="workspace min-h-dvh lg:grid lg:grid-cols-[14.5rem_minmax(0,1fr)]">
      <a href="#workspace-main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-card focus:p-3">Skip to content</a>
      <aside className="workspace-sidebar flex flex-col border-b lg:sticky lg:top-0 lg:h-dvh lg:border-r lg:border-b-0">
        <div className="flex min-h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:mt-3 lg:px-5">
          <Link href="/events" className="flex items-center gap-3 rounded-md">
            <LogoMark className="size-9 border-white/10 shadow-none" decorative />
            <span className="leading-tight">
              <span className="block text-sm font-bold text-white">Clinically Evolve</span>
              <span className="mt-1 block text-xs text-[#a7abc0]">Credentials workspace</span>
            </span>
          </Link>
          <div className="lg:hidden"><UserMenu /></div>
        </div>
        <nav aria-label="Workspace" className="grid grid-cols-3 gap-1 px-2 pb-2 sm:px-5 lg:mt-10 lg:flex lg:flex-1 lg:flex-col lg:gap-2 lg:px-3 lg:pb-5">
          {sections.map(({ href, label, icon: Icon }) => {
            const active = section?.href === href
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? (pathname === href ? "page" : "location") : undefined}
                className={cn(
                  "workspace-nav-link flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-1.5 py-2 text-center text-[11px] font-semibold sm:px-2 sm:text-sm lg:justify-start lg:gap-3 lg:px-3 lg:text-left",
                  href === "/verify" && "lg:mt-auto",
                  active && "workspace-nav-active",
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                {label}
                {href === "/verify" && <ArrowUpRight className="ml-auto hidden size-3.5 lg:block" aria-hidden="true" />}
              </Link>
            )
          })}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className={cn("items-center justify-between gap-3 border-b border-border bg-card px-4 sm:px-7 lg:flex lg:min-h-16 lg:px-9", action ? "flex min-h-14" : "hidden")}>
          <Link href={section?.href ?? "/events"} className="rounded-sm text-sm font-semibold text-muted-foreground hover:text-foreground">
            {section?.label ?? "Workspace"}
          </Link>
          <div className="flex items-center gap-3 lg:gap-5">
            {action}
            <div className="hidden lg:block"><UserMenu /></div>
          </div>
        </header>
        <main id="workspace-main" tabIndex={-1} className="mx-auto w-full max-w-[90rem] flex-1 px-4 py-6 outline-none sm:px-7 sm:py-8 lg:px-9 lg:py-9">
          {children}
        </main>
      </div>
    </div>
  )
}
