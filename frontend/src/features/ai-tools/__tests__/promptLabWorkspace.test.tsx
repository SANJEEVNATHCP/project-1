import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { ToastProvider } from "@/components/ui/toast"
import { apiClient } from "@/services/apiClient"
import type { PromptLabPromptData, PromptLabTaskData } from "@/types/promptLab"
import { PromptLabWorkspace } from "../prompt-lab/PromptLabWorkspace"

const MOCK_TASKS: PromptLabTaskData[] = [
  {
    id: "t1",
    slug: "product-description",
    order_index: 1,
    title: "Product Description Generation",
    channel: "E-commerce Product Page",
    business_objective: "Increase product-page clarity",
    target_audience: "Adults seeking lightweight skincare",
    business_context: "GreenLeaf Naturals Aloe Vera Face Gel (100 ml).",
    expected_output: "Friendly description under 100 words.",
    constraints: ["Max 100 words", "Avoid unsupported claims"],
    starter_example: {
      role: "You are an experienced digital marketing content writer.",
      task_instruction: "Write a product description for GreenLeaf Naturals Aloe Vera Face Gel.",
      context: "GreenLeaf Naturals botanical skincare.",
      constraints: "Simple language. Max 100 words. Avoid unsupported medical claims.",
      output_format: "headings",
      few_shot_examples: [
        { input: "Neem Cleanser", output: "Gentle daily cleanse." },
        { input: "Rosewater Mist", output: "Light midday refresh." },
      ],
    },
    saved_versions_count: 0,
    final_prompt_id: null,
  },
]

const MOCK_V1: PromptLabPromptData = {
  id: "p1",
  task_id: "t1",
  task_slug: "product-description",
  task_title: "Product Description Generation",
  task_channel: "E-commerce Product Page",
  version_number: 1,
  parent_prompt_id: null,
  role: "Writer",
  task_instruction: "Write about skincare.",
  context: "Skincare.",
  constraints: "Keep short.",
  output_format: "plain_text",
  output_format_label: "Plain text",
  prompting_method: "zero_shot",
  few_shot_examples: [],
  combined_prompt: "[ROLE] Writer",
  execution_mode: "SIMULATED",
  demonstration_output: "Generic skincare output.",
  evaluation: {
    criteria: [
      { key: "task_clarity", label: "Task Clarity", score: 2, max: 5, reason: "Too brief." },
    ],
    average_score_out_of_5: 2.5,
    overall_score: 50,
    strengths: ["Includes basic structure."],
    missing_info: ["Brand context"],
    improvement_suggestions: ["Add GreenLeaf Naturals context"],
    claims_requiring_review: ["Verify facts before use."],
    disclaimer: "Educational evaluation only.",
  },
  overall_score: 50,
  is_final_selected: false,
  created_at: "2026-12-30T10:00:00Z",
  updated_at: "2026-12-30T10:00:00Z",
}

const MOCK_V2: PromptLabPromptData = {
  ...MOCK_V1,
  id: "p2",
  version_number: 2,
  parent_prompt_id: "p1",
  role: "Digital marketing content writer",
  task_instruction: "Write a product description for Aloe Vera Face Gel.",
  output_format: "json",
  output_format_label: "JSON-style structured output",
  prompting_method: "few_shot",
  overall_score: 92,
  evaluation: {
    ...MOCK_V1.evaluation,
    average_score_out_of_5: 4.6,
    overall_score: 92,
    strengths: ["Strong brand context"],
    missing_info: [],
    improvement_suggestions: [],
  },
}

describe("Module 11 PromptLabWorkspace", () => {
  it("renders builder, updates preview, runs demo, and compares versions", async () => {
    vi.spyOn(apiClient, "getModule11PromptLabTasks").mockResolvedValue({
      execution_mode: "SIMULATED",
      live_provider_configured: false,
      tasks: MOCK_TASKS,
      progress: {
        total_versions_saved: 0,
        demonstration_runs_count: 0,
        refinements_count: 0,
        final_prompts_selected_count: 0,
        lab_completed: false,
      },
    })
    vi.spyOn(apiClient, "getModule11PromptVersions")
      .mockResolvedValueOnce({ prompts: [], progress: { total_versions_saved: 0, demonstration_runs_count: 0, refinements_count: 0, final_prompts_selected_count: 0, lab_completed: false } })
      .mockResolvedValueOnce({ prompts: [MOCK_V2, MOCK_V1], progress: { total_versions_saved: 2, demonstration_runs_count: 2, refinements_count: 1, final_prompts_selected_count: 0, lab_completed: false } })

    vi.spyOn(apiClient, "createAndRunModule11Prompt").mockResolvedValue({
      prompt: MOCK_V2,
      progress: { total_versions_saved: 2, demonstration_runs_count: 2, refinements_count: 1, final_prompts_selected_count: 0, lab_completed: false },
    })
    vi.spyOn(apiClient, "compareModule11Prompts").mockResolvedValue({
      version_1: MOCK_V1,
      version_2: MOCK_V2,
      changed_fields: ["role", "task_instruction"],
      score_delta: 42,
    })

    render(
      <ToastProvider>
        <PromptLabWorkspace />
      </ToastProvider>
    )

    await waitFor(() => {
      expect(screen.getByText(/Module 11: Prompt Engineering & Testing Laboratory/i)).toBeTruthy()
    })

    // Switch to few-shot mode & verify 2 editable examples render
    fireEvent.change(screen.getByLabelText(/Prompting Method/i), { target: { value: "few_shot" } })
    expect(screen.getByLabelText("Example 1 Input")).toBeTruthy()
    expect(screen.getByLabelText("Example 2 Output")).toBeTruthy()

    // Edit Role and verify preview updates
    fireEvent.change(screen.getByLabelText(/1\. Role/i), { target: { value: "Senior Skincare Copywriter" } })
    expect(screen.getByText(/\[ROLE\] Senior Skincare Copywriter/i)).toBeTruthy()

    // Run demonstration
    fireEvent.click(screen.getByRole("button", { name: /Run Demonstration/i }))
    await waitFor(() => {
      expect(screen.getByText(/Demonstration Output — Version 2/i)).toBeTruthy()
    })
    expect(screen.getByText(/Explainable Prompt & Output Evaluation/i)).toBeTruthy()

    // Compare versions
    fireEvent.click(screen.getByRole("button", { name: /Compare Versions/i }))
    await waitFor(() => {
      expect(screen.getByText(/\+42%/i)).toBeTruthy()
    })
  })
})
