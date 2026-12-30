import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { apiClient } from "@/services/apiClient"
import type {
  ComparisonCriterion,
  ComparisonProgressData,
  ComparisonScenarioDetail,
  StudentComparisonSubmissionData,
} from "@/types/aiTools"
import { AIOutputComparisonWorkspace } from "../comparisons/AIOutputComparisonWorkspace"

const CRITERIA: ComparisonCriterion[] = [
  { key: "relevance", label: "Relevance", question: "Answers the task?", explanation: "Task alignment." },
  { key: "accuracy", label: "Accuracy", question: "Supported by facts?", explanation: "No hallucinations." },
]

const SCENARIO_DETAIL: ComparisonScenarioDetail = {
  id: "sc-1",
  slug: "product-description",
  order_index: 1,
  title: "Scenario A — Product Description",
  learning_objectives: ["Spot unsupported claims"],
  scenario_context: "GreenLeaf Naturals is launching Aloe Vera Face Gel.",
  task_description: "Write a product description for Aloe Vera Face Gel.",
  common_prompt: "Write a product description for GreenLeaf Naturals Aloe Vera Face Gel.",
  supplied_facts: ["Product name: Aloe Vera Face Gel", "No clinical test results supplied"],
  focus_criteria: ["Accuracy", "Brand tone"],
  claim_verification: {
    statements: [
      {
        id: "stmt_1",
        text: "Clinically proven to cure acne.",
        expected_category: "do_not_publish",
        explanation: "No clinical tests supplied.",
      },
    ],
    required_additional_info: "Lab testing certificates.",
  },
  outputs: [
    {
      id: "out-a",
      label: "Sample Output A",
      order_index: 1,
      content_text: "Lightweight Aloe Vera Face Gel for daily hydration.",
      is_simulated: true,
      disclaimer: "Simulated educational example (Demo Mode).",
      educational_notes: "",
      strengths: ["Accurate"],
      weaknesses: ["Could add CTA"],
    },
    {
      id: "out-b",
      label: "Sample Output B",
      order_index: 2,
      content_text: "Clinically proven miracle cure!",
      is_simulated: true,
      disclaimer: "Simulated educational example (Demo Mode).",
      educational_notes: "",
      strengths: ["Persuasive"],
      weaknesses: ["Unsupported claim"],
    },
  ],
}

const BASE_SUB: StudentComparisonSubmissionData = {
  id: "sub-1",
  status: "opened",
  ratings: {},
  evidence_comments: {},
  calculated_scores: {},
  claim_verification: {},
  final_selection: {},
  feedback: {},
  submitted_at: null,
}

const PROGRESS: ComparisonProgressData = {
  total_scenarios: 5,
  scenarios_opened_count: 1,
  evaluations_completed_count: 0,
  verifications_completed_count: 0,
  decisions_submitted_count: 0,
  completion_percent: 0,
}

describe("AIOutputComparisonWorkspace", () => {
  it("renders side-by-side simulated outputs, calculates scores, verifies claims, and submits final decision", async () => {
    vi.spyOn(apiClient, "getModule10Comparisons").mockResolvedValue({
      criteria: CRITERIA,
      scenarios: [
        {
          id: "sc-1",
          slug: "product-description",
          order_index: 1,
          title: "Scenario A — Product Description",
          task_description: "Write a product description.",
          outputs_count: 2,
          student_status: "opened",
        },
      ],
    })
    vi.spyOn(apiClient, "getModule10ComparisonProgress").mockResolvedValue(PROGRESS)
    vi.spyOn(apiClient, "getModule10ComparisonDetail").mockResolvedValue({
      scenario: SCENARIO_DETAIL,
      criteria: CRITERIA,
      submission: BASE_SUB,
    })

    const evalSpy = vi.spyOn(apiClient, "evaluateModule10Comparison").mockResolvedValue({
      submission: {
        ...BASE_SUB,
        status: "evaluated",
        calculated_scores: {
          "out-a": {
            label: "Sample Output A",
            average_score: 5,
            max_score: 5,
            rated_criteria_count: 2,
            criterion_scores: { relevance: 5, accuracy: 5 },
            missing_criteria: [],
            note: "Average score does not mean factually accurate.",
          },
        },
      },
    })

    const verifySpy = vi.spyOn(apiClient, "verifyModule10ComparisonClaims").mockResolvedValue({
      submission: {
        ...BASE_SUB,
        status: "verified",
        claim_verification: {
          correct_count: 1,
          total_statements: 1,
          feedback_summary: "Identified 1/1 claim classifications accurately.",
          results: [
            {
              id: "stmt_1",
              text: "Clinically proven to cure acne.",
              student_choice: "do_not_publish",
              expected_category: "do_not_publish",
              is_correct: true,
              explanation: "No clinical tests supplied.",
            },
          ],
        },
      },
    })

    const submitSpy = vi.spyOn(apiClient, "submitModule10ComparisonDecision").mockResolvedValue({
      submission: {
        ...BASE_SUB,
        status: "submitted",
        feedback: {
          selected_output_label: "Sample Output A",
          average_scores: { "Sample Output A": 5 },
          strengths_and_weaknesses: [
            { label: "Sample Output A", strengths: ["Accurate"], weaknesses: ["Could add CTA"] },
          ],
          unsupported_claims_identified: ["Clinically proven to cure acne."],
          missing_evaluation_criteria: [],
          human_judgement_explanation: "Human judgement is essential to verify facts.",
        },
      },
      progress: { ...PROGRESS, decisions_submitted_count: 1, completion_percent: 20 },
    })

    render(<AIOutputComparisonWorkspace />)

    await waitFor(() => {
      expect(screen.getByText(/Module 10: AI Output Comparison & Evaluation/i)).toBeTruthy()
    })
    expect(screen.getAllByText("Sample Output A").length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText("Sample Output B").length).toBeGreaterThanOrEqual(1)

    fireEvent.click(screen.getByRole("button", { name: /Save Ratings & Calculate Average/i }))
    await waitFor(() => expect(evalSpy).toHaveBeenCalled())
    expect(screen.getByText(/Transparent Score Breakdown/i)).toBeTruthy()

    fireEvent.change(screen.getByLabelText("Additional information required"), {
      target: { value: "Official lab testing certificates." },
    })
    fireEvent.click(screen.getByRole("button", { name: /Submit Claim Verification/i }))
    await waitFor(() => expect(verifySpy).toHaveBeenCalled())

    fireEvent.change(screen.getByLabelText("Selection reason"), {
      target: { value: "Sample Output A sticks to supplied facts and avoids medical claims." },
    })
    fireEvent.change(screen.getByLabelText("Identified weakness"), {
      target: { value: "Needs a stronger product page CTA." },
    })
    fireEvent.change(screen.getByLabelText("Required changes"), {
      target: { value: "Add a clear Shop Now button." },
    })
    fireEvent.click(screen.getByRole("button", { name: /Submit Final Comparison Decision/i }))

    await waitFor(() => expect(submitSpy).toHaveBeenCalled())
    expect(screen.getByText(/Comparison Evaluation Feedback/i)).toBeTruthy()
    expect(screen.getByText(/Why Human Judgement Matters/i)).toBeTruthy()
  })
})
