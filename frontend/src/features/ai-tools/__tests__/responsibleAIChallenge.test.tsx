import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { apiClient } from "@/services/apiClient"
import type {
  ResponsibleAIAttemptData,
  ResponsibleAIChallengeDetail,
  ResponsibleAIChallengeSummary,
  ResponsibleAIProgressData,
} from "@/types/aiTools"
import { ResponsibleAIChallenge } from "../responsible-ai/ResponsibleAIChallenge"

const CHALLENGES: ResponsibleAIChallengeSummary[] = [
  {
    id: "ch-1",
    slug: "identify-incorrect-information",
    order_index: 1,
    title: "Challenge 1 — Identify Incorrect Information",
    challenge_type: "statement_classification",
    max_points: 15,
    status: "opened",
    latest_score: 0,
  },
]

const DETAIL: ResponsibleAIChallengeDetail = {
  id: "ch-1",
  slug: "identify-incorrect-information",
  order_index: 1,
  title: "Challenge 1 — Identify Incorrect Information",
  challenge_type: "statement_classification",
  max_points: 15,
  introduction: "Separate supported facts, contradicted claims, and unverifiable claims.",
  learning_objectives: ["Distinguish unsupported from contradicted claims."],
  supplied_evidence: ["Product: Aloe Vera Face Gel", "No launch year supplied."],
  items: [
    { id: "c1_s1", statement: "Aloe Vera Face Gel is a lightweight gel." },
    { id: "c1_s3", statement: "Launched in 2019 in 14 countries." },
  ],
  rubric: { takeaway: "Missing evidence does not prove a claim is false." },
}

const PROGRESS: ResponsibleAIProgressData = {
  total_challenges: 6,
  challenges_opened_count: 1,
  challenges_completed_count: 0,
  total_score: 0,
  max_possible_score: 100,
  attempts_count: 0,
  individual_scores: {},
  final_review_completed: false,
}

describe("ResponsibleAIChallenge", () => {
  it("loads challenges, displays supplied evidence, submits classifications, and renders feedback", async () => {
    vi.spyOn(apiClient, "getModule10ResponsibleAIChallenges").mockResolvedValue({
      challenges: CHALLENGES,
      progress: PROGRESS,
    })
    vi.spyOn(apiClient, "getModule10ResponsibleAIChallengeDetail").mockResolvedValue({
      challenge: DETAIL,
      latest_attempt: null,
      attempt_history: [],
    })
    const completedAttempt: ResponsibleAIAttemptData = {
      id: "att-1",
      attempt_number: 1,
      status: "completed",
      submitted_answers: {},
      score: 15,
      feedback: {
        principle: "Fact-Checking & Evidence Verification",
        details: [
          {
            id: "c1_s3",
            statement: "Launched in 2019 in 14 countries.",
            is_correct: true,
            explanation: "Cannot be verified with available information.",
          },
        ],
        takeaway: "Missing evidence does not prove a claim is false.",
      },
      completed_at: "2026-12-30T12:00:00Z",
    }
    const submitSpy = vi.spyOn(apiClient, "submitModule10ResponsibleAIChallenge").mockResolvedValue({
      attempt: completedAttempt,
      progress: { ...PROGRESS, challenges_completed_count: 1, total_score: 15, attempts_count: 1 },
    })

    render(<ResponsibleAIChallenge />)

    await waitFor(() => {
      expect(screen.getByText(/Module 10: Fact-Checking & Responsible AI Challenge/i)).toBeTruthy()
    })
    expect(screen.getByText(/Supplied Evidence & Reference Facts/i)).toBeTruthy()
    expect(screen.getByText(/No launch year supplied/i)).toBeTruthy()

    fireEvent.change(screen.getByLabelText("Classification for c1_s3"), {
      target: { value: "unverifiable" },
    })
    fireEvent.click(screen.getByRole("button", { name: /Submit Classifications/i }))

    await waitFor(() => expect(submitSpy).toHaveBeenCalled())
    expect(screen.getByText(/Score: 15 \/ 15/i)).toBeTruthy()
    expect(screen.getByText(/Cannot be verified with available information/i)).toBeTruthy()
  })
})
