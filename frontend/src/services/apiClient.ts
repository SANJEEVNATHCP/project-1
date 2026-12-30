import type { ActivityAttempt, LearningActivityItem } from "@/types/activity"
import type { AssessmentAttemptRecord, AssessmentDetailPayload } from "@/types/assessment"
import type { AuthSessionResponse, MeResponse } from "@/types/auth"
import type {
  PracticeBrandData,
  SampleBusinessPreset,
  SubmissionRecord,
  WorkspaceSection,
} from "@/types/brand"
import type {
  AssignmentProgress,
  GoogleAdsCampaignState,
  GoogleAdsDraftResponse,
  GoogleAdsSimulationResult,
  KeywordPerformanceRow,
  SimulatedSearchTermRow,
} from "@/types/simulator"
import type { DashboardPayload } from "@/types/dashboard"
import type { LearningPlayerPayload } from "@/types/learning"
import type {
  AssessmentSubmitResponse,
  ModuleDetail,
  ProgressOverview,
} from "@/types/progress"

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://127.0.0.1:8000/api/v1"

const ACCESS_KEY = "dmap_access_token"
const REFRESH_KEY = "dmap_refresh_token"

export interface HealthResponse {
  status: string
  service: string
  database: string
}

export class ApiError extends Error {
  status: number
  data: Record<string, unknown>

  constructor(message: string, status: number, data: Record<string, unknown> = {}) {
    super(message)
    this.status = status
    this.data = data
  }
}

export const tokenStorage = {
  getAccess: () => localStorage.getItem(ACCESS_KEY),
  getRefresh: () => localStorage.getItem(REFRESH_KEY),
  setTokens: (access: string, refresh: string) => {
    localStorage.setItem(ACCESS_KEY, access)
    localStorage.setItem(REFRESH_KEY, refresh)
  },
  clear: () => {
    localStorage.removeItem(ACCESS_KEY)
    localStorage.removeItem(REFRESH_KEY)
  },
}

let onAuthFailureHandler: (() => void) | null = null
export function setOnAuthFailure(handler: () => void) {
  onAuthFailureHandler = handler
}

let refreshPromise: Promise<string | null> | null = null

async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise

  const refresh = tokenStorage.getRefresh()
  if (!refresh) return null

  refreshPromise = (async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/token/refresh/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh }),
      })
      if (!res.ok) return null
      const data = (await res.json()) as { access: string; refresh?: string }
      tokenStorage.setTokens(data.access, data.refresh ?? refresh)
      return data.access
    } catch {
      return null
    } finally {
      refreshPromise = null
    }
  })()

  return refreshPromise
}

function extractErrorMessage(data: Record<string, unknown>, fallback: string): string {
  if (typeof data.detail === "string") return data.detail
  for (const val of Object.values(data)) {
    if (Array.isArray(val) && typeof val[0] === "string") return val[0]
    if (typeof val === "string") return val
  }
  return fallback
}

async function request<T>(
  path: string,
  options: RequestInit & { skipAuth?: boolean; _retried?: boolean } = {}
): Promise<T> {
  const { skipAuth = false, _retried = false, headers, ...rest } = options
  const access = skipAuth ? null : tokenStorage.getAccess()

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...rest,
    headers: {
      "Content-Type": "application/json",
      ...(access ? { Authorization: `Bearer ${access}` } : {}),
      ...headers,
    },
  })

  if (response.status === 401 && !skipAuth && !_retried) {
    const newAccess = await refreshAccessToken()
    if (newAccess) {
      return request<T>(path, { ...options, _retried: true })
    }
    tokenStorage.clear()
    onAuthFailureHandler?.()
  }

  const text = await response.text()
  const data = text ? (JSON.parse(text) as Record<string, unknown>) : {}

  if (!response.ok) {
    throw new ApiError(
      extractErrorMessage(data, `Request failed (${response.status})`),
      response.status,
      data
    )
  }

  return data as T
}

export const apiClient = {
  getHealth: () => request<HealthResponse>("/health/", { skipAuth: true }),
  register: (payload: {
    full_name: string
    email: string
    password: string
    password_confirm: string
  }) =>
    request<AuthSessionResponse>("/auth/register/", {
      method: "POST",
      body: JSON.stringify(payload),
      skipAuth: true,
    }),
  login: (payload: { email: string; password: string }) =>
    request<AuthSessionResponse>("/auth/login/", {
      method: "POST",
      body: JSON.stringify(payload),
      skipAuth: true,
    }),
  logout: (refresh: string) =>
    request<{ detail: string }>("/auth/logout/", {
      method: "POST",
      body: JSON.stringify({ refresh }),
    }),
  getMe: () => request<MeResponse>("/auth/me/"),
  updateMe: (payload: {
    first_name?: string
    last_name?: string
    profile_image?: string
    learning_preferences?: Record<string, unknown>
    onboarding_completed?: boolean
  }) =>
    request<MeResponse>("/auth/me/", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  changePassword: (payload: {
    current_password: string
    new_password: string
    new_password_confirm: string
  }) =>
    request<{ detail: string }>("/auth/change-password/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getProgressOverview: () => request<ProgressOverview>("/progress/overview/"),
  getDashboard: () => request<DashboardPayload>("/students/dashboard/"),
  getModuleDetail: (moduleNumber: number) =>
    request<ModuleDetail>(`/progress/modules/${moduleNumber}/`),
  getLearningPlayer: (moduleNumber: number) =>
    request<LearningPlayerPayload>(`/learning/modules/${moduleNumber}/player/`),
  saveLearningStepProgress: (
    moduleNumber: number,
    stepType: string,
    activityState: Record<string, unknown>
  ) =>
    request<{ step_type: string; status: string; activity_state: Record<string, unknown> }>(
      `/learning/modules/${moduleNumber}/steps/${stepType}/save/`,
      {
        method: "PUT",
        body: JSON.stringify({ activity_state: activityState }),
      }
    ),
  completeLearningStep: (
    moduleNumber: number,
    stepType: string,
    activityState?: Record<string, unknown>
  ) =>
    request<ModuleDetail>(`/progress/modules/${moduleNumber}/steps/${stepType}/complete/`, {
      method: "POST",
      body: JSON.stringify(activityState ? { activity_state: activityState } : {}),
    }),
  startAssessment: (moduleNumber: number) =>
    request<{ attempt_id: string; attempt_number: number }>(
      `/progress/modules/${moduleNumber}/assessments/start/`,
      { method: "POST" }
    ),
  retryAssessment: (moduleNumber: number) =>
    request<{ attempt_id: string; attempt_number: number }>(
      `/progress/modules/${moduleNumber}/assessments/retry/`,
      { method: "POST" }
    ),
  submitAssessment: (
    moduleNumber: number,
    payload: { score: number; critical_failure?: boolean; attempt_id?: string }
  ) =>
    request<AssessmentSubmitResponse>(
      `/progress/modules/${moduleNumber}/assessments/submit/`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),
  completeModule: (moduleNumber: number) =>
    request<ProgressOverview>(`/progress/modules/${moduleNumber}/complete/`, {
      method: "POST",
    }),
  getModuleActivities: (moduleNumber: number) =>
    request<{ activities: LearningActivityItem[] }>(`/learning/modules/${moduleNumber}/activities/`),
  saveActivityDraft: (
    moduleNumber: number,
    activityId: string,
    responseJson: Record<string, unknown>
  ) =>
    request<ActivityAttempt>(`/learning/modules/${moduleNumber}/activities/${activityId}/save/`, {
      method: "PUT",
      body: JSON.stringify({ response_json: responseJson }),
    }),
  submitActivity: (
    moduleNumber: number,
    activityId: string,
    responseJson: Record<string, unknown>
  ) =>
    request<ActivityAttempt>(`/learning/modules/${moduleNumber}/activities/${activityId}/submit/`, {
      method: "POST",
      body: JSON.stringify({ response_json: responseJson }),
    }),
  retryActivity: (moduleNumber: number, activityId: string) =>
    request<ActivityAttempt>(`/learning/modules/${moduleNumber}/activities/${activityId}/retry/`, {
      method: "POST",
    }),
  getAssessmentDetail: (moduleNumber: number) =>
    request<AssessmentDetailPayload>(`/assessments/modules/${moduleNumber}/`),
  startAssessmentAttempt: (moduleNumber: number) =>
    request<{ attempt_id: string; attempt_number: number }>(
      `/assessments/modules/${moduleNumber}/start/`,
      { method: "POST" }
    ),
  submitAssessmentAttempt: (
    moduleNumber: number,
    payload: {
      attempt_id?: string
      answers?: { question_id: string; selected_indices?: number[]; text_answer?: string }[]
      criterion_scores?: Record<string, number>
      score?: number
    }
  ) =>
    request<AssessmentAttemptRecord>(`/assessments/modules/${moduleNumber}/submit/`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getPracticeBrand: () =>
    request<{ practice_brand: PracticeBrandData | null }>("/students/practice-brand/"),
  savePracticeBrand: (payload: Partial<PracticeBrandData>) =>
    request<{ practice_brand: PracticeBrandData }>("/students/practice-brand/", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  getBrandSamples: () =>
    request<{ samples: SampleBusinessPreset[] }>("/students/practice-brand/samples/"),
  getBrandReuseContext: (moduleNumber: number) =>
    request<{ module_number: number; practice_brand: PracticeBrandData | null }>(
      `/students/practice-brand/reuse/?module=${moduleNumber}`
    ),
  getProjectWorkspace: () =>
    request<{
      sections: WorkspaceSection[]
      module06_checklist?: import("@/types/brand").Module06Checklist
      module06_rubric_weights?: Record<string, number>
    }>("/submissions/workspace/"),
  saveSubmissionDraft: (
    moduleNumber: number,
    submissionType: string,
    payloadJson: Record<string, unknown>
  ) =>
    request<SubmissionRecord>(
      `/submissions/modules/${moduleNumber}/${submissionType}/draft/`,
      {
        method: "PUT",
        body: JSON.stringify({ payload_json: payloadJson }),
      }
    ),
  submitDeliverable: (
    moduleNumber: number,
    submissionType: string,
    payloadJson: Record<string, unknown>
  ) =>
    request<SubmissionRecord>(
      `/submissions/modules/${moduleNumber}/${submissionType}/submit/`,
      {
        method: "POST",
        body: JSON.stringify({ payload_json: payloadJson }),
      }
    ),
  getGoogleAdsDraft: () => request<GoogleAdsDraftResponse>("/simulators/google-ads/draft/"),
  saveGoogleAdsDraft: (payload: Partial<GoogleAdsCampaignState>) =>
    request<GoogleAdsDraftResponse>("/simulators/google-ads/draft/", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  submitGoogleAdsSimulation: (payload: GoogleAdsCampaignState) =>
    request<GoogleAdsSimulationResult>("/simulators/google-ads/submit/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getAdGroupSummary: () =>
    request<{
      session_id: string
      ad_groups: GoogleAdsCampaignState["ad_groups"]
      negative_keywords: string[]
      assignment_progress: AssignmentProgress
    }>("/simulators/google-ads/ad-groups/"),
  createAdGroup: (payload: {
    name: string
    target_theme?: string
    related_product_or_service?: string
    max_cpc_bid?: number | null
  }) =>
    request<{ ad_group: GoogleAdsCampaignState["ad_groups"][number]; assignment_progress: AssignmentProgress }>(
      "/simulators/google-ads/ad-groups/",
      { method: "POST", body: JSON.stringify(payload) }
    ),
  deleteAdGroup: (groupId: string) =>
    request<{ assignment_progress: AssignmentProgress }>(
      `/simulators/google-ads/ad-groups/${groupId}/`,
      { method: "DELETE" }
    ),
  addKeywordToGroup: (
    groupId: string,
    payload: { text: string; match_type: "broad" | "phrase" | "exact"; estimated_bid?: number | null }
  ) =>
    request<{
      keyword: GoogleAdsCampaignState["ad_groups"][number]["keywords"][number]
      quality_check: { relevance_status: string; recommendations: string[] }
      assignment_progress: AssignmentProgress
    }>(`/simulators/google-ads/ad-groups/${groupId}/keywords/`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  deleteKeywordFromGroup: (groupId: string, keywordId: string) =>
    request<{ assignment_progress: AssignmentProgress }>(
      `/simulators/google-ads/ad-groups/${groupId}/keywords/${keywordId}/`,
      { method: "DELETE" }
    ),
  addNegativeKeyword: (text: string) =>
    request<{ negative_keywords: string[]; assignment_progress: AssignmentProgress }>(
      "/simulators/google-ads/negative-keywords/",
      { method: "POST", body: JSON.stringify({ text }) }
    ),
  removeNegativeKeyword: (text: string) =>
    request<{ negative_keywords: string[]; assignment_progress: AssignmentProgress }>(
      "/simulators/google-ads/negative-keywords/",
      { method: "DELETE", body: JSON.stringify({ text }) }
    ),
  getKeywordSuggestions: () =>
    request<{ suggestions: { text: string; match_type: "broad" | "phrase" | "exact"; theme: string }[] }>(
      "/simulators/google-ads/keyword-suggestions/"
    ),
  getSimulatedSearchTerms: () =>
    request<{ is_simulated: boolean; disclaimer: string; search_terms: SimulatedSearchTermRow[] }>(
      "/simulators/google-ads/search-terms/"
    ),
  getKeywordPerformance: () =>
    request<{ is_simulated: boolean; disclaimer: string; rows: KeywordPerformanceRow[] }>(
      "/simulators/google-ads/keyword-performance/"
    ),
  getGoogleAdsRsa: () =>
    request<{ rsa: import("@/types/simulator").RsaItem; quality_feedback: import("@/types/simulator").AdQualityFeedback }>(
      "/simulators/google-ads/rsa/"
    ),
  saveGoogleAdsRsa: (payload: import("@/types/simulator").RsaPayload) =>
    request<{ rsa: import("@/types/simulator").RsaItem; quality_feedback: import("@/types/simulator").AdQualityFeedback }>(
      "/simulators/google-ads/rsa/",
      { method: "PUT", body: JSON.stringify(payload) }
    ),
  getGoogleAdsAssets: () =>
    request<{
      assets: { sitelinks: (string | import("@/types/simulator").SitelinkItem)[]; callouts: string[] }
      quality_feedback: import("@/types/simulator").AdQualityFeedback
    }>("/simulators/google-ads/assets/"),
  saveGoogleAdsAssets: (payload: import("@/types/simulator").AssetsPayload) =>
    request<{
      assets: { sitelinks: import("@/types/simulator").SitelinkItem[]; callouts: string[] }
      quality_feedback: import("@/types/simulator").AdQualityFeedback
    }>("/simulators/google-ads/assets/", { method: "PUT", body: JSON.stringify(payload) }),
  getGoogleAdsRsaPreview: (combo = 0) =>
    request<import("@/types/simulator").RsaPreviewData>(
      `/simulators/google-ads/rsa/preview/?combo=${combo}`
    ),
  getBudgetCalculatorDefaults: () =>
    request<import("@/types/simulator").BudgetCalculatorResponse>(
      "/simulators/google-ads/budget-calculator/"
    ),
  calculateBudgetAndBidding: (payload: Partial<import("@/types/simulator").BudgetCalculatorInput>) =>
    request<import("@/types/simulator").BudgetCalculatorResponse>(
      "/simulators/google-ads/budget-calculator/",
      { method: "POST", body: JSON.stringify(payload) }
    ),
  getLandingPageAudits: () =>
    request<{
      rubric: { id: string; label: string; weight: number }[]
      conversion_event_guide: Record<string, { label: string; best_for: string[]; meaning: string }>
      audits: import("@/types/simulator").LandingPageAuditRecord[]
    }>("/simulators/landing-page/audits/"),
  submitLandingPageAudit: (payload: import("@/types/simulator").LandingPageAuditPayload) =>
    request<import("@/types/simulator").LandingPageAuditRecord>(
      "/simulators/landing-page/audits/",
      { method: "POST", body: JSON.stringify(payload) }
    ),
  getOptimisationChallenge: () =>
    request<import("@/types/simulator").OptimisationChallengeData>("/simulators/google-ads/optimisation/"),
  saveOptimisationDecisions: (challengeId: string, decisions: import("@/types/simulator").OptimisationDecision[]) =>
    request<import("@/types/simulator").OptimisationChallengeData>(
      `/simulators/google-ads/optimisation/${challengeId}/decisions/`,
      { method: "POST", body: JSON.stringify({ decisions }) }
    ),
  // --- Central simulation engine (Prompt 24) ---
  getSimulationCatalogue: () =>
    request<import("@/simulations/types").SimulationCatalogue>("/simulators/engine/catalogue/"),
  listSimulations: () =>
    request<{ simulations: import("@/simulations/types").SimulationDetail[] }>("/simulators/engine/simulations/"),
  getSimulation: (slug: string) =>
    request<import("@/simulations/types").SimulationDetail>(`/simulators/engine/simulations/${slug}/`),
  startSimulation: (slug: string) =>
    request<import("@/simulations/types").SimulationExecution>(`/simulators/engine/simulations/${slug}/start/`, { method: "POST" }),
  executeSimulationDirect: (slug: string, inputs: Record<string, unknown>) =>
    request<import("@/simulations/types").SimulationExecution>(`/simulators/engine/simulations/${slug}/execute/`, {
      method: "POST", body: JSON.stringify(inputs),
    }).catch((e) => { if (e instanceof ApiError && e.data && "status" in e.data) throw e; throw e }),
  executeSimulation: (executionId: string, inputs: Record<string, unknown> = {}) =>
    request<import("@/simulations/types").SimulationExecution>(`/simulators/engine/executions/${executionId}/execute/`, {
      method: "POST", body: JSON.stringify(inputs),
    }),
  saveSimulationInputs: (executionId: string, inputs: Record<string, unknown>) =>
    request<import("@/simulations/types").SimulationExecution>(`/simulators/engine/executions/${executionId}/inputs/`, {
      method: "PUT", body: JSON.stringify(inputs),
    }),
  getModuleScenarios: (moduleNumber: number) =>
    request<{ source: string; scenarios: import("@/simulations/types").BusinessScenarioInfo }[]>(`/simulators/engine/scenarios/for-module/${moduleNumber}/`) as unknown as Promise<{ source: string; scenarios: import("@/simulations/types").BusinessScenarioInfo[] }>,
  getModuleDatasets: (moduleNumber: number) =>
    request<{ datasets: import("@/simulations/types").ScenarioDatasetInfo[] }>(`/simulators/engine/datasets/for-module/${moduleNumber}/`),
  getAdminScenarios: () => request<{ scenarios: import("@/simulations/types").BusinessScenarioInfo[] }>("/simulators/engine/admin/scenarios/"),
  createAdminScenario: (payload: Record<string, unknown>) =>
    request<import("@/simulations/types").BusinessScenarioInfo>("/simulators/engine/admin/scenarios/", { method: "POST", body: JSON.stringify(payload) }),
  publishAdminScenario: (slug: string) =>
    request<import("@/simulations/types").BusinessScenarioInfo>(`/simulators/engine/admin/scenarios/${slug}/`, { method: "PATCH", body: JSON.stringify({ status: "published" }) }),
  getAdminDatasets: () => request<{ datasets: import("@/simulations/types").ScenarioDatasetInfo[] }>("/simulators/engine/admin/datasets/"),
  uploadDatasetCsv: (slug: string, csvText: string) =>
    request<import("@/simulations/types").ScenarioDatasetInfo>(`/simulators/engine/admin/datasets/${slug}/upload-csv/`, { method: "POST", body: JSON.stringify({ csv_text: csvText }) }),
  evaluateSimulation: (executionId: string) =>
    request<import("@/simulations/components/FeedbackPanel").EvaluationFeedback>(`/assessments/simulations/${executionId}/evaluate/`, { method: "POST", body: JSON.stringify({}) }),
  getModuleRubric: (moduleNumber: number) =>
    request<{ module_number: number; total_weight: number; weights_sum_to_100: boolean; criteria: Record<string, unknown>[] }>(`/assessments/modules/${moduleNumber}/rubric/`),
  getModuleFeedbackHistory: (moduleNumber: number) =>
    request<{ attempts: Record<string, unknown>[] }>(`/assessments/modules/${moduleNumber}/feedback-history/`),
  getSimulationHistory: (slug: string) =>
    request<{ executions: import("@/simulations/types").SimulationExecution[] }>(`/simulators/engine/simulations/${slug}/history/`),
  compareSimulations: (slug: string) =>
    request<import("@/simulations/types").SimulationCompare>(`/simulators/engine/simulations/${slug}/compare/`),
  submitSimulation: (executionId: string) =>
    request<import("@/simulations/types").SimulationExecution>(`/simulators/engine/executions/${executionId}/submit/`, { method: "POST" }),
  resimulateOptimisation: (challengeId: string, campaignState?: Record<string, unknown>) =>
    request<import("@/types/simulator").OptimisationChallengeData>(
      `/simulators/google-ads/optimisation/${challengeId}/resimulate/`,
      { method: "POST", body: JSON.stringify(campaignState ? { campaign_state: campaignState } : {}) }
    ),
  getModule10AICategories: () =>
    request<{
      fictional_business: Record<string, string>
      provider_status: import("@/types/aiTools").AIToolProviderStatus
      categories: import("@/types/aiTools").AIToolCategoryItem[]
    }>("/module-10/ai-tools/categories/"),
  getModule10AICategoryDetail: (categoryId: string) =>
    request<{
      fictional_business: Record<string, string>
      provider_status: import("@/types/aiTools").AIToolProviderStatus
      category: import("@/types/aiTools").AIToolCategoryItem
      reflection: import("@/types/aiTools").StudentAIToolReflectionData | null
    }>(`/module-10/ai-tools/categories/${categoryId}/`),
  getModule10AICatalogue: (categorySlug?: string) =>
    request<{
      provider_status: import("@/types/aiTools").AIToolProviderStatus
      tools: import("@/types/aiTools").AIToolCatalogueItem[]
    }>(categorySlug ? `/module-10/ai-tools/catalogue/?category=${categorySlug}` : "/module-10/ai-tools/catalogue/"),
  exploreModule10AITool: (payload: {
    category_id: string
    prompt_text: string
    tool_id?: string
    mode?: "demo" | "live"
  }) =>
    request<import("@/types/aiTools").AIToolExploreResponse>("/module-10/ai-tools/explore/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  saveModule10AIReflection: (payload: {
    category_id: string
    what_category_does: string
    marketing_task: string
    important_limitation: string
    human_review_situation: string
  }) =>
    request<{
      reflection: import("@/types/aiTools").StudentAIToolReflectionData
      progress: import("@/types/aiTools").AIToolsWorkspaceProgress
    }>("/module-10/ai-tools/reflections/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getModule10AIProgress: () =>
    request<import("@/types/aiTools").AIToolsWorkspaceProgress>("/module-10/ai-tools/progress/"),
  getModule10Comparisons: () =>
    request<{
      criteria: import("@/types/aiTools").ComparisonCriterion[]
      scenarios: import("@/types/aiTools").ComparisonScenarioSummary[]
    }>("/module-10/comparisons/"),
  getModule10ComparisonDetail: (scenarioId: string) =>
    request<{
      scenario: import("@/types/aiTools").ComparisonScenarioDetail
      criteria: import("@/types/aiTools").ComparisonCriterion[]
      submission: import("@/types/aiTools").StudentComparisonSubmissionData | null
    }>(`/module-10/comparisons/${scenarioId}/`),
  evaluateModule10Comparison: (
    scenarioId: string,
    payload: { ratings: Record<string, Record<string, number>>; evidence_comments?: Record<string, string> }
  ) =>
    request<{ submission: import("@/types/aiTools").StudentComparisonSubmissionData }>(
      `/module-10/comparisons/${scenarioId}/evaluate/`,
      { method: "POST", body: JSON.stringify(payload) }
    ),
  verifyModule10ComparisonClaims: (
    scenarioId: string,
    payload: { classifications: Record<string, string>; additional_info_needed: string }
  ) =>
    request<{ submission: import("@/types/aiTools").StudentComparisonSubmissionData }>(
      `/module-10/comparisons/${scenarioId}/verify-claims/`,
      { method: "POST", body: JSON.stringify(payload) }
    ),
  submitModule10ComparisonDecision: (
    scenarioId: string,
    payload: {
      selected_output_id: string
      selection_reason: string
      identified_weakness: string
      required_changes: string
      human_verification_needed: boolean
    }
  ) =>
    request<{
      submission: import("@/types/aiTools").StudentComparisonSubmissionData
      progress: import("@/types/aiTools").ComparisonProgressData
    }>(`/module-10/comparisons/${scenarioId}/submit/`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getModule10ComparisonProgress: () =>
    request<import("@/types/aiTools").ComparisonProgressData>("/module-10/comparisons/progress/"),
  getModule10ResponsibleAIChallenges: () =>
    request<{
      challenges: import("@/types/aiTools").ResponsibleAIChallengeSummary[]
      progress: import("@/types/aiTools").ResponsibleAIProgressData
    }>("/module-10/responsible-ai/challenges/"),
  getModule10ResponsibleAIChallengeDetail: (challengeId: string) =>
    request<{
      challenge: import("@/types/aiTools").ResponsibleAIChallengeDetail
      latest_attempt: import("@/types/aiTools").ResponsibleAIAttemptData | null
      attempt_history: import("@/types/aiTools").ResponsibleAIAttemptData[]
    }>(`/module-10/responsible-ai/challenges/${challengeId}/`),
  submitModule10ResponsibleAIChallenge: (challengeId: string, payload: Record<string, unknown>) =>
    request<{
      attempt: import("@/types/aiTools").ResponsibleAIAttemptData
      progress: import("@/types/aiTools").ResponsibleAIProgressData
    }>(`/module-10/responsible-ai/challenges/${challengeId}/submit/`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getModule10ResponsibleAIProgress: () =>
    request<import("@/types/aiTools").ResponsibleAIProgressData>("/module-10/responsible-ai/progress/"),
  getModule11PromptLabTasks: () =>
    request<{
      execution_mode: string
      live_provider_configured: boolean
      tasks: import("@/types/promptLab").PromptLabTaskData[]
      progress: import("@/types/promptLab").PromptLabProgressData
    }>("/module-11/prompt-lab/tasks/"),
  previewModule11Prompt: (payload: Record<string, unknown>) =>
    request<{ combined_prompt: string; output_format_label: string }>("/module-11/prompt-lab/preview/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getModule11PromptVersions: (taskId?: string) =>
    request<{
      prompts: import("@/types/promptLab").PromptLabPromptData[]
      progress: import("@/types/promptLab").PromptLabProgressData
    }>(`/module-11/prompt-lab/prompts/${taskId ? `?task_id=${encodeURIComponent(taskId)}` : ""}`),
  createAndRunModule11Prompt: (payload: Record<string, unknown>) =>
    request<{
      prompt: import("@/types/promptLab").PromptLabPromptData
      progress: import("@/types/promptLab").PromptLabProgressData
    }>("/module-11/prompt-lab/prompts/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  selectFinalModule11Prompt: (promptId: string) =>
    request<{
      prompt: import("@/types/promptLab").PromptLabPromptData
      progress: import("@/types/promptLab").PromptLabProgressData
    }>(`/module-11/prompt-lab/prompts/${promptId}/select-final/`, {
      method: "POST",
    }),
  compareModule11Prompts: (v1Id: string, v2Id: string) =>
    request<import("@/types/promptLab").PromptComparisonData>(
      `/module-11/prompt-lab/compare/?v1=${encodeURIComponent(v1Id)}&v2=${encodeURIComponent(v2Id)}`
    ),
  getModule11Templates: (params?: { category?: string; q?: string }) => {
    const qs = new URLSearchParams()
    if (params?.category) qs.set("category", params.category)
    if (params?.q) qs.set("q", params.q)
    const suffix = qs.toString() ? `?${qs.toString()}` : ""
    return request<{
      categories: Array<{ value: string; label: string }>
      templates: import("@/types/promptLab").PromptTemplateData[]
    }>(`/module-11/prompt-lab/templates/${suffix}`)
  },
  populateModule11Template: (templateId: string, variables: Record<string, string>) =>
    request<import("@/types/promptLab").PopulatedTemplateData>(
      `/module-11/prompt-lab/templates/${templateId}/populate/`,
      {
        method: "POST",
        body: JSON.stringify({ variables }),
      }
    ),
  getModule11Library: (params?: {
    category?: string
    q?: string
    favourites_only?: boolean
    archived?: boolean
    sort?: string
    page?: number
  }) => {
    const qs = new URLSearchParams()
    if (params?.category) qs.set("category", params.category)
    if (params?.q) qs.set("q", params.q)
    if (params?.favourites_only) qs.set("favourites_only", "true")
    if (params?.archived) qs.set("archived", "true")
    if (params?.sort) qs.set("sort", params.sort)
    if (params?.page) qs.set("page", String(params.page))
    const suffix = qs.toString() ? `?${qs.toString()}` : ""
    return request<{
      entries: import("@/types/promptLab").StudentLibraryEntryData[]
      pagination: { page: number; page_size: number; total_items: number; total_pages: number }
      progress: import("@/types/promptLab").StudentLibraryProgressData
    }>(`/module-11/prompt-lab/library/${suffix}`)
  },
  saveModule11LibraryEntry: (payload: Record<string, unknown>) =>
    request<{
      entry: import("@/types/promptLab").StudentLibraryEntryData
      progress: import("@/types/promptLab").StudentLibraryProgressData
    }>("/module-11/prompt-lab/library/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateModule11LibraryEntry: (entryId: string, payload: Record<string, unknown>) =>
    request<{ entry: import("@/types/promptLab").StudentLibraryEntryData }>(
      `/module-11/prompt-lab/library/${entryId}/`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      }
    ),
  duplicateModule11LibraryEntry: (entryId: string) =>
    request<{
      entry: import("@/types/promptLab").StudentLibraryEntryData
      progress: import("@/types/promptLab").StudentLibraryProgressData
    }>(`/module-11/prompt-lab/library/${entryId}/duplicate/`, { method: "POST" }),
  toggleModule11LibraryFavourite: (entryId: string, is_favourite?: boolean) =>
    request<{
      entry: import("@/types/promptLab").StudentLibraryEntryData
      progress: import("@/types/promptLab").StudentLibraryProgressData
    }>(`/module-11/prompt-lab/library/${entryId}/favourite/`, {
      method: "POST",
      body: JSON.stringify(is_favourite === undefined ? {} : { is_favourite }),
    }),
  archiveModule11LibraryEntry: (entryId: string) =>
    request<{
      entry: import("@/types/promptLab").StudentLibraryEntryData
      progress: import("@/types/promptLab").StudentLibraryProgressData
    }>(`/module-11/prompt-lab/library/${entryId}/archive/`, { method: "POST" }),
  restoreModule11LibraryEntry: (entryId: string) =>
    request<{
      entry: import("@/types/promptLab").StudentLibraryEntryData
      progress: import("@/types/promptLab").StudentLibraryProgressData
    }>(`/module-11/prompt-lab/library/${entryId}/restore/`, { method: "POST" }),
  reuseModule11LibraryEntry: (entryId: string) =>
    request<{
      entry: import("@/types/promptLab").StudentLibraryEntryData
      lab_payload: {
        task_id: string | null
        role: string
        task_instruction: string
        context: string
        constraints: string
        output_format: import("@/types/promptLab").OutputFormatType
        prompting_method: import("@/types/promptLab").PromptingMethod
        few_shot_examples: import("@/types/promptLab").FewShotExample[]
      }
    }>(`/module-11/prompt-lab/library/${entryId}/reuse/`, { method: "POST" }),
  getModule11Portfolio: () =>
    request<import("@/types/promptLab").Module11PortfolioData>("/module-11/prompt-lab/portfolio/"),
  submitModule11Portfolio: (payload: {
    zero_shot_vs_few_shot_explanation: string
    refinement_explanation: string
    responsible_ai_review: string
    human_review_confirmed: boolean
  }) =>
    request<import("@/types/promptLab").Module11PortfolioData>("/module-11/prompt-lab/portfolio/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
}
