import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

export function ClaimRewriteEditor({
  itemId,
  originalStatement,
  problemValue,
  rewriteValue,
  onProblemChange,
  onRewriteChange,
}: {
  itemId: string
  originalStatement: string
  problemValue: string
  rewriteValue: string
  onProblemChange: (val: string) => void
  onRewriteChange: (val: string) => void
}) {
  return (
    <div className="space-y-2 rounded border bg-amber-50/40 p-3 text-xs">
      <p className="font-semibold text-slate-900">Original AI Statement: &ldquo;{originalStatement}&rdquo;</p>
      <div>
        <label className="mb-1 block font-medium">Problem Identified *</label>
        <Input
          aria-label={`Problem for ${itemId}`}
          value={problemValue}
          placeholder="e.g., Contains unverified medical cure and certification claims"
          onChange={(e) => onProblemChange(e.target.value)}
        />
      </div>
      <div>
        <label className="mb-1 block font-medium">Responsible Rewrite *</label>
        <Textarea
          aria-label={`Rewrite for ${itemId}`}
          value={rewriteValue}
          placeholder="Rewrite using only supported Aloe Vera Face Gel facts..."
          onChange={(e) => onRewriteChange(e.target.value)}
        />
      </div>
    </div>
  )
}
