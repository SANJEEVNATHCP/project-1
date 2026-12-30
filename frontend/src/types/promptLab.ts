export type PromptingMethod = "zero_shot" | "few_shot"
export type OutputFormatType = "plain_text" | "headings" | "bullets" | "table" | "json"

export interface FewShotExample {
  input: string
  output: string
}

export interface PromptLabTaskData {
  id: string
  slug: string
  order_index: number
  title: string
  channel: string
  business_objective: string
  target_audience: string
  business_context: string
  expected_output: string
  constraints: string[]
  starter_example: {
    role: string
    task_instruction: string
    context: string
    constraints: string
    output_format: OutputFormatType
    few_shot_examples: FewShotExample[]
  }
  saved_versions_count: number
  final_prompt_id: string | null
}

export interface PromptCriterionScore {
  key: string
  label: string
  score: number
  max: number
  reason: string
}

export interface PromptEvaluationData {
  criteria: PromptCriterionScore[]
  average_score_out_of_5: number
  overall_score: number
  strengths: string[]
  missing_info: string[]
  improvement_suggestions: string[]
  claims_requiring_review: string[]
  disclaimer: string
}

export interface PromptLabPromptData {
  id: string
  task_id: string
  task_slug: string
  task_title: string
  task_channel: string
  version_number: number
  parent_prompt_id: string | null
  role: string
  task_instruction: string
  context: string
  constraints: string
  output_format: OutputFormatType
  output_format_label: string
  prompting_method: PromptingMethod
  few_shot_examples: FewShotExample[]
  combined_prompt: string
  execution_mode: "SIMULATED" | string
  demonstration_output: string
  evaluation: PromptEvaluationData
  overall_score: number
  is_final_selected: boolean
  created_at: string
  updated_at: string
}

export interface PromptLabProgressData {
  total_versions_saved: number
  demonstration_runs_count: number
  refinements_count: number
  final_prompts_selected_count: number
  lab_completed: boolean
}

export interface PromptComparisonData {
  version_1: PromptLabPromptData
  version_2: PromptLabPromptData
  changed_fields: string[]
  score_delta: number
}

export type TemplateCategoryValue =
  | "seo_content"
  | "social_media"
  | "paid_advertising"
  | "email_customer"
  | "marketing_analytics"

export interface TemplateVariableDef {
  key: string
  label: string
  placeholder: string
  required: boolean
  default_example: string
}

export interface PromptTemplateData {
  id: string
  slug: string
  order_index: number
  name: string
  category: TemplateCategoryValue
  category_label: string
  description: string
  marketing_objective: string
  target_audience: string
  role: string
  task_instruction: string
  context: string
  constraints: string
  output_format: OutputFormatType
  output_format_label: string
  recommended_method: PromptingMethod
  variables: TemplateVariableDef[]
  example_completed_prompt: string
  when_to_use: string
  common_mistakes: string
}

export interface PopulatedTemplateData {
  template_id: string
  template_name: string
  category: TemplateCategoryValue
  variables: Record<string, string>
  role: string
  task_instruction: string
  context: string
  constraints: string
  output_format: OutputFormatType
  output_format_label: string
  prompting_method: PromptingMethod
  combined_prompt: string
}

export interface StudentLibraryProgressData {
  active_entries_count: number
  archived_entries_count: number
  favourites_count: number
  templates_used_count: number
  reused_entries_count: number
}

export interface StudentLibraryEntryData {
  id: string
  title: string
  description: string
  category: TemplateCategoryValue
  category_label: string
  task_id: string | null
  task_title: string | null
  source_template_id: string | null
  source_template_name: string | null
  source_prompt_id: string | null
  role: string
  task_instruction: string
  context: string
  constraints: string
  output_format: OutputFormatType
  output_format_label: string
  prompting_method: PromptingMethod
  few_shot_examples: FewShotExample[]
  combined_prompt: string
  tags: string[]
  is_favourite: boolean
  is_archived: boolean
  reused_count: number
  created_at: string
  updated_at: string
}

export interface Module11DeliverableItem {
  key: string
  title: string
  completed: boolean
  detail: string
}

export interface Module11PortfolioData {
  activities_completed: number
  total_activities: number
  all_activities_completed: boolean
  deliverables: Module11DeliverableItem[]
  evidence_summary: {
    total_prompts_count: number
    has_zero_shot: boolean
    has_few_shot: boolean
    has_refinement: boolean
    has_structured_output: boolean
    library_entries_count: number
  }
  submission: {
    id: string
    version: number
    status: string
    payload: {
      zero_shot_vs_few_shot_explanation: string
      refinement_explanation: string
      responsible_ai_review: string
      human_review_confirmed: boolean
    }
    submitted_at: string | null
    feedback: Array<{
      id: string
      source: string
      overall_feedback: string
      strengths: string
      improvement_areas: string
      created_at: string
    }>
  } | null
}
