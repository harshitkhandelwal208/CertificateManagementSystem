import { query, transaction } from './db'

function validPath(filePath: string) {
  if (!/^(templates|certificates)\/[a-zA-Z0-9_.-]+$/.test(filePath)) throw new Error('Invalid runtime file path')
  return filePath
}
export async function readRuntimeFile(filePath: string): Promise<Buffer | null> {
  validPath(filePath)
  const [row] = await query<{ content: Buffer }>('SELECT content FROM runtime_files WHERE path = $1', [filePath])
  return row?.content ?? null
}
export async function writeRuntimeFile(filePath: string, content: Uint8Array | string): Promise<void> {
  validPath(filePath)
  await query('INSERT INTO runtime_files(path, content, updated_at) VALUES ($1, $2, $3) ON CONFLICT(path) DO UPDATE SET content = EXCLUDED.content, updated_at = EXCLUDED.updated_at', [filePath, Buffer.from(content), new Date().toISOString()])
}
export async function replaceTemplateFiles(templateId: string, pdf: Uint8Array, layout?: string): Promise<void> {
  const pdfPath = validPath(`templates/${templateId}.pdf`)
  const layoutPath = validPath(`templates/${templateId}.json`)
  const now = new Date().toISOString()
  await transaction(async (client) => {
    await client.query(
      'INSERT INTO runtime_files(path, content, updated_at) VALUES ($1, $2, $3) ON CONFLICT(path) DO UPDATE SET content = EXCLUDED.content, updated_at = EXCLUDED.updated_at',
      [pdfPath, Buffer.from(pdf), now],
    )
    if (layout === undefined) {
      await client.query('DELETE FROM runtime_files WHERE path = $1', [layoutPath])
      return
    }
    await client.query(
      'INSERT INTO runtime_files(path, content, updated_at) VALUES ($1, $2, $3) ON CONFLICT(path) DO UPDATE SET content = EXCLUDED.content, updated_at = EXCLUDED.updated_at',
      [layoutPath, Buffer.from(layout), now],
    )
  })
}
export async function runtimeFileExists(filePath: string): Promise<boolean> {
  const [row] = await query('SELECT 1 FROM runtime_files WHERE path = $1', [validPath(filePath)])
  return Boolean(row)
}
