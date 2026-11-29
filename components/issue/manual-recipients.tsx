"use client"

import { useEffect, useId, useState } from "react"
import { Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

interface Recipient {
  id: string
  name: string
  email: string
}

const validAddress = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function ManualRecipients({ onChange }: { onChange: (valid: boolean, recipients: Recipient[]) => void }) {
  const group = useId()
  const [recipients, setRecipients] = useState<Recipient[]>([{ id: `${group}-first`, name: "", email: "" }])

  useEffect(() => {
    const filled = recipients.filter(({ name, email }) => name.trim() || email.trim())
    const valid = filled.length > 0 && filled.every(({ name, email }) => name.trim() && (!email.trim() || validAddress.test(email.trim())))
    onChange(valid, filled)
  }, [onChange, recipients])

  function update(id: string, field: "name" | "email", value: string) {
    setRecipients((rows) => rows.map((row) => row.id === id ? { ...row, [field]: value } : row))
  }

  return <div>
    <div className="divide-y divide-border">
      {recipients.map((recipient, index) => (
        <div key={recipient.id} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-end gap-x-2 gap-y-3 py-3 first:pt-0 min-[560px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
          <label className="col-span-2 min-w-0 text-xs font-bold text-foreground min-[560px]:col-span-1">
            Name <span className="sr-only">for recipient {index + 1}</span>
            <Input autoComplete="off" maxLength={200} className="mt-1 bg-card" placeholder="e.g. Alex Morgan" value={recipient.name} onChange={(event) => update(recipient.id, "name", event.target.value)} />
          </label>
          <label className="min-w-0 text-xs font-bold text-foreground">
            Email <span className="font-medium text-muted-foreground">(optional)</span><span className="sr-only"> for recipient {index + 1}</span>
            <Input type="email" autoComplete="off" maxLength={254} className="mt-1 bg-card" placeholder="name@example.org" value={recipient.email} onChange={(event) => update(recipient.id, "email", event.target.value)} />
          </label>
          <Button type="button" variant="outline" size="icon" disabled={recipients.length === 1} onClick={() => setRecipients((rows) => rows.filter((row) => row.id !== recipient.id))}
            aria-label={`Remove recipient ${index + 1}`} className="size-11 px-0"><Trash2 /></Button>
        </div>
      ))}
    </div>
    <Button type="button" variant="outline" onClick={() => setRecipients((rows) => [...rows, { id: crypto.randomUUID(), name: "", email: "" }])}>
      <Plus data-icon="inline-start" /> Add recipient
    </Button>
  </div>
}
