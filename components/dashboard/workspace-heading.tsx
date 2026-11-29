import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { cn } from "@/lib/utils"

export function WorkspaceHeading({ title, description, action, children }: {
  title: string
  description?: React.ReactNode
  action?: React.ReactNode
  children?: React.ReactNode
}) {
  return (
    <header className="mb-6 sm:mb-8">
      {children}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="staff-page-title">{title}</h1>
          {description && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">{description}</p>}
        </div>
        {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
      </div>
    </header>
  )
}

export function WorkspaceBack({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href} className="mb-3 inline-flex min-h-10 items-center gap-2 rounded-md text-sm font-semibold text-muted-foreground hover:text-primary">
    <ArrowLeft className="size-4" aria-hidden="true" />{children}
  </Link>
}

export function WorkspaceState({ title, description, icon, children, className }: {
  title: string
  description?: string
  icon: React.ReactNode
  children?: React.ReactNode
  className?: string
}) {
  return <div className={cn("flex min-h-44 flex-col items-center justify-center px-4 py-7 text-center sm:px-8", className)}>
    <div className="mb-3 grid size-11 shrink-0 place-items-center rounded-xl bg-accent text-primary [&_svg]:size-5" aria-hidden="true">{icon}</div>
    <p className="text-sm font-extrabold">{title}</p>
    {description && <p className="mt-1 max-w-sm text-sm leading-relaxed text-muted-foreground">{description}</p>}
    {children && <div className="mt-4">{children}</div>}
  </div>
}
