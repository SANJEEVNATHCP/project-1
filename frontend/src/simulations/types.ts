export type SimulationStatus =
  | "not_started" | "ready" | "in_progress" | "processing" | "completed" | "failed" | "submitted"

export interface SimulationDetail {
  id: string
  simulation_id: string
  slug: string
  name: string
  description: string
  phase_id: number
  phase_number: number
  module_id: string
  module_number: number
  module_title: string
  simulation_type: string
  engine_key: string
  learning_objectives: string[]
  instructions: { steps?: string[]; fictional_note?: string }
  input_config: { fields?: string[]; defaults?: Record<string, unknown> }
  output_config: { sections?: string[] }
  evaluation_criteria: Record<string, unknown>
  version: number
  status: string
  is_accessible: boolean
  history?: SimulationExecution[]
  // Prompt 25 registry fields
  category?: string
  required_inputs?: string[]
  expected_outputs?: string[]
  prerequisites?: number[]
  completion_requirements?: string
  evaluation_method?: string
  implementation_status?: "planned" | "in_development" | "ready_for_testing" | "tested" | "published"
  is_playable?: boolean
  entry_point?: string
  is_main?: boolean
  engine_registered?: boolean
}

export interface BusinessScenarioInfo {
  slug: string
  business_name: string
  industry?: string
  business_type?: string
  category?: string
  description?: string
  products_services?: string[]
  target_audience?: Record<string, unknown>
  objectives?: string[]
  challenges?: string[]
  available_budget?: number | null
  existing_channels?: string[]
  competitors?: { name: string; note?: string }[]
  difficulty?: string
  module_number?: number | null
  phase_number?: number | null
  version?: number
  status?: string
}

export interface ScenarioDatasetInfo {
  slug: string
  name: string
  module_number: number
  version: number
  status: string
  record_count: number
  records: Record<string, unknown>[]
  intended_use?: string
}

export interface SimulationCatalogue {
  counts: { registered: number; main: number; supporting: number; tested_or_published: number; ready_for_testing: number; planned_or_in_development: number }
  simulations: SimulationDetail[]
}

export interface SimulationExecution {
  id: string
  simulation_id: string
  module_number: number
  run_number: number
  status: SimulationStatus
  simulation_version: number
  input_snapshot: Record<string, unknown>
  output_snapshot: Record<string, unknown>
  validation_errors: { field: string; message: string }[]
  error_message: string
  score: number | null
  passed: boolean | null
  evaluation: Record<string, unknown>
  started_at: string
  completed_at: string | null
  submitted_at: string | null
  created_at: string
}

export interface SimulationCompare {
  simulation_id: string
  from_run: number
  to_run: number
  numeric_diff: Record<string, { from: number | null; to: number | null; delta: number | null }>
}
