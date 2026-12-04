import { LogoMark } from "@/components/logo"

export function AuthShell({ title, description, children, footer }: {
  title: string
  description: string
  children: React.ReactNode
  footer?: React.ReactNode
}) {
  return (
    <main className="staff-auth staff-theme grid min-h-dvh md:grid-cols-[minmax(0,1fr)_minmax(0,.9fr)]">
      <div className="flex min-w-0 flex-col px-5 pt-6 pb-8 sm:px-10 lg:px-14 xl:px-20">
        <div className="flex items-center gap-3">
          <LogoMark decorative className="size-10 shadow-none" />
          <div><p className="text-sm font-extrabold tracking-tight">Clinically Evolve</p><p className="mt-0.5 text-xs font-semibold text-muted-foreground">NGO workspace</p></div>
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-9 sm:py-14">
          <div className="mb-6">
            <h1 className="staff-page-title">{title}</h1>
            <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground sm:text-base">{description}</p>
          </div>
          {children}
          {footer && <div className="mt-6 border-t border-border pt-4">{footer}</div>}
        </div>
      </div>
      <div aria-hidden="true" className="staff-artwork mx-5 mb-5 min-h-36 rounded-2xl sm:mx-10 md:my-4 md:mr-4 md:ml-0 md:min-h-0 md:rounded-3xl lg:my-5 lg:mr-5" />
    </main>
  )
}
