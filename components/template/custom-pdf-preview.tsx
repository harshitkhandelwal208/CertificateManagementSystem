"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import {
  AlignCenter, AlignLeft, AlignRight, ArrowDown, ArrowLeft, ArrowRight, ArrowUp,
  Bold, FileText, LoaderCircle, Minus, Plus, RotateCcw,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { getCustomTemplate, saveCustomTemplate } from "@/lib/custom-template"
import { prepareTemplate } from "@/lib/prepare-template"
import { AVAILABLE_FONTS, COLOR_PRESETS, DEFAULT_TEMPLATE_LAYOUT, LAYOUT_PRESETS, type TemplateLayoutConfig } from "@/lib/template-layout"
import { cn } from "@/lib/utils"
import { loadPdfJs } from "@/lib/pdfjs-loader"
import { fitName, type Box } from "@/lib/name-fit"
import { readTemplateObstacles } from "@/lib/template-obstacles"

export function useCustomPdfTemplate(storageKey: string) {
  const [localTemplate, setLocalTemplate] = useState<{ blob: Blob; name: string } | null>(null)
  const [pdfUrl, setPdfUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    if (!storageKey) return
    setLoading(true)
    setLocalTemplate(null)
    getCustomTemplate(storageKey)
      .then((template) => { if (active) setLocalTemplate(template) })
      .catch(() => { if (active) setLocalTemplate(null) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [storageKey])

  useEffect(() => {
    const url = localTemplate ? URL.createObjectURL(localTemplate.blob) : null
    setPdfUrl(url)
    return () => { if (url) URL.revokeObjectURL(url) }
  }, [localTemplate])

  async function requireSuccess(response: Response) {
    if (!response.ok) {
      const data = await response.json().catch(() => null)
      throw new Error(data?.error || "Could not upload the template.")
    }
  }

  async function remember(pdfFile: File) {
    try {
      localStorage.removeItem(`certificate-layout:${storageKey}`)
      await saveCustomTemplate(storageKey, pdfFile)
    } catch {
      // The server copy remains available when local browser storage is blocked.
    }
    setLocalTemplate({ blob: pdfFile, name: pdfFile.name })
  }

  async function saveFile(file: File) {
    const prepared = await prepareTemplate(new Uint8Array(await file.arrayBuffer()), file.name)
    const formData = new FormData()
    formData.append("file", file, file.name)
    formData.append("templateKey", storageKey)
    const response = await fetch("/api/templates/upload", { method: "POST", body: formData })
    await requireSuccess(response)
    await remember(new File([new Uint8Array(prepared)], file.name, { type: "application/pdf" }))
  }

  async function useCoastalCare() {
    const response = await fetch("/api/templates/coastal-care", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ templateKey: storageKey }),
    })
    await requireSuccess(response)
    await remember(new File([await response.blob()], "Coastal Care 5.0.pdf", { type: "application/pdf" }))
  }

  return { pdfUrl, fileName: localTemplate?.name, loading, saveFile, useCoastalCare }
}

const alignmentOptions = [
  { value: "left", label: "Align left", icon: AlignLeft },
  { value: "center", label: "Align center", icon: AlignCenter },
  { value: "right", label: "Align right", icon: AlignRight },
] as const

const directions = [
  { x: -0.8, y: 0, label: "Nudge left", icon: ArrowLeft },
  { x: 0, y: -0.8, label: "Nudge up", icon: ArrowUp },
  { x: 0, y: 0.8, label: "Nudge down", icon: ArrowDown },
  { x: 0.8, y: 0, label: "Nudge right", icon: ArrowRight },
]

function position(value: number) {
  return Math.min(98, Math.max(2, Math.round(value * 10) / 10))
}

export function CustomPdfPreview({ storageKey, pdfUrl, fileName, onLayoutChange }: {
  storageKey: string
  pdfUrl: string
  fileName?: string
  onLayoutChange: (layout: TemplateLayoutConfig | null) => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const pointerMode = useRef<"move" | "tap" | null>(null)
  const layoutRef = useRef(DEFAULT_TEMPLATE_LAYOUT)
  const [layout, setLayout] = useState(DEFAULT_TEMPLATE_LAYOUT)
  const [layoutLoaded, setLayoutLoaded] = useState(false)
  const [dimensions, setDimensions] = useState({ width: 842, height: 595 })
  const [stageWidth, setStageWidth] = useState(0)
  const [renderStatus, setRenderStatus] = useState<"loading" | "ready" | "error">("loading")
  const [fontStatus, setFontStatus] = useState<"checking" | "ready" | "unavailable">("ready")
  const [dragging, setDragging] = useState(false)
  const [obstacles, setObstacles] = useState<Box[]>([])
  const [sampleName, setSampleName] = useState("")
  const [fontVersion, setFontVersion] = useState(0)
  const displayedName = sampleName.trim() || "Alex Morgan"
  const fontFamily = layout.fontFamily === "Times New Roman"
    ? '"Certificate Times New Roman", "Times New Roman", serif'
    : `"${layout.fontFamily}", ${AVAILABLE_FONTS.find((font) => font.id === layout.fontFamily)?.style ?? "sans-serif"}`

  useEffect(() => {
    let active = true
    document.fonts.load(`${layout.fontWeight} 20px ${fontFamily}`)
      .then(() => { if (active) setFontVersion((value) => value + 1) })
      .catch(() => {})
    return () => { active = false }
  }, [fontFamily, layout.fontWeight])

  const fit = useMemo(() => {
    void fontVersion
    if (renderStatus !== "ready") return null
    const context = document.createElement("canvas").getContext("2d")
    if (!context) return null
    return fitName({
      text: displayedName,
      maxFontPt: layout.fontSize,
      anchorX: dimensions.width * layout.xPercent / 100,
      anchorY: dimensions.height * layout.yPercent / 100,
      align: layout.textAlign,
      pageWidth: dimensions.width,
      pageHeight: dimensions.height,
      obstacles,
    }, (text, size) => {
      context.font = `${layout.fontWeight} ${size}px ${fontFamily}`
      return context.measureText(text).width
    })
  }, [dimensions, displayedName, fontFamily, fontVersion, layout, obstacles, renderStatus])

  useEffect(() => {
    const controller = new AbortController()
    let cached: TemplateLayoutConfig | undefined
    try {
      const data = localStorage.getItem(`certificate-layout:${storageKey}`)
      if (data) cached = JSON.parse(data) as TemplateLayoutConfig
    } catch {}
    fetch(`/api/templates/layout?templateKey=${encodeURIComponent(storageKey)}`, { signal: controller.signal })
      .then((response) => response.ok ? response.json() : DEFAULT_TEMPLATE_LAYOUT)
      .catch(() => DEFAULT_TEMPLATE_LAYOUT)
      .then((stored: TemplateLayoutConfig) => {
        if (controller.signal.aborted) return
        layoutRef.current = cached ?? stored
        setLayout(layoutRef.current)
        setLayoutLoaded(true)
      })
    return () => controller.abort()
  }, [storageKey])

  useEffect(() => {
    if (layout.fontFamily !== "Times New Roman") {
      setFontStatus("ready")
      return
    }
    const controller = new AbortController()
    setFontStatus("checking")
    fetch(`/api/templates/times-font?weight=${layout.fontWeight === "bold" ? "bold" : "regular"}`, { signal: controller.signal })
      .then((response) => { if (!controller.signal.aborted) setFontStatus(response.ok ? "ready" : "unavailable") })
      .catch(() => { if (!controller.signal.aborted) setFontStatus("unavailable") })
    return () => controller.abort()
  }, [layout.fontFamily, layout.fontWeight])

  useEffect(() => {
    onLayoutChange(layoutLoaded && fit && fontStatus === "ready" ? layout : null)
  }, [layoutLoaded, fit, fontStatus, layout, onLayoutChange])

  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    const observer = new ResizeObserver(([entry]) => setStageWidth(entry.contentRect.width))
    observer.observe(stage)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    let active = true
    let dispose: (() => void) | undefined
    setRenderStatus("loading")
    loadPdfJs().then(async (pdfjs) => {
      if (!active) return
      const task = pdfjs.getDocument({ url: pdfUrl, enableXfa: false })
      dispose = () => { void task.destroy().catch(() => {}) }
      const pdf = await task.promise
      const page = await pdf.getPage(1)
      const canvas = canvasRef.current
      if (!active || !canvas) return
      const { width, height } = page.getViewport({ scale: 1 })
      setDimensions({ width, height })
      const scale = Math.min(Math.max(1.5, window.devicePixelRatio || 1), 3500 / Math.max(width, height))
      const viewport = page.getViewport({ scale })
      canvas.width = viewport.width
      canvas.height = viewport.height
      const context = canvas.getContext("2d")
      if (!context) throw new Error("Canvas is unavailable")
      const [templateObstacles] = await Promise.all([
        readTemplateObstacles(page, pdfjs, width, height),
        page.render({ canvas, canvasContext: context, viewport }).promise,
      ])
      if (active) {
        setObstacles(templateObstacles)
        setRenderStatus("ready")
      }
    }).catch(() => { if (active) setRenderStatus("error") })

    return () => { active = false; dispose?.() }
  }, [pdfUrl])

  function update(changes: Partial<TemplateLayoutConfig>) {
    const next = { ...layoutRef.current, ...changes }
    layoutRef.current = next
    setLayout(next)
    try { localStorage.setItem(`certificate-layout:${storageKey}`, JSON.stringify(next)) } catch {}
  }

  function placeName(event: React.PointerEvent<HTMLDivElement>) {
    const bounds = event.currentTarget.getBoundingClientRect()
    update({
      xPercent: position((event.clientX - bounds.left) * 100 / bounds.width),
      yPercent: position((event.clientY - bounds.top) * 100 / bounds.height),
    })
  }

  const canvasScale = stageWidth / dimensions.width
  const anchor = { left: 0, center: -50, right: -100 }[layout.textAlign]

  return <div className="staff-editor">
    <section className="staff-panel min-w-0 overflow-hidden" aria-labelledby="preview-title">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3 sm:px-5">
        <h2 id="preview-title" className="text-sm font-extrabold">Certificate preview</h2>
        {fileName && <span className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-muted-foreground"><FileText className="size-3.5 shrink-0" aria-hidden="true" /><span className="max-w-48 truncate">{fileName}</span></span>}
      </div>
      <div className="bg-[#edf0f8] p-3 sm:p-5">
        <div ref={stageRef} style={{ aspectRatio: dimensions.width / dimensions.height }}
          className="relative mx-auto w-full max-w-3xl overflow-hidden rounded-md bg-white shadow-lg"
          onPointerDown={(event) => {
            if (renderStatus !== "ready" || !layoutLoaded || event.button !== 0) return
            const draggingName = (event.target as HTMLElement).closest("[data-preview-name]")
            pointerMode.current = event.pointerType === "touch" && !draggingName ? "tap" : "move"
            event.currentTarget.setPointerCapture(event.pointerId)
            if (pointerMode.current === "move") {
              setDragging(true)
              if (!draggingName) placeName(event)
            }
          }}
          onPointerMove={(event) => {
            if (pointerMode.current === "move" && event.currentTarget.hasPointerCapture(event.pointerId)) placeName(event)
          }}
          onPointerUp={(event) => { if (pointerMode.current === "tap") placeName(event) }}
          onLostPointerCapture={() => { pointerMode.current = null; setDragging(false) }}>
          <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 block size-full" aria-label="Uploaded certificate background" />
          {renderStatus === "loading" && <div role="status" className="absolute inset-0 grid place-content-center justify-items-center gap-2 text-xs font-semibold text-muted-foreground"><LoaderCircle className="size-5 animate-spin motion-reduce:animate-none" /> Loading preview…</div>}
          {renderStatus === "error" && <div role="alert" className="absolute inset-0 grid place-content-center px-4 text-center text-sm font-bold text-destructive">Preview unavailable. Try uploading the template again.</div>}
          {renderStatus === "ready" && <>
            {dragging && <div className="pointer-events-none absolute inset-x-0 border-t border-dashed border-primary/55" style={{ top: `${layout.yPercent}%` }} aria-hidden="true" />}
            <span data-preview-name className="absolute touch-none cursor-grab rounded px-0.5 whitespace-nowrap select-none hover:outline-1 hover:outline-primary/60 active:cursor-grabbing"
              style={{
                left: `${layout.xPercent}%`, top: `${layout.yPercent}%`, transform: `translate(${anchor}%, -50%)`,
                fontFamily, fontSize: `${(fit?.fontPt ?? 10) * canvasScale}px`, fontWeight: layout.fontWeight, color: layout.color,
                outline: fit ? undefined : "2px solid var(--destructive)",
              }}>{displayedName}</span>
            <div aria-hidden="true" className="pointer-events-none absolute bg-white" style={{
              left: `${(dimensions.width - 119) * canvasScale}px`, top: `${(dimensions.height - 119) * canvasScale}px`,
              width: `${Math.max(0, Math.min(75, dimensions.height - 130) + 8) * canvasScale}px`, padding: `${4 * canvasScale}px`,
            }}><img src="/certificate/qr-code.png" alt="" className="aspect-square w-full" /></div>
          </>}
        </div>
      </div>
      <p className="border-t border-border px-4 py-3 text-sm leading-relaxed text-muted-foreground sm:px-5">Tap the certificate or drag the sample name to move it. Use the arrows for small adjustments.</p>
      {layoutLoaded && renderStatus === "ready" && !fit && <p role="alert" className="px-4 pb-3 text-sm text-destructive">Move the name to open space or choose a shorter sample name.</p>}
    </section>
    <fieldset disabled={!layoutLoaded} className="staff-editor-tools staff-panel p-4">
      <h2 className="text-sm font-extrabold">Name placement</h2>
      <div className="mt-3 grid min-w-0 grid-cols-1 gap-3 min-[440px]:grid-cols-2">
        <label className="staff-editor-field min-w-0 text-sm font-bold">
          Sample name
          <input type="text" maxLength={200} value={sampleName} placeholder="Alex Morgan" onChange={(event) => setSampleName(event.target.value)}
            className="mt-1 block min-h-10 w-full rounded-md border border-input bg-card px-2 text-base font-medium" />
        </label>
        <label className="staff-editor-field min-w-0 text-xs font-bold">
          Font
          <select aria-label="Font family" className="mt-1 block min-h-10 w-full rounded-md border border-input bg-card px-2 text-base font-medium sm:text-xs"
            value={layout.fontFamily} onChange={(event) => update({ fontFamily: event.target.value })}>
            {AVAILABLE_FONTS.map((font) => <option key={font.id} value={font.id}>{font.id}</option>)}
          </select>
        </label>
        <div className="staff-editor-field flex min-w-0 flex-wrap items-center gap-1" aria-label="Font size and weight" role="group">
          <Button type="button" variant="outline" size="icon-sm" aria-label="Decrease font size" disabled={layout.fontSize <= 14} onClick={() => update({ fontSize: Math.max(14, layout.fontSize - 2) })}><Minus /></Button>
          <output className="min-w-11 text-center text-xs font-bold tabular-nums">{layout.fontSize} pt</output>
          <Button type="button" variant="outline" size="icon-sm" aria-label="Increase font size" disabled={layout.fontSize >= 72} onClick={() => update({ fontSize: Math.min(72, layout.fontSize + 2) })}><Plus /></Button>
          <Button type="button" variant={layout.fontWeight === "bold" ? "secondary" : "outline"} size="icon-sm" aria-label="Bold" aria-pressed={layout.fontWeight === "bold"} onClick={() => update({ fontWeight: layout.fontWeight === "bold" ? "normal" : "bold" })}><Bold /></Button>
        </div>
        {fontStatus === "unavailable" && <p role="alert" className="staff-editor-field text-xs leading-relaxed text-destructive">Times New Roman is unavailable on this server. Choose another font to continue.</p>}
        <div className="staff-editor-field flex flex-wrap gap-1" aria-label="Text alignment" role="group">
          {alignmentOptions.map(({ value, label, icon: Icon }) => <Button key={value} type="button" size="icon-sm" variant={layout.textAlign === value ? "secondary" : "outline"}
            aria-label={label} aria-pressed={layout.textAlign === value} onClick={() => update({ textAlign: value })}><Icon /></Button>)}
        </div>
        <div className="staff-editor-field flex min-w-0 flex-wrap items-center gap-1.5" aria-label="Text color" role="group">
          {COLOR_PRESETS.map(({ name, hex }) => <button type="button" key={hex} aria-label={name} aria-pressed={layout.color === hex}
            onClick={() => update({ color: hex })} className={cn("staff-color-chip grid size-8 place-items-center rounded-full", layout.color === hex && "ring-1 ring-primary")}
            ><span aria-hidden="true" className="size-4 rounded-full border border-black/20" style={{ backgroundColor: hex }} /></button>)}
          <input type="color" aria-label="Custom text color" value={layout.color} onChange={(event) => update({ color: event.target.value })}
            className="size-8 rounded-md border border-input bg-card p-1" />
        </div>
        <label className="staff-editor-field min-w-0 text-xs font-bold">
          Placement preset
          <select defaultValue="" className="mt-1 block min-h-10 w-full min-w-0 rounded-md border border-input bg-card px-2 text-base font-medium sm:text-xs" onChange={(event) => {
            const preset = LAYOUT_PRESETS.find(({ name }) => name === event.target.value)
            if (preset) update(preset.layout)
            event.target.value = ""
          }}>
            <option value="" disabled>Choose a preset</option>
            {LAYOUT_PRESETS.map(({ name }) => <option key={name}>{name}</option>)}
          </select>
        </label>
        <div className="staff-editor-field flex flex-wrap items-center gap-1" aria-label="Adjust name position" role="group">
          {directions.map(({ x, y, label, icon: Icon }) => <Button key={label} type="button" variant="outline" size="icon-sm" aria-label={label} onClick={() =>
            update({ xPercent: position(layoutRef.current.xPercent + x), yPercent: position(layoutRef.current.yPercent + y) })
          }><Icon /></Button>)}
        </div>
        <Button type="button" variant="ghost" className="staff-editor-field justify-start text-xs" onClick={() => update(DEFAULT_TEMPLATE_LAYOUT)}><RotateCcw data-icon="inline-start" /> Reset placement</Button>
      </div>
    </fieldset>
  </div>
}
