import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { ToastProvider } from "@/components/ui/toast"
import { apiClient } from "@/services/apiClient"
import type { Module11PortfolioData } from "@/types/promptLab"
import { Module11PortfolioPanel } from "../prompt-lab/Module11PortfolioPanel"

const MOCK_PORTFOLIO: Module11PortfolioData = {
  activities_completed: 6,
  total_activities: 6,
  all_activities_completed: true,
  deliverables: [
    { key: "five_component_prompt", title: "Deliverable 1 — Five-Component Prompt", completed: true, detail: "Complete 5-part prompt." },
    { key: "zero_vs_few_shot", title: "Deliverable 2 — Zero-Shot & Few-Shot Comparison", completed: true, detail: "Both methods run." },
    { key: "prompt_refinement", title: "Deliverable 3 — Prompt Refinement Evidence", completed: true, detail: "2 versions + final." },
    { key: "structured_output", title: "Deliverable 4 — Structured Output Prompt", completed: true, detail: "Structured format used." },
    { key: "reusable_library", title: "Deliverable 5 — Reusable Prompt Library", completed: true, detail: "1 saved entry." },
    { key: "responsible_ai_review", title: "Deliverable 6 — Responsible AI Review", completed: false, detail: "Complete human review." },
  ],
  evidence_summary: {
    total_prompts_count: 2,
    has_zero_shot: true,
    has_few_shot: true,
    has_refinement: true,
    has_structured_output: true,
    library_entries_count: 1,
  },
  submission: null,
}

describe("Module11PortfolioPanel", () => {
  it("renders 6 deliverables and submits portfolio with feedback", async () => {
    vi.spyOn(apiClient, "getModule11Portfolio").mockResolvedValue(MOCK_PORTFOLIO)
    const submitSpy = vi.spyOn(apiClient, "submitModule11Portfolio").mockResolvedValue({
      ...MOCK_PORTFOLIO,
      deliverables: MOCK_PORTFOLIO.deliverables.map((d) => ({ ...d, completed: true })),
      submission: {
        id: "sub-1",
        version: 1,
        status: "submitted",
        payload: {
          zero_shot_vs_few_shot_explanation: "Few-shot matched our calm brand tone consistently.",
          refinement_explanation: "Added GreenLeaf context and 100-word limit in V2.",
          responsible_ai_review: "Verified no unsupported cure claims and confirmed human review.",
          human_review_confirmed: true,
        },
        submitted_at: "2026-12-30T14:00:00Z",
        feedback: [
          {
            id: "fb-1",
            source: "system",
            overall_feedback: "Marketing Prompt Engineering Portfolio submitted.",
            strengths: "Demonstrated five-component prompt structure.",
            improvement_areas: "Continue expanding your library.",
            created_at: "2026-12-30T14:00:00Z",
          },
        ],
      },
    })

    render(
      <ToastProvider>
        <Module11PortfolioPanel refreshToken={0} />
      </ToastProvider>
    )

    await waitFor(() => {
      expect(screen.getByText(/Marketing Prompt Engineering Portfolio \(6 Deliverables\)/i)).toBeTruthy()
    })
    expect(screen.getByText(/Activities: 6\/6/i)).toBeTruthy()

    fireEvent.change(screen.getByLabelText(/Deliverable 2 Reflection/i), {
      target: { value: "Few-shot matched our calm brand tone consistently." },
    })
    fireEvent.change(screen.getByLabelText(/Deliverable 3 Reflection/i), {
      target: { value: "Added GreenLeaf context and 100-word limit in V2." },
    })
    fireEvent.change(screen.getByLabelText(/Deliverable 6 — Responsible AI/i), {
      target: { value: "Verified no unsupported cure claims and confirmed human review." },
    })
    fireEvent.click(screen.getByRole("checkbox"))
    fireEvent.click(screen.getByRole("button", { name: /Submit Marketing Prompt Portfolio/i }))

    await waitFor(() => expect(submitSpy).toHaveBeenCalledTimes(1))
    expect(screen.getByText(/Portfolio Submission Feedback/i)).toBeTruthy()
  })
})
