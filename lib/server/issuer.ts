import { withIssuanceSlot } from './issuance-limit'
import { execFile } from "node:child_process"
import path from "node:path"
import os from "node:os"

import type { TemplateLayoutConfig } from "@/lib/template-layout"

export function getDllPath(): string {
  if (process.env.ENGINE_DLL_PATH && fs.existsSync(/*turbopackIgnore: true*/ process.env.ENGINE_DLL_PATH)) {
    return process.env.ENGINE_DLL_PATH
  }
  const candidates = [
    path.resolve("/app/engine/CertificateEngine.dll"),
    path.resolve(process.cwd(), "engine/CertificateEngine.dll"),
    path.resolve(process.cwd(), "src/CertificateEngine/bin/Release/net8.0/CertificateEngine.dll"),
    path.resolve(process.cwd(), "src/CertificateEngine/bin/Debug/net8.0/CertificateEngine.dll"),
  ]
  for (const candidate of candidates) {
    if (fs.existsSync(/*turbopackIgnore: true*/ candidate)) {
      return candidate
    }
  }
  return candidates[candidates.length - 1]
}

function getEngineCwd(): string {
  if (process.env.ENGINE_CWD && fs.existsSync(/*turbopackIgnore: true*/ process.env.ENGINE_CWD)) {
    return process.env.ENGINE_CWD
  }
  if (process.env.DATA_DIR && fs.existsSync(/*turbopackIgnore: true*/ process.env.DATA_DIR)) {
    return path.dirname(path.resolve(process.env.DATA_DIR))
  }
  return process.cwd()
}

function getDotnetCommand(): string {
  const localDotnet = path.join(process.env.DOTNET_ROOT || path.join(os.homedir(), ".dotnet"), "dotnet")
  return fs.existsSync(localDotnet) ? localDotnet : "dotnet"
}

export interface SingleIssueParams {
  fullName: string
  eventId?: string
  eventName?: string
  email?: string
  phone?: string
  templateId?: string
  layout?: TemplateLayoutConfig
  nameColor?: string
}

export interface SingleIssueResult {
  publicId: string
  certificateNumber: string
  verifyPath: string
  artifactPath: string
  artifactSha256: string
}

export interface BatchRecipient {
  name: string
  email?: string
  phone?: string
}

export interface BatchIssueParams {
  eventId?: string
  eventName?: string
  templateId?: string
  recipients: BatchRecipient[]
  layout?: TemplateLayoutConfig
  nameColor?: string
}

export interface BatchIssueResult {
  totalProcessed: number
  issuedCount: number
  results: Array<{
    publicId?: string
    certificateNumber?: string
    recipientName: string
    status: string
    verifyPath?: string
    error?: string
  }>
}

import fs from "node:fs"
import { getApiKey } from "@/lib/api"

function issueSingleCertificateImpl(params: SingleIssueParams): Promise<SingleIssueResult> {
  const engineUrl = process.env.ENGINE_URL
  const apiKey = getApiKey()

  if (engineUrl && engineUrl.startsWith("http")) {
    return (async () => {
        const res = await fetch(`${engineUrl.replace(/\/+$/, "")}/internal/demo/issue`, {
          method: "POST",
          signal: AbortSignal.timeout(300_000),
          headers: {
            "Content-Type": "application/json",
            "X-Api-Key": apiKey,
          },
          body: JSON.stringify(params),
        })
        if (!res.ok) {
          const errText = await res.text()
          let detail = errText
          try { detail = JSON.parse(errText).error || errText } catch {}
          throw new Error(detail || `Engine HTTP error ${res.status}`)
        }
        const data = await res.json()
        return {
          publicId: data.publicId,
          certificateNumber: data.certificateNumber,
          verifyPath: data.verifyPath,
          artifactPath: `certificates/${data.publicId}.pdf`,
          artifactSha256: "",
        } as SingleIssueResult
    })()
  }

  return executeIssuer<SingleIssueResult>("issue", params)
}

function issueBatchCertificatesImpl(params: BatchIssueParams): Promise<BatchIssueResult> {
  const engineUrl = process.env.ENGINE_URL
  const apiKey = getApiKey()

  if (engineUrl && engineUrl.startsWith("http")) {
    return (async () => {
        const res = await fetch(`${engineUrl.replace(/\/+$/, "")}/internal/issue/batch`, {
          method: "POST",
          signal: AbortSignal.timeout(300_000),
          headers: {
            "Content-Type": "application/json",
            "X-Api-Key": apiKey,
          },
          body: JSON.stringify(params),
        })
        if (!res.ok) {
          const errText = await res.text()
          let detail = errText
          try { detail = JSON.parse(errText).error || errText } catch {}
          throw new Error(detail || `Engine HTTP error ${res.status}`)
        }
        const rawResults = await res.json()
        const results = rawResults.map((r: any) => ({
          publicId: r.data?.publicId,
          certificateNumber: r.data?.certificateNumber,
          recipientName: r.name,
          status: r.success ? "Issued" : "Failed",
          verifyPath: r.data?.verifyPath,
          error: r.error,
        }))
        return {
          totalProcessed: params.recipients.length,
          issuedCount: results.filter((r: any) => r.status === "Issued").length,
          results,
        } as BatchIssueResult
    })()
  }

  return executeIssuer<BatchIssueResult>("issue-batch", params)
}

function executeIssuer<T>(command: "issue" | "issue-batch", params: SingleIssueParams | BatchIssueParams): Promise<T> {
  return new Promise((resolve, reject) => {
    const dllPath = getDllPath()
    if (!fs.existsSync(/*turbopackIgnore: true*/ dllPath)) {
      reject(new Error("Certificate engine is unavailable"))
      return
    }
    const child = execFile(getDotnetCommand(), [dllPath, command], {
      cwd: getEngineCwd(),
      timeout: command === "issue" ? 60_000 : 300_000,
    }, (error, stdout) => {
      if (error) {
        reject(new Error("Certificate engine did not complete"))
        return
      }
      try {
        resolve(JSON.parse(stdout.trim()) as T)
      } catch {
        reject(new Error("Could not read certificate engine output"))
      }
    })
    // Recipient details are passed on stdin, not in process arguments.
    child.stdin?.once("error", () => {})
    child.stdin?.end(JSON.stringify(params))
  })
}

export function issueSingleCertificate(params: SingleIssueParams): Promise<SingleIssueResult> {
  return withIssuanceSlot(() => issueSingleCertificateImpl(params))
}
export function issueBatchCertificates(params: BatchIssueParams): Promise<BatchIssueResult> {
  return withIssuanceSlot(() => issueBatchCertificatesImpl(params))
}
