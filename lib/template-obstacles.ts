import type { Box } from "./name-fit"

interface PdfTextItem {
  str?: string
  transform?: number[]
  width?: number
  height?: number
}

type Matrix = [number, number, number, number, number, number]

/** Applies matrix `m` after `ctm` (PDF row-vector convention). */
function multiplyMatrix(m: number[], ctm: Matrix): Matrix {
  const [a, b, c, d, e, f] = m
  return [
    a * ctm[0] + b * ctm[2],
    a * ctm[1] + b * ctm[3],
    c * ctm[0] + d * ctm[2],
    c * ctm[1] + d * ctm[3],
    e * ctm[0] + f * ctm[2] + ctm[4],
    e * ctm[1] + f * ctm[3] + ctm[5],
  ]
}

/** Images covering at least this share of the page are background art, not content. Matches the engine. */
const BACKGROUND_IMAGE_AREA_RATIO = 0.5

/**
 * Template text and images as top-left point rectangles, so the preview keeps the name clear of the
 * same content the server avoids. Background images (half the page or more) are skipped, as on the
 * server. Vector art and repeated images are not included.
 */
export async function readTemplateObstacles(
  page: {
    getTextContent(): Promise<{ items: unknown[] }>
    getOperatorList(): Promise<{ fnArray: number[]; argsArray: unknown[][] }>
  },
  pdfjs: { OPS: Record<string, number> },
  pageWidth: number,
  pageHeight: number
): Promise<Box[]> {
  const boxes: Box[] = []

  const content = await page.getTextContent()
  for (const item of content.items as PdfTextItem[]) {
    if (!item.str?.trim() || !item.transform) continue
    const [, , , d, e, f] = item.transform
    const height = Math.abs(d) || item.height || 0
    const width = item.width ?? 0
    boxes.push({ left: e, right: e + width, top: pageHeight - (f + height), bottom: pageHeight - f })
  }

  const { OPS } = pdfjs
  const ops = await page.getOperatorList()
  const stack: Matrix[] = []
  let ctm: Matrix = [1, 0, 0, 1, 0, 0]
  ops.fnArray.forEach((fn, index) => {
    const args = ops.argsArray[index] as unknown[]
    if (fn === OPS.save) {
      stack.push(ctm)
    } else if (fn === OPS.restore) {
      ctm = stack.pop() ?? [1, 0, 0, 1, 0, 0]
    } else if (fn === OPS.transform) {
      ctm = multiplyMatrix(args as number[], ctm)
    } else if (fn === OPS.paintFormXObjectBegin) {
      stack.push(ctm)
      if (Array.isArray(args?.[0])) ctm = multiplyMatrix(args[0] as number[], ctm)
    } else if (fn === OPS.paintFormXObjectEnd) {
      ctm = stack.pop() ?? [1, 0, 0, 1, 0, 0]
    } else if (
      fn === OPS.paintImageXObject ||
      fn === OPS.paintInlineImageXObject ||
      fn === OPS.paintImageMaskXObject
    ) {
      // The image occupies the unit square in user space; transform its corners to page space.
      const corners = [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ].map(([x, y]) => [x * ctm[0] + y * ctm[2] + ctm[4], x * ctm[1] + y * ctm[3] + ctm[5]])
      const xs = corners.map((c) => c[0])
      const ys = corners.map((c) => c[1])
      const left = Math.min(...xs)
      const right = Math.max(...xs)
      const bottomUp = Math.min(...ys)
      const topUp = Math.max(...ys)
      const area = (right - left) * (topUp - bottomUp)
      if (area <= 0 || area >= BACKGROUND_IMAGE_AREA_RATIO * pageWidth * pageHeight) return
      boxes.push({ left, right, top: pageHeight - topUp, bottom: pageHeight - bottomUp })
    }
  })

  return boxes
}
