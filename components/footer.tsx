import Link from "next/link"
import { ExternalLink } from "lucide-react"
import { cn } from "@/lib/utils"

export function Footer({ className }: { className?: string }) {
  const currentYear = new Date().getFullYear()

  return (
    <footer className={cn("mt-auto border-t border-border/60 bg-card/30 py-6 text-xs text-muted-foreground", className)}>
      <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-3 px-5 sm:flex-row sm:px-8">
        <div className="flex items-center gap-2">
          <img src="/logo.png" alt="" className="size-4 shrink-0 rounded-xs bg-white/10 object-contain" />
          <span>Clinically Evolve &bull; Credential Operations Platform &bull; &copy; {currentYear}</span>
        </div>
        <div className="flex items-center gap-4">
          <Link
            href="/verify"
            className="inline-flex items-center gap-1 rounded-sm hover:underline"
          >
            Public Verification Portal
            <ExternalLink className="size-3" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </footer>
  )
}
