import "@testing-library/jest-dom/vitest"
import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { Stage4Personas, Stage6Swot, Stage9Budget } from "../stages"

describe("Module 01 stage components", () => {
  it("SWOT board adds an item to the right quadrant", () => {
    const onChange = vi.fn()
    render(<Stage6Swot inputs={{ swot: { strengths: ["Existing"] } }} onChange={onChange} />)
    fireEvent.change(screen.getByLabelText(/New Strengths/), { target: { value: "Loyal customers" } })
    // Add button inside the Strengths quadrant (first Add button)
    fireEvent.click(screen.getAllByRole("button", { name: "Add" })[0])
    expect(onChange).toHaveBeenCalledWith({ swot: expect.objectContaining({ strengths: ["Existing", "Loyal customers"] }) })
  })

  it("budget stage shows remaining and flags over-allocation", () => {
    render(
      <Stage9Budget
        inputs={{ channels: [{ name: "SEO", reason: "intent" }], budget_allocation: { SEO: 200000 } }}
        onChange={() => undefined} available={150000} />,
    )
    expect(screen.getByText(/Remaining: ₹-50,000/)).toBeInTheDocument()
    expect(screen.getByText(/over budget/)).toBeInTheDocument()
  })

  it("persona builder adds a persona with 8 fields", () => {
    const onChange = vi.fn()
    render(<Stage4Personas inputs={{ personas: [] }} onChange={onChange} />)
    fireEvent.click(screen.getByRole("button", { name: /Add persona/ }))
    const personas = onChange.mock.calls[0][0].personas
    expect(personas).toHaveLength(1)
    expect(Object.keys(personas[0])).toHaveLength(8)
  })
})
