import { useCallback, useEffect, useState } from "react"
import { ApiError } from "@/services/apiClient"
import { simulationApi } from "../services/simulationApi"
import type { SimulationDetail, SimulationExecution } from "../types"

/** Loads a simulation + history; exposes run (creates-or-reruns) and submit actions. */
export function useSimulation(slug: string) {
  const [simulation, setSimulation] = useState<SimulationDetail | null>(null)
  const [history, setHistory] = useState<SimulationExecution[]>([])
  const [latest, setLatest] = useState<SimulationExecution | null>(null)
  const [isRunning, setIsRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refreshHistory = useCallback(async () => {
    try {
      const { executions } = await simulationApi.history(slug)
      setHistory(executions)
      setLatest(executions.find((e) => e.status === "completed" || e.status === "submitted") ?? null)
    } catch { /* detail load surfaces errors */ }
  }, [slug])

  useEffect(() => {
    simulationApi.detail(slug)
      .then((d) => { setSimulation(d); setHistory(d.history ?? []) })
      .catch((e) => setError(e instanceof ApiError ? e.message : "Could not load simulation."))
  }, [slug])

  const run = useCallback(async (inputs: Record<string, unknown>) => {
    setIsRunning(true); setError(null)
    try {
      const result = await simulationApi.executeDirect(slug, inputs)
      setLatest(result); await refreshHistory(); return result
    } catch (e) {
      // 422 responses carry the failed execution record — show its messages.
      if (e instanceof ApiError && e.data && typeof e.data === "object" && "validation_errors" in e.data) {
        const errs = e.data.validation_errors as { field: string; message: string }[]
        setError(errs.map((x) => `${x.field}: ${x.message}`).join(" · ") || "Simulation failed.")
      } else {
        setError(e instanceof ApiError ? e.message : "Simulation failed.")
      }
      await refreshHistory(); return null
    } finally { setIsRunning(false) }
  }, [slug, refreshHistory])

  const submit = useCallback(async () => {
    if (!latest) return null
    const updated = await simulationApi.submit(latest.id)
    setLatest(updated); await refreshHistory(); return updated
  }, [latest, refreshHistory])

  return { simulation, history, latest, isRunning, error, run, submit, refreshHistory }
}
