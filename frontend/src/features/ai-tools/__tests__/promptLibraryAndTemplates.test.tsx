import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { ToastProvider } from "@/components/ui/toast"
import { apiClient } from "@/services/apiClient"
import type { PromptTemplateData, StudentLibraryEntryData } from "@/types/promptLab"
import { PromptLabWorkspace } from "../prompt-lab/PromptLabWorkspace"

const MOCK_TEMPLATE: PromptTemplateData = {
  id: "tpl-1",
  slug: "product-description",
  order_index: 3,
  name: "Product Description Prompt",
  category: "seo_content",
  category_label: "SEO and Content Marketing",
  description: "Create a scannable product description.",
  marketing_objective: "Improve product clarity",
  target_audience: "[TARGET_AUDIENCE]",
  role: "E-commerce copywriter for [BRAND_NAME].",
  task_instruction: "Write a description for [PRODUCT_NAME].",
  context: "Facts: [PRODUCT_FEATURES].",
  constraints: "No medical claims.",
  output_format: "headings",
  output_format_label: "Headings and sections",
  recommended_method: "zero_shot",
  variables: [
    { key: "BRAND_NAME", label: "Brand Name", placeholder: "GreenLeaf Naturals", required: true, default_example: "GreenLeaf Naturals" },
    { key: "PRODUCT_NAME", label: "Product Name", placeholder: "Aloe Vera Face Gel", required: true, default_example: "Aloe Vera Face Gel" },
  ],
  example_completed_prompt: "Example prompt",
  when_to_use: "Use on product pages.",
  common_mistakes: "Omitting verified facts.",
}

const MOCK_LIB_ENTRY: StudentLibraryEntryData = {
  id: "lib-1",
  title: "My Saved Aloe Prompt",
  description: "Product page copy",
  category: "seo_content",
  category_label: "SEO and Content Marketing",
  task_id: "t1",
  task_title: "Product Description Generation",
  source_template_id: "tpl-1",
  source_template_name: "Product Description Prompt",
  source_prompt_id: null,
  role: "Digital marketing copywriter",
  task_instruction: "Write Aloe Vera Face Gel description.",
  context: "GreenLeaf Naturals skincare.",
  constraints: "Max 100 words.",
  output_format: "headings",
  output_format_label: "Headings and sections",
  prompting_method: "zero_shot",
  few_shot_examples: [],
  combined_prompt: "[ROLE] Digital marketing copywriter",
  tags: ["aloe-gel"],
  is_favourite: false,
  is_archived: false,
  reused_count: 0,
  created_at: "2026-12-30T10:00:00Z",
  updated_at: "2026-12-30T10:00:00Z",
}

describe("Module 11 Template Catalogue & Student Prompt Library", () => {
  it("populates a template, opens it in Prompt Lab, and manages library entries", async () => {
    vi.spyOn(apiClient, "getModule11PromptLabTasks").mockResolvedValue({
      execution_mode: "SIMULATED",
      live_provider_configured: false,
      tasks: [],
      progress: {
        total_versions_saved: 0,
        demonstration_runs_count: 0,
        refinements_count: 0,
        final_prompts_selected_count: 0,
        lab_completed: false,
      },
    })
    vi.spyOn(apiClient, "getModule11Templates").mockResolvedValue({
      categories: [{ value: "seo_content", label: "SEO and Content Marketing" }],
      templates: [MOCK_TEMPLATE],
    })
    vi.spyOn(apiClient, "populateModule11Template").mockResolvedValue({
      template_id: "tpl-1",
      template_name: "Product Description Prompt",
      category: "seo_content",
      variables: { BRAND_NAME: "GreenLeaf Naturals", PRODUCT_NAME: "Aloe Vera Face Gel" },
      role: "E-commerce copywriter for GreenLeaf Naturals.",
      task_instruction: "Write a description for Aloe Vera Face Gel.",
      context: "Facts: lightweight daily gel.",
      constraints: "No medical claims.",
      output_format: "headings",
      output_format_label: "Headings and sections",
      prompting_method: "zero_shot",
      combined_prompt: "[ROLE] E-commerce copywriter for GreenLeaf Naturals.",
    })
    vi.spyOn(apiClient, "getModule11Library").mockResolvedValue({
      entries: [MOCK_LIB_ENTRY],
      pagination: { page: 1, page_size: 12, total_items: 1, total_pages: 1 },
      progress: {
        active_entries_count: 1,
        archived_entries_count: 0,
        favourites_count: 0,
        templates_used_count: 1,
        reused_entries_count: 0,
      },
    })
    const reuseSpy = vi.spyOn(apiClient, "reuseModule11LibraryEntry").mockResolvedValue({
      entry: { ...MOCK_LIB_ENTRY, reused_count: 1 },
      lab_payload: {
        task_id: "t1",
        role: MOCK_LIB_ENTRY.role,
        task_instruction: MOCK_LIB_ENTRY.task_instruction,
        context: MOCK_LIB_ENTRY.context,
        constraints: MOCK_LIB_ENTRY.constraints,
        output_format: "headings",
        prompting_method: "zero_shot",
        few_shot_examples: [],
      },
    })

    render(
      <ToastProvider>
        <PromptLabWorkspace />
      </ToastProvider>
    )

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Template Catalogue \(15\)/i })).toBeTruthy()
    })

    // 1. Open Template Catalogue, generate preview, and open in Prompt Lab
    fireEvent.click(screen.getByRole("button", { name: /Template Catalogue \(15\)/i }))
    await waitFor(() => {
      expect(screen.getByText(/Reusable Prompt Template Catalogue/i)).toBeTruthy()
    })
    fireEvent.click(screen.getByRole("button", { name: /Generate Prompt Preview/i }))
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Open in Prompt Lab/i })).toBeTruthy()
    })
    fireEvent.click(screen.getByRole("button", { name: /Open in Prompt Lab/i }))
    await waitFor(() => {
      expect(screen.getByText(/\[ROLE\] E-commerce copywriter for GreenLeaf Naturals\./i)).toBeTruthy()
    })

    // 2. Open My Prompt Library & reuse saved entry in Prompt Lab
    fireEvent.click(screen.getByRole("button", { name: /My Prompt Library/i }))
    await waitFor(() => {
      expect(screen.getByText(/My Saved Aloe Prompt/i)).toBeTruthy()
    })
    fireEvent.click(screen.getByRole("button", { name: /Reuse in Prompt Lab/i }))
    await waitFor(() => expect(reuseSpy).toHaveBeenCalledWith("lib-1"))
    expect(screen.getByText(/\[ROLE\] Digital marketing copywriter/i)).toBeTruthy()
  })
})
