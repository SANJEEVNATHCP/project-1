import { AlertTriangle, ShieldAlert } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export function ToolLimitationPanel({
  limitations,
  appropriateSituations,
  humanReviewSituations,
}: {
  limitations: string[]
  appropriateSituations: string[]
  humanReviewSituations: string[]
}) {
  return (
    <Card className="border-amber-200 bg-amber-50/40">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-sm text-amber-950">
          <AlertTriangle className="h-4 w-4 text-amber-600" />
          Limitations &amp; Human Review Requirements
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        <div>
          <p className="font-semibold text-slate-800">Key Limitations</p>
          <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-700">
            {limitations.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded border bg-white p-2.5">
            <p className="font-semibold text-emerald-800">Appropriate Situations</p>
            <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-700">
              {appropriateSituations.map((s, idx) => (
                <li key={idx}>{s}</li>
              ))}
            </ul>
          </div>
          <div className="rounded border bg-white p-2.5">
            <p className="font-semibold text-red-800">When Human Review Is Necessary</p>
            <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-700">
              {humanReviewSituations.map((s, idx) => (
                <li key={idx}>{s}</li>
              ))}
            </ul>
          </div>
        </div>
        <Alert variant="warning" title="Human Accountability">
          <span className="flex items-center gap-1.5 text-xs">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
            AI tools assist marketers; humans must verify accuracy, privacy, and compliance before publishing.
          </span>
        </Alert>
      </CardContent>
    </Card>
  )
}
