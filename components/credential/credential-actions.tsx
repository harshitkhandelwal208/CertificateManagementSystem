"use client"

import { useState, useEffect } from "react"
import { Check, Copy, Download } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { LinkedinIcon } from "@/components/linkedin-icon"

interface CredentialActionsProps {
  publicId: string
  eventName: string
  issuedAt: string | null
}

async function downloadCertificate(publicId: string) {
  try {
    const res = await fetch(`/api/certificates/${encodeURIComponent(publicId)}/download`)
    if (!res.ok) {
      throw new Error("The issued PDF is unavailable.")
    }
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `certificate-${publicId.slice(0, 8)}.pdf`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    toast.success("Certificate downloaded")
  } catch {
    toast.error("Certificate download failed", { description: "The issued PDF is unavailable. Please try again later." })
  }
}

export function CredentialActions({
  publicId,
  eventName,
  issuedAt,
}: CredentialActionsProps) {
  const [copied, setCopied] = useState(false)
  const [verifyUrl, setVerifyUrl] = useState("")

  useEffect(() => {
    setVerifyUrl(`${window.location.origin}/verify/${publicId}`)
  }, [publicId])

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(verifyUrl)
      setCopied(true)
      toast.success("Verification link copied")
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error("Couldn't copy the link", { description: "Copy it from your browser's address bar." })
    }
  }

  const issueDate = issuedAt ? new Date(issuedAt) : new Date()
  const linkedInUrl =
    "https://www.linkedin.com/profile/edit/?trk=certificate_add_url" +
    `&name=${encodeURIComponent(eventName)}` +
    `&organizationName=${encodeURIComponent("Clinically Evolve Foundation")}` +
    `&issueYear=${issueDate.getFullYear()}` +
    `&issueMonth=${issueDate.getMonth() + 1}` +
    (verifyUrl ? `&certUrl=${encodeURIComponent(verifyUrl)}` : "")

  return (
    <>
      <Button
        className="w-full justify-start min-h-11 px-3.5 text-sm font-semibold"
        onClick={() => downloadCertificate(publicId)}
      >
        <Download data-icon="inline-start" className="size-4" />
        Download certificate
      </Button>
      <Button
        variant="outline"
        className="w-full justify-start min-h-11 px-3.5 text-sm font-semibold"
        render={<a href={linkedInUrl} target="_blank" rel="noopener noreferrer" />}
      >
        <LinkedinIcon className="size-4 text-[#0a66c2]" data-icon="inline-start" />
        Add to LinkedIn profile
      </Button>
      <Button
        variant="outline"
        className="w-full justify-start min-h-11 px-3.5 text-sm font-semibold"
        onClick={copyLink}
      >
        {copied ? (
          <Check data-icon="inline-start" className="size-4 text-success" />
        ) : (
          <Copy data-icon="inline-start" className="size-4 text-muted-foreground" />
        )}
        <span className={copied ? "text-success font-medium" : ""}>
          {copied ? "Link Copied" : "Copy verification link"}
        </span>
      </Button>
    </>
  )
}
