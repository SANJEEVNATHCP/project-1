import { expect, test } from "@playwright/test"

const API_BASE = "http://127.0.0.1:8000/api/v1"

test.describe("Module 11 End-to-End Learning Journey", () => {
  test("Journey A: activities, Prompt Lab, Template/Library, Portfolio, Assessment <70 -> >=70, and Module 12 unlock", async ({
    page,
    request,
  }) => {
    const unique = Date.now()
    const email = `e2e_m11_${unique}@example.com`
    const password = "StrongPassword#2026"

    const regRes = await request.post(`${API_BASE}/auth/register/`, {
      data: {
        full_name: "Playwright M11 Student",
        email,
        password,
        password_confirm: password,
      },
    })
    expect(regRes.status()).toBe(201)
    const token = (await regRes.json()).tokens.access

    // Module 11 is locked initially
    expect(
      (
        await request.get(`${API_BASE}/learning/modules/11/player/`, {
          headers: { Authorization: `Bearer ${token}` },
        })
      ).status()
    ).toBe(403)

    // Complete Modules 01-10 via API fixtures (note M10 gates require workspace completion or direct fixture)
    const stepKeys = [
      "business_scenario",
      "concept_explanation",
      "interactive_tool_tour",
      "guided_practice",
      "independent_challenge",
      "deliverable_submission",
      "simulated_results",
    ]
    for (let modNum = 1; modNum <= 9; modNum++) {
      for (const sk of stepKeys) {
        await request.post(`${API_BASE}/progress/modules/${modNum}/steps/${sk}/complete/`, {
          headers: { Authorization: `Bearer ${token}` },
          data: {},
        })
      }
      await request.post(`${API_BASE}/assessments/modules/${modNum}/start/`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      await request.post(`${API_BASE}/assessments/modules/${modNum}/submit/`, {
        headers: { Authorization: `Bearer ${token}` },
        data: { score: 85 },
      })
      await request.post(`${API_BASE}/progress/modules/${modNum}/complete/`, {
        headers: { Authorization: `Bearer ${token}` },
      })
    }

    // Complete Module 10 workspaces + assessment so Module 11 unlocks legitimately
    for (const sk of ["business_scenario", "concept_explanation", "interactive_tool_tour"]) {
      await request.post(`${API_BASE}/progress/modules/10/steps/${sk}/complete/`, {
        headers: { Authorization: `Bearer ${token}` },
        data: {},
      })
    }
    const cats = (
      await (await request.get(`${API_BASE}/module-10/ai-tools/categories/`, { headers: { Authorization: `Bearer ${token}` } })).json()
    ).categories
    await request.post(`${API_BASE}/module-10/ai-tools/explore/`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        category_id: cats[0].id,
        prompt_text: "Write a friendly product description for GreenLeaf Naturals Aloe Vera Face Gel.",
        mode: "demo",
      },
    })
    await request.post(`${API_BASE}/module-10/ai-tools/reflections/`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        category_id: cats[0].id,
        what_category_does: "Drafts copy.",
        marketing_task: "Product copy.",
        important_limitation: "May hallucinate.",
        human_review_situation: "Verify facts.",
      },
    })
    await request.post(`${API_BASE}/progress/modules/10/steps/guided_practice/complete/`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {},
    })
    const compList = await (
      await request.get(`${API_BASE}/module-10/comparisons/`, { headers: { Authorization: `Bearer ${token}` } })
    ).json()
    const scens = compList.scenarios
    const scenDetail = await (
      await request.get(`${API_BASE}/module-10/comparisons/${scens[0].id}/`, { headers: { Authorization: `Bearer ${token}` } })
    ).json()
    const scenOutputs = scenDetail.outputs ?? scenDetail.scenario?.outputs ?? []
    const ratingsA = Object.fromEntries((compList.criteria ?? []).map((c: { key: string }) => [c.key, 5]))
    const ratingsB = Object.fromEntries((compList.criteria ?? []).map((c: { key: string }) => [c.key, 2]))
    await request.post(`${API_BASE}/module-10/comparisons/${scens[0].id}/evaluate/`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        ratings: {
          [scenOutputs[0].id]: ratingsA,
          [scenOutputs[1].id]: ratingsB,
        },
      },
    })
    await request.post(`${API_BASE}/module-10/comparisons/${scens[0].id}/submit/`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        selected_output_id: scenOutputs[0].id,
        selection_reason: "Accurate and brand-consistent without unverified medical claims.",
        identified_weakness: "Needs a stronger call to action.",
        required_changes: "Add Shop Now CTA.",
        human_verification_needed: true,
      },
    })
    await request.post(`${API_BASE}/progress/modules/10/steps/independent_challenge/complete/`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {},
    })
    await request.post(`${API_BASE}/progress/modules/10/steps/deliverable_submission/complete/`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {},
    })
    const rai = (
      await (await request.get(`${API_BASE}/module-10/responsible-ai/challenges/`, { headers: { Authorization: `Bearer ${token}` } })).json()
    ).challenges
    await request.post(`${API_BASE}/module-10/responsible-ai/challenges/${rai[0].id}/submit/`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { classifications: { c1_s1: "supported", c1_s2: "contradicted", c1_s3: "unverifiable" } },
    })
    await request.post(`${API_BASE}/module-10/responsible-ai/claims/review/`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        statuses: { c2_m1: "safe_to_use", c2_m2: "reject_or_rewrite" },
        problems: { c2_m2: "Unverified cure claim." },
        rewrites: { c2_m2: "Lightweight aloe vera gel for daily skincare." },
      },
    })
    await request.post(`${API_BASE}/module-10/responsible-ai/bias/evaluate/`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        selected_assumption_index: 0,
        why_biased: "Stereotypes age and income without evidence.",
        missing_evidence: "Adult skincare survey data.",
        rewrite: "Target adults interested in lightweight skincare without age bias.",
      },
    })
    await request.post(`${API_BASE}/module-10/responsible-ai/privacy/evaluate/`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        classifications: {
          c4_p1: "public",
          c4_p2: "business_confidential",
          c4_p3: "personal",
          c4_p4: "highly_sensitive_credentials",
        },
        share_decisions: { c4_p1: true, c4_p2: false, c4_p3: false, c4_p4: false },
      },
    })
    await request.post(`${API_BASE}/module-10/responsible-ai/challenges/${rai[4].id}/submit/`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { selections: { c5_c1: 1, c5_c2: 0 } },
    })
    await request.post(`${API_BASE}/module-10/responsible-ai/final-review/`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        checked_items: Array(10).fill(true),
        issue_explanation: "Unverified dermatologist cure claim and email privacy risk require human review.",
      },
    })
    await request.post(`${API_BASE}/progress/modules/10/steps/simulated_results/complete/`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {},
    })
    const m10Assess = await (
      await request.get(`${API_BASE}/assessments/modules/10/`, { headers: { Authorization: `Bearer ${token}` } })
    ).json()
    const m10Start = await (
      await request.post(`${API_BASE}/assessments/modules/10/start/`, { headers: { Authorization: `Bearer ${token}` } })
    ).json()
    await request.post(`${API_BASE}/assessments/modules/10/submit/`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        attempt_id: m10Start.attempt_id,
        answers: (m10Assess.questions ?? []).map((q: { id: string }) => ({
          question_id: q.id,
          selected_indices: [1],
        })),
      },
    })
    const m10Comp = await request.post(`${API_BASE}/progress/modules/10/complete/`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    if (m10Comp.status() !== 200) {
      console.log("M10_COMP_ERR:", m10Comp.status(), await m10Comp.text())
    }
    expect(m10Comp.status()).toBe(200)

    // Log in via browser UI & open Module 11
    await page.goto("/login")
    await page.getByLabel(/email/i).fill(email)
    await page.locator("#login-password").fill(password)
    await page.getByRole("button", { name: /sign in/i }).click()
    await expect(page).toHaveURL(/\/(dashboard|onboarding)/)
    if (page.url().includes("/onboarding")) {
      await page.getByRole("button", { name: /continue to student dashboard/i }).click()
      await expect(page).toHaveURL(/\/dashboard/)
    }

    await page.goto("/modules/11")
    await expect(page.getByText(/Prompt Engineering for Marketing/i)).toBeVisible()

    // Advance Steps 1 -> 2 -> 3 -> 4 (guided_practice)
    await page.getByRole("button", { name: /Complete & Next/i }).click()
    await page.getByRole("button", { name: /Complete & Next/i }).click()
    await page.getByRole("button", { name: /Complete & Next/i }).click()
    await expect(page.getByText(/Module 11: Prompt Engineering & Testing Laboratory/i)).toBeVisible()

    // Step 4 -> Step 5 (independent_challenge)
    await page.getByRole("button", { name: /Complete & Next/i }).click()
    // Gate: independent_challenge blocked (409) until all 6 practical activities completed
    await page.getByRole("button", { name: /Complete & Next/i }).click()
    await expect(page.getByText(/Required Workspace Incomplete/i)).toBeVisible()

    // Complete all 6 practical activities via API for deterministic browser E2E speed, then refresh & advance
    const acts = (
      await (await request.get(`${API_BASE}/learning/modules/11/activities/`, { headers: { Authorization: `Bearer ${token}` } })).json()
    ).activities
    const responses = [
      { selected_indices: [1] },
      { text: "Role sets persona, Task sets action, Context gives brand details, Constraints set limits, Output Format defines layout." },
      {
        headline: "Zero-Shot Email Subject Prompt",
        body: "Role: Email marketer. Task: Write subject line for GreenLeaf Naturals Aloe Vera Face Gel. Constraints: Max 45 chars. Get started with Subject + preview.",
      },
      { selected_indices: [0] },
      {
        headline: "Structured SEO Table Prompt",
        body: "Return a markdown table with columns: Keyword, Search Intent, Blog Title for GreenLeaf Naturals Aloe Vera Face Gel. Shop structured outputs.",
      },
      { text: "Conflict: 400 words contradicts 30 chars. Refined: Write 3 Google Search headlines under 30 chars for GreenLeaf Naturals Aloe Vera Face Gel." },
    ]
    for (let i = 0; i < acts.length; i++) {
      const sub = await request.post(`${API_BASE}/learning/modules/11/activities/${acts[i].id}/submit/`, {
        headers: { Authorization: `Bearer ${token}` },
        data: { response_json: responses[i] },
      })
      expect(sub.status()).toBe(200)
    }

    // Advance Step 5 -> Step 6 -> Step 7 (simulated_results)
    await page.getByRole("button", { name: /Complete & Next/i }).click()
    await page.getByRole("button", { name: /Complete & Next/i }).click()

    // Gate on simulated_results: blocked (409) until Prompt Lab + Library + Portfolio submitted
    await page.getByRole("button", { name: /Complete & Next/i }).click()
    await expect(page.getByText(/Required Workspace Incomplete/i)).toBeVisible()

    // Complete Prompt Lab V1 (Zero-Shot), V2 (Few-Shot + Headings), Select Final, Save to Library
    await page.getByRole("button", { name: /Load Weak Draft/i }).click()
    await page.getByRole("button", { name: /Run Demonstration \(Save V1\)/i }).click()
    await expect(page.getByText(/Demonstration Output — Version 1/i)).toBeVisible()

    await page.getByRole("button", { name: /Load Task Starter/i }).click()
    await page.getByLabel(/Prompting Method/i).selectOption("few_shot")
    await page.getByRole("button", { name: /Save New Version & Run Demo/i }).click()
    await expect(page.getByText(/Demonstration Output — Version 2/i)).toBeVisible()

    await page.getByRole("button", { name: /Select as Final Prompt/i }).first().click()
    await expect(page.getByText(/Selected Final/i)).toBeVisible()

    // Save to Library
    await page.getByRole("button", { name: /Save to My Library/i }).click()
    await page.getByLabel("Library prompt title").fill("M11 E2E Aloe Prompt")
    await page.getByRole("button", { name: /Confirm Save to Library/i }).click()
    await expect(page.getByRole("button", { name: /Portfolio Submission \(6 Deliverables\)/i })).toBeVisible()

    // Submit Portfolio
    await page.getByRole("button", { name: /Portfolio Submission \(6 Deliverables\)/i }).click()
    await page.getByLabel(/Deliverable 2 Reflection/i).fill("Few-shot examples kept our 2-sentence brand rhythm consistent.")
    await page.getByLabel(/Deliverable 3 Reflection/i).fill("Added GreenLeaf Naturals context, 100-word limit, and safety constraints.")
    await page.getByLabel(/Deliverable 6 — Responsible AI/i).fill("Verified no unsupported medical claims and confirmed human review before publishing.")
    await page.getByRole("checkbox").check({ force: true })
    await page.getByRole("button", { name: /Submit Marketing Prompt Portfolio/i }).click()
    await expect(page.getByText(/Portfolio Submission Feedback/i)).toBeVisible()

    // Retry advancement -> enters assessment_feedback
    await page.getByRole("button", { name: /Complete & Next/i }).click()

    // Failing assessment (<70) -> shows targeted remediation & keeps Module 12 locked
    await page.getByRole("button", { name: /Start Assessment/i }).click()
    for (let q = 0; q < 7; q++) {
      await page.locator('input[type="radio"]').first().check()
      if (q < 6) {
        await page.getByRole("button", { name: "Next", exact: true }).click()
      }
    }
    await page.getByRole("button", { name: /Review Answers/i }).click()
    await page.getByRole("button", { name: /Submit Assessment/i }).click()
    await page.getByRole("button", { name: /Submit Now/i }).click()
    await expect(page.getByText(/0% — Not Passed/i)).toBeVisible()
    await expect(page.getByText(/Unit 1: Introduction to Prompt Engineering/i)).toBeVisible()

    expect(
      (
        await request.get(`${API_BASE}/learning/modules/12/player/`, {
          headers: { Authorization: `Bearer ${token}` },
        })
      ).status()
    ).toBe(403)

    // Passing assessment (>=70) -> unlocks Module 12
    await page.getByRole("button", { name: /Retry Assessment/i }).click()
    for (let q = 0; q < 7; q++) {
      await page.locator('input[type="radio"]').nth(1).check()
      if (q < 6) {
        await page.getByRole("button", { name: "Next", exact: true }).click()
      }
    }
    await page.getByRole("button", { name: /Review Answers/i }).click()
    await page.getByRole("button", { name: /Submit Assessment/i }).click()
    await page.getByRole("button", { name: /Submit Now/i }).click()
    await expect(page.getByText(/100% — Passed/i)).toBeVisible()

    await page.getByRole("button", { name: /Complete Module 11/i }).click()
    await expect(page).toHaveURL(/\/(dashboard|onboarding)/)

    expect(
      (
        await request.get(`${API_BASE}/learning/modules/12/player/`, {
          headers: { Authorization: `Bearer ${token}` },
        })
      ).status()
    ).toBe(200)
  })
})
