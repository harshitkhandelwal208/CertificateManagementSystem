import Link from "next/link"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { CircleAlert, ShieldCheck, ShieldX } from "lucide-react"
import { LogoMark } from "@/components/logo"
import { TamperProofCertificateViewer } from "@/components/verify/tamper-proof-certificate-viewer"
import { CredentialActions } from "@/components/credential/credential-actions"
import { formatDate } from "@/lib/format"
import { getVerificationUrl } from "@/lib/api"
import { getCertificateByPublicId } from "@/lib/server/certificates"
import type { VerificationResult } from "@/lib/types"

export const metadata: Metadata = {
  title: "Certificate verification | Clinically Evolve",
  robots: { index: false, follow: false },
}

async function fetchVerification(publicId: string): Promise<VerificationResult | null> {
  const response = await fetch(`${getVerificationUrl()}/api/verify/${encodeURIComponent(publicId)}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  }).catch(() => null)

  if (response?.ok) return await response.json() as VerificationResult
  if (response?.status === 404) return null

  const cert = await getCertificateByPublicId(publicId)
  if (!cert) return null
  return {
    publicId: cert.publicId,
    certificateNumber: cert.certificateNumber,
    participantName: cert.participantName,
    eventName: cert.eventName,
    status: cert.status === "Revoked" ? "Revoked" : "Verification unavailable",
    issuedAtUtc: cert.issuedAtUtc ?? null,
    revokedAtUtc: cert.revokedAtUtc ?? null,
    revocationReason: cert.revocationReason ?? null,
    signatureValid: false,
    fileSha256: cert.artifactSha256 ?? null,
  }
}

export default async function VerifyCertificatePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^[a-f0-9]{32}$/i.test(id)) notFound()
  const verification = await fetchVerification(id.toLowerCase())
  if (!verification) notFound()

  const isRevoked = verification.status === "Revoked"
  const isValid = verification.status === "Valid" && verification.signatureValid
  const status = isValid ? "Certificate verified" : isRevoked ? "Certificate revoked" : "Certificate could not be verified"
  const StatusIcon = isValid ? ShieldCheck : isRevoked ? ShieldX : CircleAlert

  return (
    <div className="print-portal staff-theme min-h-dvh bg-background text-foreground">
      <header className="print-hide border-b border-border bg-card">
        <div className="mx-auto flex min-h-17 max-w-5xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link href="/verify" className="flex items-center gap-2.5 rounded-md font-bold">
            <LogoMark decorative />
            <span className="text-sm sm:text-base">Clinically Evolve</span>
          </Link>
          <Link href="/verify" className="shrink-0 rounded-md px-2 py-2 text-sm font-semibold text-primary hover:underline">Verify another</Link>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-5 pb-12 pt-8 sm:px-8 sm:pt-12">
        <div className="print-hide">
          <h1 className="flex items-center gap-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
            <StatusIcon className={`size-7 shrink-0 ${isValid ? "text-success" : isRevoked ? "text-destructive" : "text-muted-foreground"}`} aria-hidden="true" />
            {status}
          </h1>
          {isRevoked ? (
            <p className="mt-3 max-w-2xl text-sm text-muted-foreground">
              The issuer revoked this certificate{verification.revokedAtUtc ? ` on ${formatDate(verification.revokedAtUtc)}` : ""}.
              {verification.revocationReason && <> {verification.revocationReason}</>}
            </p>
          ) : !isValid && (
            <p className="mt-3 max-w-2xl text-sm text-muted-foreground">
              {verification.status === "Verification unavailable" ? "The verification service is unavailable. Try again later." : "Contact Clinically Evolve if you believe this certificate should be valid."}
            </p>
          )}
        </div>
        <div className={`mt-6 grid items-start gap-6 ${isValid ? "lg:grid-cols-[minmax(0,1fr)_18rem]" : "max-w-xl"}`}>
          <aside className="print-hide rounded-xl border border-border bg-card p-5 lg:order-2" aria-label="Certificate details">
            <dl className="grid gap-4">
              <div><dt className="text-sm text-muted-foreground">Issued to</dt><dd className="mt-1 break-words text-lg font-bold">{verification.participantName}</dd></div>
              <div><dt className="text-sm text-muted-foreground">Event</dt><dd className="mt-1 break-words text-sm font-semibold">{verification.eventName}</dd></div>
              {verification.issuedAtUtc && <div><dt className="text-sm text-muted-foreground">Issue date</dt><dd className="mt-1 text-sm font-semibold">{formatDate(verification.issuedAtUtc)}</dd></div>}
              <div><dt className="text-sm text-muted-foreground">Certificate number</dt><dd className="mt-1 break-all text-sm font-semibold">{verification.certificateNumber}</dd></div>
            </dl>
            {isValid && (
              <div className="mt-5 grid gap-2 border-t border-border pt-5">
                <CredentialActions publicId={verification.publicId} eventName={verification.eventName} issuedAt={verification.issuedAtUtc} />
              </div>
            )}
          </aside>
          {isValid && (
            <div className="print-sheet min-w-0">
              <TamperProofCertificateViewer
                pdfUrl={`/api/certificates/${encodeURIComponent(verification.publicId)}/download`}
                participantName={verification.participantName}
              />
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
