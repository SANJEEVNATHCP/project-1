import { useEffect, useState } from "react"
import { useAuth } from "@/app/AuthContext"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { apiClient } from "@/services/apiClient"
import type { SimulationCatalogue } from "../types"

/** Administrator-only catalogue (Prompt 25). Students get no admin controls;
 *  the backend also enforces this (403), the UI guard is defence-in-depth. */
export function AdminSimulationCataloguePage() {
  const { user } = useAuth()
  const [catalogue, setCatalogue] = useState<SimulationCatalogue | null>(null)
  const [error, setError] = useState<string | null>(null)

  const isAdmin = user?.role === "admin" || user?.role === "instructor"

  useEffect(() => {
    if (!isAdmin) return
    apiClient.getSimulationCatalogue()
      .then(setCatalogue)
      .catch((e) => setError(e instanceof Error ? e.message : "Could not load catalogue."))
  }, [isAdmin])

  if (!isAdmin) {
    return <div className="p-6"><p className="text-sm text-slate-500">Administrator access required.</p></div>
  }

  return (
    <div className="space-y-4 p-6">
      <h1 className="text-2xl font-bold">Simulation Catalogue</h1>
      {error && <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {catalogue && (
        <p className="text-sm text-slate-600">
          {catalogue.counts.registered} registered ({catalogue.counts.main} main, {catalogue.counts.supporting} supporting) ·{" "}
          {catalogue.counts.tested_or_published} tested/published (playable) ·{" "}
          {catalogue.counts.ready_for_testing} ready for testing ·{" "}
          {catalogue.counts.planned_or_in_development} planned/in development
        </p>
      )}
      <div className="grid gap-3 md:grid-cols-2">
        {(catalogue?.simulations ?? []).map((s) => (
          <Card key={s.slug}>
            <CardHeader>
              <CardTitle className="text-base">{s.name}</CardTitle>
              <p className="text-xs text-slate-500">Module {String(s.module_number).padStart(2, "0")} · Phase {s.phase_number} · {s.category} · engine: {s.engine_key}</p>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              <Badge variant="secondary">{(s.implementation_status ?? "planned").replace(/_/g, " ")}</Badge>
              <Badge>{s.is_playable ? "Playable" : "Not playable"}</Badge>
              <Badge variant="secondary">{s.is_main ? "Main" : "Supporting"}</Badge>
              <span className="text-xs text-slate-400">{s.slug}</span>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
