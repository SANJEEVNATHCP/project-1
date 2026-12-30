import "@testing-library/jest-dom/vitest"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { renderHook, act } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { DecisionPanel, ExpandablePanel, SimMultiSelect, SimSlider, SimTabs, StepWorkflow } from "../components/controls"
import { FeedbackPanel, KpiCard, ProcessingPanel } from "../components/results"
import { SimulationWorkspace } from "../components/SimulationWorkspace"
import { useSimulationDraft } from "../hooks/useSimulationDraft"
import { workspaceTypeFor } from "../workspaces/typeWorkspaces"
import type { SimulationDetail } from "../types"

const SIM: SimulationDetail = {
  id: "1", simulation_id: "campaign-budget-calculator", slug: "campaign-budget-calculator",
  name: "Budget Calculator", description: "Estimate campaign outcomes", phase_id: 1, phase_number: 1,
  module_id: "m6", module_number: 6, module_title: "Google Ads", simulation_type: "budget_calculator",
  engine_key: "budget_calculator", learning_objectives: [], instructions: { steps: ["Configure", "Run"] },
  input_config: {}, output_config: {}, evaluation_criteria: {}, version: 1, status: "active",
  is_accessible: true, is_playable: true, category: "paid_search_supporting",
}

beforeEach(() => localStorage.clear())

describe("interaction components", () => {
  it("slider, multi-select, decision, tabs, expandable all respond", () => {
    const onSlider = vi.fn(); const onMulti = vi.fn(); const onDecision = vi.fn()
    render(<div>
      <SimSlider id="s" label="Score" min={0} max={10} value={5} onChange={onSlider} />
      <SimMultiSelect label="Channels" options={["Email", "Social"]} values={["Email"]} onChange={onMulti} />
      <DecisionPanel title="Choose" options={["A", "B"]} value="A" onChange={onDecision} />
      <SimTabs tabs={[{ id: "1", label: "One", content: <p>first</p> }, { id: "2", label: "Two", content: <p>second</p> }]} />
      <ExpandablePanel title="More info">hidden details</ExpandablePanel>
    </div>)
    fireEvent.change(screen.getByLabelText(/Score/), { target: { value: "8" } })
    expect(onSlider).toHaveBeenCalledWith(8)
    fireEvent.click(screen.getByLabelText(/Social/))
    expect(onMulti).toHaveBeenCalledWith(["Email", "Social"])
    fireEvent.click(screen.getByLabelText(/B/))
    expect(onDecision).toHaveBeenCalledWith("B")
    expect(screen.getByText("first")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("tab", { name: "Two" }))
    expect(screen.getByText("second")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: /More info/ }))
    expect(screen.getByText("hidden details")).toBeInTheDocument()
  })

  it("workflow reorder via keyboard-accessible buttons and add/remove", () => {
    const onChange = vi.fn()
    render(<StepWorkflow steps={["Trigger", "Log"]} available={["Execute"]} onChange={onChange} />)
    fireEvent.click(screen.getByRole("button", { name: "Move Log up" }))
    expect(onChange).toHaveBeenCalledWith(["Log", "Trigger"])
    fireEvent.click(screen.getByRole("button", { name: "+ Execute" }))
    expect(onChange).toHaveBeenLastCalledWith(["Trigger", "Log", "Execute"])
  })
})

describe("results components", () => {
  it("KPI, feedback and processing states render; failed offers retry", () => {
    const onRetry = vi.fn()
    const { rerender } = render(<div><KpiCard label="ROAS" value="2.4x" /><ProcessingPanel status="execution_failed" onRetry={onRetry} /></div>)
    expect(screen.getByText("ROAS")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Retry" }))
    expect(onRetry).toHaveBeenCalled()
    rerender(<ProcessingPanel status="processing" />)
    expect(screen.getByText(/Processing/)).toBeInTheDocument()
    rerender(<FeedbackPanel tone="success" messages={["Done"]} />)
    expect(screen.getByText("Done")).toBeInTheDocument()
  })
})

describe("workspace layout + permissions", () => {
  it("shows header, steps and disables run when not accessible", () => {
    render(
      <SimulationWorkspace
        simulation={{ ...SIM, is_accessible: false }} steps={[{ id: "a", label: "Configure" }, { id: "b", label: "Run" }]}
        currentStep={0} onStepChange={() => undefined} workspace={<p>controls here</p>}
        runStatus="waiting" onRun={() => undefined} isRunning={false} canSubmit={false} saveStatus="unsaved" />,
    )
    expect(screen.getByRole("heading", { name: "Budget Calculator" })).toBeInTheDocument()
    expect(screen.getByText(/Unsaved changes/)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Run Simulation" })).toBeDisabled()
    expect(screen.getByText(/Locked/)).toBeInTheDocument()
  })
})

describe("draft save/restore", () => {
  it("autosaves to localStorage and restores inputs + step after remount", async () => {
    const { result, unmount } = renderHook(() =>
      useSimulationDraft("test-sim", { monthly_budget: 1000 }))
    act(() => result.current.setInputs({ monthly_budget: 7777 }))
    act(() => result.current.changeStep(2))
    await waitFor(() => expect(localStorage.getItem("sim-draft:test-sim")).toContain("7777"))
    unmount()
    const restored = renderHook(() => useSimulationDraft("test-sim", { monthly_budget: 1000 }))
    expect(restored.result.current.inputs.monthly_budget).toBe(7777)
    expect(restored.result.current.step).toBe(2)
  })
})

describe("workspace type mapping A-F", () => {
  it("maps categories to types", () => {
    expect(workspaceTypeFor({ ...SIM, category: "paid_search" })).toBe("A")
    expect(workspaceTypeFor({ ...SIM, category: "website_cro" })).toBe("B")
    expect(workspaceTypeFor({ ...SIM, category: "analytics" })).toBe("C")
    expect(workspaceTypeFor({ ...SIM, category: "strategy" })).toBe("D")
    expect(workspaceTypeFor({ ...SIM, category: "workflow_automation" })).toBe("E")
    expect(workspaceTypeFor({ ...SIM, category: "prompt_engineering" })).toBe("F")
  })
})
