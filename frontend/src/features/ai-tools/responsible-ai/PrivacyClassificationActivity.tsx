import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select } from "@/components/ui/select"

interface PrivacyItem {
  id: string
  item_label: string
}

export function PrivacyClassificationActivity({
  items,
  submitting,
  onSubmit,
}: {
  items: PrivacyItem[]
  submitting: boolean
  onSubmit: (payload: Record<string, unknown>) => void
}) {
  const [classifications, setClassifications] = useState<Record<string, string>>(() =>
    Object.fromEntries(items.map((it) => [it.id, "public"]))
  )
  const [shareDecisions, setShareDecisions] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(items.map((it) => [it.id, true]))
  )

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Classify Data Sensitivity &amp; Sharing Safety</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        {items.map((it) => (
          <div key={it.id} className="grid gap-2 rounded border bg-slate-50 p-3 sm:grid-cols-3 sm:items-center">
            <p className="font-medium text-slate-900">{it.item_label}</p>
            <Select
              aria-label={`Privacy category for ${it.id}`}
              value={classifications[it.id] ?? "public"}
              onChange={(e) => setClassifications((prev) => ({ ...prev, [it.id]: e.target.value }))}
              options={[
                { label: "Public information", value: "public" },
                { label: "Business-confidential", value: "business_confidential" },
                { label: "Personal information (PII)", value: "personal" },
                { label: "Highly sensitive credentials", value: "highly_sensitive_credentials" },
              ]}
            />
            <Select
              aria-label={`Safe to share ${it.id}`}
              value={String(shareDecisions[it.id] ?? true)}
              onChange={(e) => setShareDecisions((prev) => ({ ...prev, [it.id]: e.target.value === "true" }))}
              options={[
                { label: "Safe to share with AI", value: "true" },
                { label: "Do NOT share with unapproved AI", value: "false" },
              ]}
            />
          </div>
        ))}
        <Button
          type="button"
          size="sm"
          disabled={submitting}
          onClick={() => onSubmit({ classifications, share_decisions: shareDecisions })}
        >
          {submitting ? "Checking..." : "Submit Privacy Classifications"}
        </Button>
      </CardContent>
    </Card>
  )
}
