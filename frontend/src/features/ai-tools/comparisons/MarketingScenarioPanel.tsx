import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import type { ComparisonScenarioDetail } from "@/types/aiTools"

export function MarketingScenarioPanel({ scenario }: { scenario: ComparisonScenarioDetail }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{scenario.title}</CardTitle>
        <CardDescription className="text-xs">{scenario.scenario_context}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 text-xs text-slate-700">
        <div className="rounded border bg-slate-50 p-3">
          <p><strong>Selected Task:</strong> {scenario.task_description}</p>
          <p className="mt-1"><strong>Common Input Prompt (shared across all outputs):</strong> &ldquo;{scenario.common_prompt}&rdquo;</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <p className="font-semibold text-slate-900">Supplied Fictional Source Information</p>
            <ul className="mt-1 list-disc pl-4">
              {scenario.supplied_facts.map((f, i) => <li key={i}>{f}</li>)}
            </ul>
          </div>
          <div>
            <p className="font-semibold text-slate-900">Learning Objectives</p>
            <ul className="mt-1 list-disc pl-4">
              {scenario.learning_objectives.map((o, i) => <li key={i}>{o}</li>)}
            </ul>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
