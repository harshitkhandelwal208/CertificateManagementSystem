import Link from "next/link"
import Image from "next/image"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { CircleAlert, ShieldX } from "lucide-react"
import { Footer } from "@/components/footer"
import { LogoMark } from "@/components/logo"
import { DitherShader } from "@/components/ui/dither-shader"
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
  const StatusIcon = isRevoked ? ShieldX : CircleAlert

  return (
    <div className="print-portal staff-theme bg-neutral-950 text-foreground print:bg-white">
      <div className="relative isolate flex min-h-dvh flex-col print:min-h-0">
        <div aria-hidden="true" className="print-hide pointer-events-none absolute inset-0 -z-10 opacity-30">
          <DitherShader
            src="/images/dither-bg.jpg"
            gridSize={3}
            ditherMode="bayer"
            colorMode="grayscale"
            primaryColor="#000000"
            secondaryColor="#ffffff"
            invert={false}
            animated
            animationSpeed={0.012}
            threshold={0.5}
          />
        </div>
        <header className="print-hide border-b border-white/15 bg-neutral-950/65 text-white">
          <div className="mx-auto flex min-h-17 max-w-5xl items-center justify-between gap-4 px-5 sm:px-8">
            <Link href="/verify" className="flex items-center gap-2.5 rounded-md font-bold">
              <LogoMark decorative />
              <span className="text-sm sm:text-base">Clinically Evolve Foundation</span>
            </Link>
            <Link href="/verify" className="shrink-0 rounded-md px-2 py-2 text-sm font-semibold hover:underline">Verify another</Link>
          </div>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-5 pb-8 pt-8 sm:px-8 sm:pt-12">
          <div className="print-hide text-white">
            <h1 className="flex items-center gap-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
              {isValid ? (
                <Image src="/images/verified-shield.png" alt="" width={44} height={44} className="size-11 shrink-0" />
              ) : (
                <StatusIcon className={`size-7 shrink-0 ${isRevoked ? "text-red-300" : "text-neutral-300"}`} aria-hidden="true" />
              )}
              {status}
            </h1>
            {isRevoked ? (
              <p className="mt-3 max-w-2xl text-sm text-neutral-200">
                The issuer revoked this certificate{verification.revokedAtUtc ? ` on ${formatDate(verification.revokedAtUtc)}` : ""}.
                {verification.revocationReason && <> {verification.revocationReason}</>}
              </p>
            ) : !isValid && (
              <p className="mt-3 max-w-2xl text-sm text-neutral-200">
                {verification.status === "Verification unavailable" ? "The verification service is unavailable. Try again later." : "Contact Clinically Evolve if you believe this certificate should be valid."}
              </p>
            )}
          </div>
          <div className={`mt-6 grid items-start gap-6 ${isValid ? "mx-auto max-w-4xl" : "max-w-xl"}`}>
            {isValid && (
              <div className="print-sheet mx-auto w-full max-w-2xl min-w-0 lg:mx-0">
                <TamperProofCertificateViewer
                  pdfUrl={`/api/certificates/${encodeURIComponent(verification.publicId)}/download`}
                  participantName={verification.participantName}
                />
              </div>
            )}
            <aside className="print-hide rounded-xl border border-border bg-card p-5 sm:p-6" aria-label="Certificate details">
              <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div><dt className="text-sm text-muted-foreground">Issued to</dt><dd className="mt-1 break-words text-lg font-bold">{verification.participantName}</dd></div>
                <div><dt className="text-sm text-muted-foreground">Event</dt><dd className="mt-1 break-words text-sm font-semibold">{verification.eventName}</dd></div>
                {verification.issuedAtUtc && <div><dt className="text-sm text-muted-foreground">Issue date</dt><dd className="mt-1 text-sm font-semibold">{formatDate(verification.issuedAtUtc)}</dd></div>}
                <div><dt className="text-sm text-muted-foreground">Certificate number</dt><dd className="mt-1 break-all text-sm font-semibold">{verification.certificateNumber}</dd></div>
              </dl>
              {isValid && (
                <div className="mt-5 grid gap-2 border-t border-border pt-5 md:grid-cols-3">
                  <CredentialActions publicId={verification.publicId} eventName={verification.eventName} issuedAt={verification.issuedAtUtc} />
                </div>
              )}
            </aside>
          </div>
        </main>
      </div>
      <Footer className="print-hide mt-3 border-white/15 bg-neutral-950 text-neutral-200" />
    </div>
  )
}
