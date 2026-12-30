import { useEffect, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { apiClient } from "@/services/apiClient"
import type { BusinessScenarioInfo } from "../types"

/** Assigned scenario for the current module (Prompt 27 §7): shown inside the
 *  simulation/module — never a separate selection screen. Silent if locked. */
export function ScenarioPanel({ moduleNumber }: { moduleNumber: number }) {
  const [scenario, setScenario] = useState<BusinessScenarioInfo | null>(null)

  useEffect(() => {
    apiClient.getModuleScenarios(moduleNumber)
      .then((r) => setScenario(r.scenarios[0] ?? null))
      .catch(() => setScenario(null))
  }, [moduleNumber])

  if (!scenario) return null
  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Business scenario: {scenario.business_name}</CardTitle></CardHeader>
      <CardContent className="space-y-2 text-sm text-slate-600">
        {scenario.description && <p>{scenario.description}</p>}
        <dl className="grid gap-1 md:grid-cols-2">
          {scenario.products_services && scenario.products_services.length > 0 && (
            <div><dt className="font-medium text-slate-800">Products/services</dt><dd>{scenario.products_services.join(" · ")}</dd></div>)}
          {scenario.objectives && scenario.objectives.length > 0 && (
            <div><dt className="font-medium text-slate-800">Objectives</dt><dd>{scenario.objectives.join(" · ")}</dd></div>)}
          {scenario.challenges && scenario.challenges.length > 0 && (
            <div><dt className="font-medium text-slate-800">Challenges</dt><dd>{scenario.challenges.join(" · ")}</dd></div>)}
          {scenario.available_budget != null && (
            <div><dt className="font-medium text-slate-800">Scenario budget</dt><dd>₹{scenario.available_budget.toLocaleString("en-IN")}</dd></div>)}
        </dl>
        <p className="text-xs text-slate-400">Fictional educational scenario — values are invented for learning, not real benchmarks.</p>
      </CardContent>
    </Card>
  )
}
