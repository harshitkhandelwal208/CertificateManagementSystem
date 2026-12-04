import { Check } from "lucide-react"
import { cn } from "@/lib/utils"

export function Stepper({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="mb-5 grid max-w-2xl auto-cols-fr grid-flow-col gap-1.5 sm:mb-6 sm:gap-3" aria-label="Workflow progress">
      {steps.map((label, index) => {
        const step = index + 1
        const done = step < current
        const active = step === current
        return (
          <li key={label} aria-current={active ? "step" : undefined} className={cn(
            "flex min-w-0 flex-col items-start gap-1.5 rounded-lg border px-2 py-2 text-[11px] leading-tight font-bold sm:flex-row sm:items-center sm:gap-2 sm:px-3 sm:py-2.5 sm:text-xs",
            active ? "border-primary/25 bg-accent text-primary" : "border-border bg-card text-muted-foreground",
          )}>
            <span aria-hidden="true" className={cn("grid size-5 shrink-0 place-items-center rounded-full text-[10px]", active ? "bg-primary text-white" : done ? "bg-success/10 text-success" : "bg-muted")}>
              {done ? <Check className="size-3" /> : step}
            </span>
            <span>{label}{done && <span className="sr-only"> completed</span>}</span>
          </li>
        )
      })}
    </ol>
  )
}

export const newEventSteps = ["Event details", "Upload template", "Review design"]
export const replaceTemplateSteps = ["Upload template", "Review design"]
