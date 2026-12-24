"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { ScanLine, Search, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { LogoMark } from "@/components/logo"

export default function VerifySearchPage() {
  const router = useRouter()
  const [certificate, setCertificate] = useState("")
  const [error, setError] = useState("")

  function handleSearch(event: React.FormEvent) {
    event.preventDefault()
    let id = certificate.trim()
    if (/^https?:\/\//i.test(id)) {
      try {
        id = /^\/verify\/([^/]+)\/?$/.exec(new URL(id).pathname)?.[1] ?? ""
      } catch {
        id = ""
      }
    }
    if (!/^[a-f0-9]{32}$/i.test(id)) {
      setError("Enter the full certificate ID or paste the verification link.")
      return
    }
    router.push(`/verify/${id.toLowerCase()}`)
  }

  return (
    <div className="staff-theme flex min-h-dvh flex-col bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex min-h-17 max-w-5xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link href="/verify" className="flex items-center gap-2.5 rounded-md font-bold">
            <LogoMark decorative />
            <span className="text-sm sm:text-base">Clinically Evolve Foundation</span>
          </Link>
          <Link href="/login" className="shrink-0 rounded-md px-2 py-2 text-sm font-semibold text-primary hover:underline">Staff sign-in</Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-14 sm:px-8 sm:py-20">
        <section className="max-w-xl" aria-labelledby="verify-heading">
          <ShieldCheck className="mb-5 size-9 text-primary" aria-hidden="true" />
          <h1 id="verify-heading" className="text-4xl font-extrabold tracking-tight sm:text-5xl">Verify a certificate</h1>
          <p className="mt-4 max-w-lg text-base leading-relaxed text-muted-foreground">
            Check who a Clinically Evolve certificate was issued to, which event it belongs to, and whether it is valid.
          </p>
          <form onSubmit={handleSearch} className="mt-7">
            <label htmlFor="certificate-lookup" className="text-sm font-bold">Certificate ID or verification link</label>
            <div className="mt-2 flex flex-col items-stretch gap-2 sm:flex-row">
              <Input id="certificate-lookup" className="min-h-11 min-w-0 bg-card" value={certificate}
                autoCapitalize="none" spellCheck={false} maxLength={600} required
                aria-invalid={Boolean(error)} aria-describedby={error ? "lookup-error" : undefined}
                onChange={(event) => { setCertificate(event.target.value); setError("") }} />
              <Button type="submit" className="min-h-11 shrink-0 px-5" disabled={!certificate.trim()}>
                <Search data-icon="inline-start" /> Verify certificate
              </Button>
            </div>
            {error && <p id="lookup-error" role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
          </form>
          <p className="mt-7 flex items-start gap-2.5 border-t border-border pt-5 text-sm leading-relaxed text-muted-foreground">
            <ScanLine className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            You can also scan the QR code on the certificate to open its verification page.
          </p>
        </section>
      </main>
    </div>
  )
}
