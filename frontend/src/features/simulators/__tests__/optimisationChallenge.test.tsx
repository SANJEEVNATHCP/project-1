import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it, vi } from "vitest"
import { ToastProvider } from "@/components/ui/toast"
import { apiClient } from "@/services/apiClient"
import type { OptimisationChallengeData } from "@/types/simulator"
import { OptimisationChallengePage } from "../OptimisationChallengePage"

vi.mock("@/app/AuthContext", () => ({
  useAuth: () => ({ logout: vi.fn() }),
}))

const BASE_CHALLENGE: OptimisationChallengeData = {
  id: "ch-1",
  status: "open",
  baseline_run_number: 1,
  resimulated_run_number: null,
  challenge_intro: {
    task_explanation: "Analyse your simulated campaign results and improve performance within budget.",
    business_objective: "leads",
    budget_constraints: { total_planned_budget: 15000, simulated_spend: 13500, campaign_duration_days: 30 },
    targets: { target_cpa: 500, break_even_cpa: 750, target_roas: 2.0 },
    baseline_performance: { overview: {}, metrics: {} },
  },
  problems: [
    {
      code: "high_cpa",
      title: "High Cost Per Acquisition (CPA)",
      problem_description: "Simulated CPA (₹680) exceeds target CPA (₹500).",
      evidence: "Simulated CPA = ₹680, Target CPA = ₹500.",
      possible_causes: ["Broad keywords"],
      available_actions: [
        {
          id: "add_negative_keywords",
          label: "Add relevant negative keywords",
          explanation: "Exclude irrelevant queries.",
          educational_purpose: "Filters out non-converting traffic.",
        },
      ],
    },
  ],
  decisions: [],
  comparison: {},
  evaluation: {},
  evaluation_score: 0,
  created_at: "2026-12-30T12:00:00Z",
}

const COMPLETED_CHALLENGE: OptimisationChallengeData = {
  ...BASE_CHALLENGE,
  status: "completed",
  resimulated_run_number: 2,
  decisions: [
    {
      problem_code: "high_cpa",
      selected_action: "add_negative_keywords",
      reason: "Adding negative keywords reduces wasted spend on irrelevant clicks and lowers CPA.",
    },
  ],
  comparison: {
    rows: [
      { metric: "ctr_percent", label: "CTR (%)", before: 3.2, after: 4.1, delta: 0.9, direction: "improved" },
      { metric: "cpa", label: "CPA (₹)", before: 680, after: 480, delta: -200, direction: "improved" },
    ],
    improved_metrics: ["CTR (%)", "CPA (₹)"],
    declined_metrics: [],
    tradeoff_note: "Not every optimisation improves every metric simultaneously.",
  },
  evaluation: {
    overall_score: 92,
    max_score: 100,
    grading_note: "Evaluated on reasoning, evidence, and budget awareness.",
    criteria: [{ criterion: "problem_understanding", label: "Problem Understanding", weight: 15, score: 15 }],
  },
  evaluation_score: 92,
}

describe("OptimisationChallengePage", () => {
  it("loads challenge, saves evidence-backed decision, re-simulates, and displays before/after comparison", async () => {
    vi.spyOn(apiClient, "getOptimisationChallenge").mockResolvedValue(BASE_CHALLENGE)
    const saveSpy = vi.spyOn(apiClient, "saveOptimisationDecisions").mockResolvedValue({
      ...BASE_CHALLENGE,
      status: "decisions_saved",
      decisions: COMPLETED_CHALLENGE.decisions,
    })
    const resimSpy = vi.spyOn(apiClient, "resimulateOptimisation").mockResolvedValue(COMPLETED_CHALLENGE)

    render(
      <ToastProvider>
        <MemoryRouter>
          <OptimisationChallengePage />
        </MemoryRouter>
      </ToastProvider>
    )

    await waitFor(() => {
      expect(screen.getByText(/High Cost Per Acquisition \(CPA\)/i)).toBeTruthy()
    })

    fireEvent.change(screen.getByLabelText("Reason for high_cpa"), {
      target: { value: "Adding negative keywords reduces wasted spend on irrelevant clicks and lowers CPA." },
    })
    fireEvent.click(screen.getByRole("button", { name: /Save Optimisation Decisions/i }))
    await waitFor(() => expect(saveSpy).toHaveBeenCalled())

    fireEvent.click(screen.getByRole("button", { name: /Run Re-Simulation & Compare/i }))
    await waitFor(() => expect(resimSpy).toHaveBeenCalled())

    expect(screen.getByText(/Before & After Comparison \(Run #1 vs Run #2\)/i)).toBeTruthy()
    expect(screen.getByText(/Decision Evaluation Score: 92 \/ 100/i)).toBeTruthy()
  })
})
