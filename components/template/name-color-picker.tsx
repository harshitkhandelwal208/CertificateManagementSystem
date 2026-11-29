"use client"

import { COLOR_PRESETS } from "@/lib/template-layout"
import { cn } from "@/lib/utils"

/** Matches the name colour the default PDF used before this control existed. */
export const DEFAULT_NAME_COLOR = "#483D8B"

/** Reads a colour from a URL parameter, falling back to the default when it is missing or not a 6-digit hex. */
export function parseNameColor(raw: string | null | undefined): string {
  return raw && /^#[0-9a-fA-F]{6}$/.test(raw) ? raw : DEFAULT_NAME_COLOR
}

interface NameColorPickerProps {
  value: string
  onChange: (hex: string) => void
}

export function NameColorPicker({ value, onChange }: NameColorPickerProps) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
      <div>
        <p className="text-sm font-medium text-foreground">Name colour</p>
        <p className="mt-0.5 text-xs text-muted-foreground">Colour of the recipient name on issued certificates.</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {COLOR_PRESETS.map((preset) => (
          <button
            key={preset.hex}
            type="button"
            onClick={() => onChange(preset.hex)}
            aria-label={`Name colour: ${preset.name}`}
            aria-pressed={value.toLowerCase() === preset.hex.toLowerCase()}
            title={preset.name}
            className={cn(
              "size-7 rounded-full border border-black/20 transition-transform hover:scale-110",
              value.toLowerCase() === preset.hex.toLowerCase() && "ring-2 ring-primary ring-offset-2 ring-offset-card"
            )}
            style={{ backgroundColor: preset.hex }}
          />
        ))}
        <label className="ml-1 flex items-center gap-2 text-xs text-muted-foreground">
          Custom
          <input
            type="color"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            aria-label="Custom name colour"
            className="size-7 cursor-pointer rounded border-0 bg-transparent p-0"
          />
        </label>
      </div>
    </div>
  )
}
