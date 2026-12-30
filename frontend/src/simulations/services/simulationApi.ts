import { apiClient } from "@/services/apiClient"
import type { SimulationDetail, SimulationExecution, SimulationCompare } from "../types"

/** Generic engine endpoints (/simulators/engine/*). Legacy Google Ads endpoints are separate. */
export const simulationApi = {
  list: () => apiClient.listSimulations(),
  detail: (slug: string) => apiClient.getSimulation(slug),
  start: (slug: string) => apiClient.startSimulation(slug),
  executeDirect: (slug: string, inputs: Record<string, unknown>) =>
    apiClient.executeSimulationDirect(slug, inputs),
  execute: (executionId: string, inputs?: Record<string, unknown>) =>
    apiClient.executeSimulation(executionId, inputs),
  saveInputs: (executionId: string, inputs: Record<string, unknown>) =>
    apiClient.saveSimulationInputs(executionId, inputs),
  history: (slug: string) => apiClient.getSimulationHistory(slug),
  compare: (slug: string) => apiClient.compareSimulations(slug),
  submit: (executionId: string) => apiClient.submitSimulation(executionId),
}

export type { SimulationDetail, SimulationExecution, SimulationCompare }
