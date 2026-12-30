import { Select } from "@/components/ui/select"
import type { ComparisonCriterion } from "@/types/aiTools"

export function EvaluationCriterionCard({
  criterion,
  outputLabel,
  value,
  disabled,
  onChange,
}: {
  criterion: ComparisonCriterion
  outputLabel: string
  value: number
  disabled?: boolean
  onChange: (score: number) => void
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded border bg-white p-2.5 text-xs">
      <div className="flex-1">
        <p className="font-semibold text-slate-900">{criterion.label}</p>
        <p className="text-slate-600">{criterion.question}</p>
        <p className="text-[11px] text-slate-400">{criterion.explanation}</p>
      </div>
      <div className="w-24 shrink-0">
        <Select
          aria-label={`${outputLabel} ${criterion.label} rating`}
          value={String(value)}
          disabled={disabled}
          onChange={(e) => onChange(Number(e.target.value))}
          options={[
            { label: "1 - Poor", value: "1" },
            { label: "2 - Weak", value: "2" },
            { label: "3 - Fair", value: "3" },
            { label: "4 - Good", value: "4" },
            { label: "5 - Strong", value: "5" },
          ]}
        />
      </div>
    </div>
  )
}
