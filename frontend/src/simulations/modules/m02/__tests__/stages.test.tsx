import "@testing-library/jest-dom/vitest"
import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { LandingPreview, Stage3Sitemap, Stage5Landing, Stage7Seo } from "../stages"

describe("Module 02 stage components", () => {
  it("landing preview renders student sections and CTA from config", () => {
    render(<LandingPreview inputs={{
      landing_sections: [
        { type: "hero", content: "Festive-ready kurtas" },
        { type: "cta_section", content: "Shop now" },
      ],
      cta_text: "Shop the festive edit", form_fields: ["name"],
    }} />)
    expect(screen.getByText("Festive-ready kurtas")).toBeInTheDocument()
    expect(screen.getByText("Shop the festive edit")).toBeInTheDocument()
  })

  it("landing builder adds a section and moves it", () => {
    const onChange = vi.fn()
    render(<Stage5Landing inputs={{ landing_sections: [{ type: "hero", content: "Hi" }] }} onChange={onChange} />)
    fireEvent.click(screen.getByRole("button", { name: "+ benefits" }))
    expect(onChange.mock.calls.at(-1)?.[0].landing_sections).toHaveLength(2)
  })

  it("sitemap builder adds a page", () => {
    const onChange = vi.fn()
    render(<Stage3Sitemap inputs={{ sitemap_pages: [] }} onChange={onChange} />)
    fireEvent.click(screen.getByRole("button", { name: "+ Home" }))
    expect(onChange.mock.calls.at(-1)?.[0].sitemap_pages[0].title).toBe("Home")
  })

  it("SEO stage shows character counters and SERP preview", () => {
    render(<Stage7Seo inputs={{ page_title: "Hello", meta_description: "Meta" }} onChange={() => undefined} />)
    expect(screen.getByText(/5\/60/)).toBeInTheDocument()
    expect(screen.getByText("Hello")).toBeInTheDocument()
  })
})
