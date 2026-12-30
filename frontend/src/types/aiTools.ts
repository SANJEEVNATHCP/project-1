export interface AIToolProviderStatus {
  active_mode: "demo" | "live"
  live_available: boolean
  label: string
}

export interface AIToolCatalogueItem {
  id: string
  category_id: string
  category_name: string
  category_slug: string
  name: string
  description: string
  main_purpose: string
  capabilities: string[]
  typical_applications: string[]
  strengths: string[]
  limitations: string[]
  example_use_case: string
  privacy_considerations: string
  integration_status: "example" | "demo" | "live_configured"
  integration_status_label: string
}

export interface AIToolGuidedExample {
  request_prompt: string
  purpose: string
  sample_response: string
  demonstrates: string
  weaknesses: string[]
  reflection_prompt: string
}

export interface AIToolCategoryItem {
  id: string
  slug: string
  order_index: number
  name: string
  introduction: string
  what_it_does: string
  how_marketers_use_it: string
  common_applications: string[]
  capabilities: string[]
  strengths: string[]
  limitations: string[]
  appropriate_situations: string[]
  human_review_situations: string[]
  guided_example: AIToolGuidedExample
  tools?: AIToolCatalogueItem[]
}

export interface AIToolExploreResponse {
  is_demo_output: boolean
  mode: "demo" | "live"
  disclaimer: string
  category_id: string
  category_name: string
  prompt_text: string
  response_text: string
  demonstrates: string
  weaknesses: string[]
  reflection_prompt: string
}

export interface StudentAIToolReflectionData {
  id?: string
  category_id?: string
  category_name?: string
  what_category_does: string
  marketing_task: string
  important_limitation: string
  human_review_situation: string
  updated_at?: string
}

export interface AIToolsWorkspaceProgress {
  total_categories: number
  categories_opened_count: number
  tools_explored_count: number
  interactions_completed_count: number
  reflections_submitted_count: number
  completion_percent: number
  opened_category_ids: string[]
  interaction_completed_category_ids: string[]
  reflected_category_ids: string[]
}

export interface ComparisonCriterion {
  key: string
  label: string
  question: string
  explanation: string
}

export interface ComparisonOutputItem {
  id: string
  label: string
  order_index: number
  content_text: string
  is_simulated: boolean
  disclaimer: string
  educational_notes: string
  strengths: string[]
  weaknesses: string[]
}

export interface ClaimStatementItem {
  id: string
  text: string
  expected_category: "supported" | "needs_verification" | "do_not_publish"
  explanation: string
}

export interface ComparisonScenarioSummary {
  id: string
  slug: string
  order_index: number
  title: string
  task_description: string
  outputs_count: number
  student_status: string
}

export interface ComparisonScenarioDetail {
  id: string
  slug: string
  order_index: number
  title: string
  learning_objectives: string[]
  scenario_context: string
  task_description: string
  common_prompt: string
  supplied_facts: string[]
  focus_criteria: string[]
  claim_verification: {
    statements: ClaimStatementItem[]
    required_additional_info: string
  }
  outputs: ComparisonOutputItem[]
}

export interface StudentComparisonSubmissionData {
  id: string
  status: "opened" | "evaluated" | "verified" | "submitted"
  ratings: Record<string, Record<string, number>>
  evidence_comments: Record<string, string>
  calculated_scores: Record<
    string,
    {
      label: string
      average_score: number
      max_score: number
      rated_criteria_count: number
      criterion_scores: Record<string, number>
      missing_criteria: string[]
      note: string
    }
  >
  claim_verification: {
    classifications?: Record<string, string>
    additional_info_needed?: string
    results?: {
      id: string
      text: string
      student_choice: string
      expected_category: string
      is_correct: boolean
      explanation: string
    }[]
    correct_count?: number
    total_statements?: number
    feedback_summary?: string
  }
  final_selection: {
    selected_output_id?: string
    selected_output_label?: string
    selection_reason?: string
    identified_weakness?: string
    required_changes?: string
    human_verification_needed?: boolean
  }
  feedback: {
    selected_output_label?: string
    average_scores?: Record<string, number>
    strengths_and_weaknesses?: { label: string; strengths: string[]; weaknesses: string[] }[]
    unsupported_claims_identified?: string[]
    missing_evaluation_criteria?: string[]
    human_judgement_explanation?: string
  }
  submitted_at: string | null
}

export interface ComparisonProgressData {
  total_scenarios: number
  scenarios_opened_count: number
  evaluations_completed_count: number
  verifications_completed_count: number
  decisions_submitted_count: number
  completion_percent: number
}

export interface ResponsibleAIProgressData {
  total_challenges: number
  challenges_opened_count: number
  challenges_completed_count: number
  total_score: number
  max_possible_score: number
  attempts_count: number
  individual_scores: Record<string, number>
  final_review_completed: boolean
}

export interface ResponsibleAIChallengeSummary {
  id: string
  slug: string
  order_index: number
  title: string
  challenge_type:
    | "statement_classification"
    | "claim_review"
    | "bias_identification"
    | "privacy_classification"
    | "copyright_scenarios"
    | "final_review_checklist"
  max_points: number
  status: string
  latest_score: number
}

export interface ResponsibleAIChallengeDetail {
  id: string
  slug: string
  order_index: number
  title: string
  challenge_type: ResponsibleAIChallengeSummary["challenge_type"]
  max_points: number
  introduction: string
  learning_objectives: string[]
  supplied_evidence: string[]
  items: unknown[]
  rubric: Record<string, unknown>
}

export interface ResponsibleAIAttemptData {
  id: string
  attempt_number: number
  status: "opened" | "completed"
  submitted_answers: Record<string, unknown>
  score: number
  feedback: Record<string, unknown>
  completed_at: string | null
}
