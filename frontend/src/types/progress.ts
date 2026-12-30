export interface ModuleSummary {
  module_number: number
  title: string
  phase_number: number
  phase_title: string
  status: "locked" | "unlocked" | "in_progress" | "submitted" | "mastered"
  display_label: "Completed" | "In progress" | "Available next" | "Not yet started" | "Locked"
  is_unlocked: boolean
  is_completed: boolean
  current_step: string
  completed_steps: string[]
  attempt_count: number
}

export interface ProgressOverview {
  enrollment_id: string
  course_title: string
  enrollment_status: "active" | "completed"
  current_module_number: number
  current_phase_number: number
  current_phase_title: string
  current_module_title: string
  current_step: string
  completed_modules_count: number
  total_modules_count: number
  completion_percentage: number
  modules: ModuleSummary[]
}

export interface LearningStepItem {
  order_index: number
  step_type: string
  label: string
  status: "not_started" | "in_progress" | "completed"
  display_label: string
  activity_state: Record<string, unknown>
  completed_at: string | null
}

export interface AssessmentAttemptItem {
  attempt_id: string
  attempt_number: number
  status: string
  started_at: string
  submitted_at: string | null
  result: {
    final_score: number
    passed: boolean
    critical_failure: boolean
    feedback_summary: string
    evaluated_at: string
  } | null
}

export interface ModuleDetail {
  module_number: number
  title: string
  phase_number: number
  phase_title: string
  status: string
  is_read_only: boolean
  current_step: string
  completed_steps: string[]
  attempt_count: number
  passing_score: number
  steps: LearningStepItem[]
  attempts: AssessmentAttemptItem[]
  simulations?: import("@/simulations/types").SimulationDetail[]
}

export interface AssessmentSubmitResponse {
  attempt_id: string
  attempt_number: number
  final_score: number
  passed: boolean
  critical_failure: boolean
  feedback_summary: string
}
