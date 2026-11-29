// Mirrors src/CertificateEngine/Certificates/NameFitter.cs so the live preview shrinks and
// blocks the recipient name the same way the issued PDF does. All geometry is in PDF points
// with a top-left origin.

export interface Box {
  left: number
  top: number
  right: number
  bottom: number
}

export type NameAlignment = "left" | "center" | "right"

export const NAME_FIT_CLEARANCE_PT = 4
export const NAME_LINE_HEIGHT_FACTOR = 1.2
export const NAME_MIN_FONT_PT = 10
const NAME_FIT_STEP_PT = 0.5

/** Usable page area: keeps the name inside a 24pt margin. */
export function pageBounds(pageWidth: number, pageHeight: number): Box {
  return { left: 24, top: 24, right: pageWidth - 24, bottom: pageHeight - 24 }
}

/** Verification QR code and caption, drawn on every certificate. */
export function qrZone(pageWidth: number, pageHeight: number): Box {
  return { left: pageWidth - 125, top: pageHeight - 125, right: pageWidth, bottom: pageHeight }
}

export interface NameFitInput {
  text: string
  fontFamily: string
  bold: boolean
  maxFontPt: number
  anchorX: number
  anchorY: number
  align: NameAlignment
  pageWidth: number
  pageHeight: number
  obstacles: Box[]
}

export interface NameFitResult {
  fontPt: number
  /** Horizontal span the text may occupy, from the anchor side of the free space. */
  spanLeft: number
  spanRight: number
}

/**
 * Largest font size (down to NAME_MIN_FONT_PT) at which the name fits in the free horizontal
 * space around its anchor, avoiding every obstacle. Returns null when nothing fits.
 *
 * `measureWidthPt(text, fontPt)` must return the rendered width of the text in points.
 */
export function fitName(
  input: NameFitInput,
  measureWidthPt: (text: string, fontPt: number) => number
): NameFitResult | null {
  const bounds = pageBounds(input.pageWidth, input.pageHeight)
  const obstacles = [...input.obstacles, qrZone(input.pageWidth, input.pageHeight)]

  for (let size = input.maxFontPt; size >= NAME_MIN_FONT_PT - 1e-9; size -= NAME_FIT_STEP_PT) {
    const lineHeight = size * NAME_LINE_HEIGHT_FACTOR
    const top = input.anchorY - lineHeight / 2
    const bottom = input.anchorY + lineHeight / 2
    const span = freeSpan(input.anchorX, top, bottom, bounds, obstacles)
    if (!span) continue

    const available =
      input.align === "left"
        ? span.right - input.anchorX
        : input.align === "right"
          ? input.anchorX - span.left
          : 2 * Math.min(input.anchorX - span.left, span.right - input.anchorX)

    if (measureWidthPt(input.text, size) <= available) {
      return { fontPt: size, spanLeft: span.left, spanRight: span.right }
    }
  }
  return null
}

function freeSpan(anchorX: number, top: number, bottom: number, bounds: Box, obstacles: Box[]) {
  if (anchorX < bounds.left || anchorX > bounds.right) return null
  let left = bounds.left
  let right = bounds.right
  for (const o of obstacles) {
    if (o.bottom + NAME_FIT_CLEARANCE_PT <= top || o.top - NAME_FIT_CLEARANCE_PT >= bottom) continue
    if (o.right <= anchorX) left = Math.max(left, o.right + NAME_FIT_CLEARANCE_PT)
    else if (o.left >= anchorX) right = Math.min(right, o.left - NAME_FIT_CLEARANCE_PT)
    else return null
  }
  return { left, right }
}
