import { FileSpreadsheet } from "lucide-react"
import { Button } from "@/components/ui/button"

export function GoogleSheetsPanel({ onUploadCsv }: { onUploadCsv: () => void }) {
  return (
    <div className="rounded-xl border border-border bg-muted/40 p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-card text-success">
          <FileSpreadsheet className="size-5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-sm font-semibold">Import a Google Sheets roster</h2>
          <p className="mt-1 max-w-md text-sm leading-relaxed text-muted-foreground">
            In Google Sheets, choose File → Download → Comma-separated values (.csv). Upload the exported sheet to review recipients before issuing.
          </p>
          <Button type="button" variant="outline" className="mt-3" onClick={onUploadCsv}>Go to CSV upload</Button>
        </div>
      </div>
    </div>
  )
}
