export interface AdKeywordItem {
  id?: string
  text: string
  match_type: "broad" | "phrase" | "exact"
  estimated_bid?: number | null
  relevance_status?: "good" | "needs_review"
}

export interface AdGroupItem {
  id?: string
  name: string
  target_theme?: string
  related_product_or_service?: string
  max_cpc_bid?: number | null
  associated_rsa_index?: number
  keywords: AdKeywordItem[]
}

export interface AssignmentProgress {
  ad_groups_count: number
  target_ad_groups: number
  negative_keywords_count: number
  target_negative_keywords: number
  group_progress: {
    id: string
    name: string
    keyword_count: number
    target_min: number
    target_max: number
    label: string
    meets_requirement: boolean
  }[]
}

export interface SimulatedSearchTermRow {
  search_term: string
  ad_group: string | null
  matched_keyword: string | null
  match_outcome: string
  excluded: boolean
  explanation: string
}

export interface KeywordPerformanceRow {
  ad_group: string
  keyword: string
  match_type: string
  impressions: number
  clicks: number
  ctr_percent: number
  avg_cpc: number
  cost: number
  conversions: number
}

export interface RsaHeadlineItem {
  text: string
  pinned_position?: 1 | 2 | 3 | null
}

export interface SitelinkItem {
  text: string
  url: string
  description?: string
}

export interface RsaItem {
  final_url?: string
  display_path_1?: string
  display_path_2?: string
  headlines: (string | RsaHeadlineItem)[]
  descriptions: string[]
}

export interface AdQualityChecklist {
  required_headlines_completed: boolean
  required_descriptions_completed: boolean
  character_limits_respected: boolean
  landing_page_url_provided: boolean
  clear_cta_included: boolean
  relevant_keywords_included: boolean
  four_sitelinks_added: boolean
  four_callouts_added: boolean
}

export interface AdQualityFeedback {
  checklist: AdQualityChecklist
  recommendations: string[]
  disclaimer: string
}

export interface RsaPayload {
  final_url: string
  display_path_1: string
  display_path_2: string
  headlines: RsaHeadlineItem[]
  descriptions: string[]
  strict_counts?: boolean
}

export interface AssetsPayload {
  sitelinks: SitelinkItem[]
  callouts: string[]
  strict_counts?: boolean
}

export interface RsaPreviewData {
  is_educational_preview: boolean
  disclaimer: string
  website_name: string
  display_url: string
  final_url: string
  headlines: string[]
  descriptions: string[]
  sitelinks: (string | SitelinkItem)[]
  callouts: string[]
  quality_feedback: AdQualityFeedback
}

export interface GoogleAdsCampaignState {
  current_step: number
  objective: string
  campaign_name: string
  practice_brand_name: string
  campaign_type: string
  landing_page_url: string
  target_location: string
  language: string
  daily_budget: number
  duration_days: number
  bidding_strategy: string
  conversion_goal: string
  ad_groups: AdGroupItem[]
  negative_keywords: string[]
  responsive_search_ads: RsaItem[]
  assets: {
    sitelinks: (string | SitelinkItem)[]
    callouts: string[]
  }
}

export interface GoogleAdsSimulationResult {
  run_number: number
  performance_score: number
  passed_rules: boolean
  created_at: string
  output_data: {
    is_simulated: boolean
    disclaimer: string
    summary: {
      campaign_name: string
      objective: string
      bidding_strategy: string
      total_budget: number
      duration_days: number
      ad_groups_count: number
      keywords_count: number
      negative_keywords_count: number
      rsa_count: number
      assets_count: number
    }
    metrics: {
      estimated_impressions: number
      estimated_clicks: number
      estimated_ctr_percent: number
      estimated_avg_cpc: number
      estimated_conversions: number
      estimated_cpa: number
      estimated_cvr_percent: number
      simulated_quality_score: number
    }
  }
}

export interface GoogleAdsDraftResponse {
  session_id: string
  status: string
  campaign_types: Record<string, { label: string; operational: boolean }>
  input_state: GoogleAdsCampaignState
  latest_result: GoogleAdsSimulationResult | null
}

export interface BiddingStrategyGuide {
  id: string
  name: string
  optimizes_for: string
  when_appropriate: string
  required_data: string
  limitations: string
}

export interface BudgetCalculatorInput {
  monthly_budget: number
  duration_days: number
  aov: number
  gross_margin_percent: number
  avg_cpc: number
  estimated_ctr_percent: number
  estimated_cvr_percent: number
  target_cpa: number
  simulated_spend: number
  bidding_strategy: string
}

export interface BudgetScenarioOutcome {
  label?: string
  assumptions: {
    budget: number
    avg_cpc: number
    estimated_ctr_percent: number
    estimated_cvr_percent: number
    aov: number
    gross_margin_percent: number
    target_cpa: number
  }
  estimates: {
    estimated_impressions: number
    estimated_clicks: number
    estimated_conversions: number
    estimated_cpa: number
    estimated_revenue: number
    estimated_roas: number
  }
  profitability: {
    revenue: number
    estimated_gross_profit: number
    advertising_cost: number
    estimated_contribution_after_advertising: number
    cpa: number
    roas: number
    break_even_cpa: number
    break_even_roas: number
    target_cpa: number
    is_profitable: boolean
    within_healthy_target_cpa: boolean
  }
}

export interface BudgetCalculatorResponse {
  is_educational_estimate: boolean
  disclaimer: string
  default_scenario: Omit<BudgetCalculatorInput, "target_cpa"> & {
    break_even_cpa: number
    break_even_roas: number
    healthy_target_cpa: number
  }
  bidding_strategies: BiddingStrategyGuide[]
  selected_bidding_strategy: string
  budget_summary: {
    monthly_budget: number
    campaign_duration_days: number
    daily_budget: number
    total_planned_budget: number
    simulated_spend: number
    remaining_budget: number
    budget_utilisation_percent: number
  }
  estimates: BudgetScenarioOutcome["estimates"]
  profitability: BudgetScenarioOutcome["profitability"]
  assumptions: BudgetScenarioOutcome["assumptions"]
  scenarios: {
    conservative: BudgetScenarioOutcome
    expected: BudgetScenarioOutcome
    optimistic: BudgetScenarioOutcome
  }
}

export interface LandingPageAuditPayload {
  landing_page_url: string
  page_headline: string
  supporting_description: string
  product_service_details: string
  main_cta: string
  form_fields: string[]
  trust_elements: string[]
  mobile_usability: {
    is_readable_small_screen: boolean
    important_actions_accessible: boolean
    content_organized_clearly: boolean
    notes?: string
  }
  conversion_event: string
  conversion_event_notes?: string
  self_assessment: {
    offer_is_clear: boolean
    main_benefit_clear: boolean
    explains_why_offer_matters: boolean
    cta_visible_above_fold: boolean
    contact_details_visible: boolean
    form_purpose_clear: boolean
    next_step_explained: boolean
  }
}

export interface LandingPageCriterionResult {
  criterion: string
  label: string
  weight: number
  score: number
  student_response: Record<string, unknown>
  feedback: string
  improvement_recommendation: string
}

export interface LandingPageRecommendation {
  priority: "critical" | "high" | "medium" | "low"
  category: string
  problem: string
  why_it_matters: string
  suggested_improvement: string
  expected_educational_impact: string
}

export interface LandingPageAuditRecord {
  id: string
  simulator_session_id: string | null
  landing_page_url: string
  page_headline: string
  supporting_description: string
  product_service_details: string
  main_cta: string
  form_fields: string[]
  trust_elements: string[]
  mobile_usability: Record<string, unknown>
  conversion_event: string
  conversion_event_notes: string
  self_assessment: Record<string, boolean>
  overall_score: number
  is_manual_audit: boolean
  created_at: string
  evaluation: {
    is_manual_audit: boolean
    disclaimer: string
    overall_score: number
    max_score: number
    rubric_explanation: string
    criteria: LandingPageCriterionResult[]
    strong_areas: string[]
    weak_areas: string[]
    priority_improvements: string[]
    campaign_message_match: {
      campaign_objective: string
      keywords_checked: string[]
      matched_keyword_terms: string[]
      missing_keyword_terms: string[]
      ad_headlines_checked: string[]
      mismatches: { type: string; severity: string; message: string }[]
      is_aligned: boolean
    }
    conversion_tracking: {
      selected_event: string
      selected_event_label: string
      is_meaningful_conversion: boolean
      aligned_with_objective: boolean
      page_visit_vs_conversion_note: string
      simulated_event_recorded: string | null
      is_simulated: boolean
    }
    recommendations: LandingPageRecommendation[]
    data_sources: {
      student_entered_info: Record<string, unknown>
      automated_checks: string[]
      simulated_recommendations: string
    }
  }
}

export interface OptimisationActionOption {
  id: string
  label: string
  explanation: string
  educational_purpose: string
}

export interface OptimisationProblem {
  code: string
  title: string
  problem_description: string
  evidence: string
  possible_causes: string[]
  available_actions: OptimisationActionOption[]
}

export interface OptimisationDecision {
  problem_code: string
  selected_action: string
  reason: string
}

export interface BeforeAfterMetricRow {
  metric: string
  label: string
  before: number
  after: number
  delta: number
  direction: "improved" | "declined" | "unchanged"
}

export interface OptimisationChallengeData {
  id: string
  status: "open" | "decisions_saved" | "completed"
  baseline_run_number: number
  resimulated_run_number: number | null
  challenge_intro: {
    task_explanation: string
    business_objective: string
    budget_constraints: {
      total_planned_budget: number
      simulated_spend: number
      campaign_duration_days: number
    }
    targets: {
      target_cpa: number
      break_even_cpa: number
      target_roas: number
    }
    baseline_performance: {
      overview: Record<string, number | string>
      metrics: Record<string, number>
    }
  }
  problems: OptimisationProblem[]
  decisions: OptimisationDecision[]
  comparison: {
    rows?: BeforeAfterMetricRow[]
    improved_metrics?: string[]
    declined_metrics?: string[]
    tradeoff_note?: string
  }
  evaluation: {
    overall_score?: number
    max_score?: number
    grading_note?: string
    criteria?: { criterion: string; label: string; weight: number; score: number }[]
  }
  evaluation_score: number
  created_at: string
}
