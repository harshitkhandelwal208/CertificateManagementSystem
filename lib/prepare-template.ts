import { PDFArray, PDFDict, PDFDocument, PDFName, PDFRawStream } from "pdf-lib"

export const MAX_TEMPLATE_BYTES = 10 * 1024 * 1024

const activePdfKeys = new Set(["AA", "OpenAction", "JavaScript", "JS", "XFA", "RichMediaContent", "EmbeddedFiles", "EF"])
const activePdfActions = new Set(["JavaScript", "Launch", "SubmitForm", "ImportData", "Rendition"])

function assertStaticPdf(pdf: PDFDocument) {
  const pageCount = pdf.getPageCount()
  if (pageCount < 1 || pageCount > 20) throw new Error("Use a PDF with 1 to 20 pages.")
  const pending = pdf.context.enumerateIndirectObjects().map(([, object]) => object)
  const inspected = new Set()
  while (pending.length) {
    const object = pending.pop()
    if (!object || inspected.has(object)) continue
    inspected.add(object)
    if (object instanceof PDFRawStream) pending.push(object.dict)
    if (object instanceof PDFArray) pending.push(...object.asArray())
    if (!(object instanceof PDFDict)) continue
    for (const [key, value] of object.entries()) {
      const name = key.decodeText()
      const action = name === "S" ? pdf.context.lookup(value) : undefined
      if (activePdfKeys.has(name) || (action instanceof PDFName && activePdfActions.has(action.decodeText()))) {
        throw new Error("Export the certificate as a static PDF or image and try again.")
      }
      pending.push(value)
    }
  }
}

/** Validate an uploaded certificate background or convert an image to PDF. */
export async function prepareTemplate(bytes: Uint8Array, fileName: string): Promise<Uint8Array> {
  if (bytes.length === 0 || bytes.length > MAX_TEMPLATE_BYTES) throw new Error("File must be between 1 byte and 10 MB.")
  const name = fileName.toLowerCase()
  const isPdf = name.endsWith(".pdf") && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46
  const isPng = name.endsWith(".png") && [137, 80, 78, 71, 13, 10, 26, 10].every((value, i) => bytes[i] === value)
  const isJpeg = /\.(jpg|jpeg)$/.test(name) && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  if (!isPdf && !isPng && !isJpeg) throw new Error("Upload a valid PDF, PNG, JPG, or JPEG file.")
  if (isPdf) {
    const pdf = await PDFDocument.load(bytes)
    assertStaticPdf(pdf)
    return bytes
  }
  // Read PNG dimensions before decoding compressed image data.
  if (isPng) {
    if (bytes.byteLength < 24) throw new Error("Invalid PNG.")
    const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    validateImageSize(header.getUint32(16), header.getUint32(20))
  }
  const pdf = await PDFDocument.create()
  const image = isPng ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes)
  validateImageSize(image.width, image.height)
  const page = pdf.addPage([image.width, image.height])
  page.drawImage(image, { x: 0, y: 0, width: image.width, height: image.height })
  const prepared = await pdf.save()
  if (prepared.byteLength > MAX_TEMPLATE_BYTES) throw new Error("Use a smaller image.")
  return prepared
}

function validateImageSize(width: number, height: number) {
  if (width < 1 || height < 1 || width > 10000 || height > 10000 || width * height > 20_000_000) {
    throw new Error("Use an image up to 20 megapixels with each side under 10,001 pixels.")
  }
}
