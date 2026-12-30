import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { describe, expect, it, vi } from "vitest"
import { ToastProvider } from "@/components/ui/toast"
import { ApiError, apiClient } from "@/services/apiClient"
import type { LearningPlayerPayload } from "@/types/learning"
import { ModuleWorkspacePage } from "../ModuleWorkspacePage"

vi.mock("@/app/AuthContext", () => ({
  useAuth: () => ({ logout: vi.fn() }),
}))

vi.mock("@/app/ProgressionContext", () => ({
  useProgression: () => ({
    overview: { current_module_number: 10 },
    refreshOverview: vi.fn(),
  }),
}))

vi.mock("@/features/ai-tools/AIToolsWorkspace", () => ({
  AIToolsWorkspace: () => <div>Mock AI Tools Workspace</div>,
}))

vi.mock("@/features/activities/ActivityEngine", () => ({
  ActivityEngine: () => <div>Mock Activity Engine</div>,
}))

function buildModule10Player(currentStep = "guided_practice", completed = false): LearningPlayerPayload {
  return {
    course_title: "Digital Marketing with AI Agents",
    has_content: true,
    learning_units: [
      {
        id: "u1",
        order_index: 1,
        title: "Unit 1: Intro",
        unit_type: "concept",
        content_markdown: "",
        real_world_examples: [],
        ai_agent_connection: "",
        key_takeaways: [],
        content_blocks: [{ type: "text", body: "AI fundamentals content." }],
        interactive_config: { activities: [] },
      },
    ],
    module: {
      module_number: 10,
      title: "AI Fundamentals for Marketers",
      phase_number: 2,
      phase_title: "Understand & Apply AI",
      status: "in_progress",
      is_read_only: false,
      current_step: currentStep,
      completed_steps: ["business_scenario", "concept_explanation", "interactive_tool_tour"],
      attempt_count: 0,
      passing_score: 70,
      attempts: [],
      steps: [
        { order_index: 1, step_type: "business_scenario", label: "Business Scenario", status: "completed", display_label: "Completed", activity_state: {}, completed_at: null },
        { order_index: 2, step_type: "concept_explanation", label: "Concept Explanation", status: "completed", display_label: "Completed", activity_state: {}, completed_at: null },
        { order_index: 3, step_type: "interactive_tool_tour", label: "Interactive Tool Tour", status: "completed", display_label: "Completed", activity_state: {}, completed_at: null },
        { order_index: 4, step_type: "guided_practice", label: "Guided Practice", status: completed ? "completed" : "in_progress", display_label: completed ? "Completed" : "In progress", activity_state: {}, completed_at: null },
        { order_index: 5, step_type: "independent_challenge", label: "Independent Challenge", status: "not_started", display_label: "Not started", activity_state: {}, completed_at: null },
      ],
    },
  }
}

describe("Module 10 Progression Gate (P-001)", () => {
  it("blocks advancement on 409 Conflict, shows pending workspace & navigation actions, and advances once resolved", async () => {
    vi.spyOn(apiClient, "getLearningPlayer").mockResolvedValue(buildModule10Player("guided_practice", false))

    const completeSpy = vi
      .spyOn(apiClient, "completeLearningStep")
      .mockRejectedValueOnce(
        new ApiError(
          "Complete the AI Tools Exploration Workspace before advancing.",
          409,
          {
            can_advance: false,
            reason: "required_workspace_incomplete",
            pending_workspaces: ["ai_tools_exploration"],
            message: "Complete the AI Tools Exploration Workspace before advancing.",
          }
        )
      )
      .mockResolvedValueOnce(buildModule10Player("independent_challenge", true).module)

    render(
      <ToastProvider>
        <MemoryRouter initialEntries={["/modules/10"]}>
          <Routes>
            <Route path="/modules/:moduleNumber" element={<ModuleWorkspacePage />} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    )

    await waitFor(() => {
      expect(screen.getByText(/Mock AI Tools Workspace/i)).toBeTruthy()
    })

    // First click returns 409 Conflict
    fireEvent.click(screen.getByRole("button", { name: /Complete & Next/i }))
    await waitFor(() => {
      expect(screen.getByText(/Required Workspace Incomplete/i)).toBeTruthy()
    })
    expect(screen.getByText(/Pending: ai tools exploration/i)).toBeTruthy()
    expect(screen.getByRole("button", { name: /Go to Required Workspace/i })).toBeTruthy()
    expect(screen.getByRole("button", { name: /Refresh Completion Status/i })).toBeTruthy()

    // Second click (after workspace completed) succeeds
    fireEvent.click(screen.getByRole("button", { name: /Complete & Next/i }))
    await waitFor(() => expect(completeSpy).toHaveBeenCalledTimes(2))
    expect(screen.queryByText(/Required Workspace Incomplete/i)).toBeNull()
  })
})
