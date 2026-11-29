"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowRight, ArrowUpRight, Eye, EyeOff, LoaderCircle, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { AuthShell } from "@/components/auth/auth-shell"
import { login } from "@/lib/auth"

export default function LoginPage() {
  const [submitting, setSubmitting] = useState(false)
  const [visible, setVisible] = useState(false)
  const [error, setError] = useState("")

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) return
    const fields = new FormData(event.currentTarget)
    const email = String(fields.get("email") ?? "").trim()
    const password = String(fields.get("password") ?? "")
    setError("")
    setSubmitting(true)
    try {
      await login(email, password)
      window.location.assign("/events")
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not sign in. Try again.")
      setSubmitting(false)
    }
  }

  return (
    <AuthShell title="Sign in to your workspace" description="Manage events and issue certificates for Clinically Evolve."
      footer={<Link href="/verify" className="inline-flex min-h-10 flex-wrap items-center gap-2 rounded-md text-sm font-bold text-primary hover:underline">
        <ShieldCheck className="size-4" aria-hidden="true" /> Verify a certificate <ArrowUpRight className="size-4" aria-hidden="true" />
      </Link>}>
      <form className="space-y-4" onSubmit={handleSubmit}>
        <div>
          <label htmlFor="staff-email" className="text-sm font-extrabold">Staff email</label>
          <Input id="staff-email" name="email" type="email" autoComplete="username" placeholder="name@example.org" required disabled={submitting} className="mt-1.5 bg-card" />
        </div>
        <div>
          <label htmlFor="staff-password" className="text-sm font-extrabold">Password</label>
          <div className="relative mt-1.5">
            <Input id="staff-password" name="password" type={visible ? "text" : "password"} required autoComplete="current-password" disabled={submitting} className="bg-card pr-12" />
            <button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? "Hide password" : "Show password"} className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-md text-muted-foreground hover:text-primary">
              {visible ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
            </button>
          </div>
        </div>
        {error && <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm font-semibold text-destructive">{error}</p>}
        <Button type="submit" className="w-full" disabled={submitting}>
          {submitting ? <><LoaderCircle data-icon="inline-start" className="animate-spin motion-reduce:animate-none" /> Signing in…</> : <>Sign in <ArrowRight data-icon="inline-end" /></>}
        </Button>
      </form>
    </AuthShell>
  )
}
