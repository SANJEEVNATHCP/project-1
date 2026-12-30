import { expect, test } from "@playwright/test"

const API_BASE = "http://127.0.0.1:8000/api/v1"

test.describe("Module 10 End-to-End Learning Journey (P-001 & P-002)", () => {
  test("Tests A-G: access control, units, 3 workspaces, 409 progression gates, mastery, and Module 11 unlock", async ({
    page,
    request,
  }) => {
    const unique = Date.now()
    const email = `e2e_m10_${unique}@example.com`
    const password = "StrongPassword#2026"

    // --- Test A: Register student & verify Module 10 is locked initially ---
    const regRes = await request.post(`${API_BASE}/auth/register/`, {
      data: {
        full_name: "Playwright M10 Student",
        email,
        password,
        password_confirm: password,
      },
    })
    expect(regRes.status()).toBe(201)
    const regData = await regRes.json()
    const token = regData.tokens.access

    const lockedPlayer = await request.get(`${API_BASE}/learning/modules/10/player/`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    expect(lockedPlayer.status()).toBe(403)

    // Complete Modules 01-09 via progression API fixtures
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
      const comp = await request.post(`${API_BASE}/progress/modules/${modNum}/complete/`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      expect(comp.status()).toBe(200)
    }

    page.on("pageerror", (err) => console.log("PAGEERROR:", err.message))
    page.on("response", async (res) => {
      if (res.status() >= 400) {
        console.log("HTTP_ERR:", res.status(), res.url(), await res.text().catch(() => ""))
      }
    })
    // Log in through the browser UI
    await page.goto("/login")
    await page.getByLabel(/email/i).fill(email)
    await page.locator("#login-password").fill(password)
    await page.getByRole("button", { name: /sign in/i }).click()
    await expect(page).toHaveURL(/\/(dashboard|onboarding)/)
    if (page.url().includes("/onboarding")) {
      await page.getByRole("button", { name: /continue to student dashboard/i }).click()
      await expect(page).toHaveURL(/\/dashboard/)
    }
    await expect(page.getByRole("button", { name: "Continue Learning" })).toBeVisible()

    // --- Test B: Open Module 10 & verify learning units in order ---
    await page.goto("/modules/10")
    await expect(page.getByText(/AI Fundamentals for Marketers/i)).toBeVisible()
    await expect(page.getByText(/Artificial Intelligence \(AI\) refers to computer systems/i)).toBeVisible()

    // Advance Steps 1 -> 2 -> 3 -> 4 (guided_practice)
    await page.getByRole("button", { name: /Complete & Next/i }).click()
    await expect(page.getByText(/Step 2 of 10/i)).toBeVisible()
    await page.getByRole("button", { name: /Complete & Next/i }).click()
    await expect(page.getByText(/Step 3 of 10/i)).toBeVisible()
    await page.getByRole("button", { name: /Complete & Next/i }).click()
    await expect(page.getByText(/Step 4 of 10/i)).toBeVisible()
    await expect(page.getByText(/Module 10: AI Tools Exploration Workspace/i)).toBeVisible()

    // --- Test F (Gate 1) & Test C: Attempt advance before completing AI Tools Exploration -> blocked ---
    await page.getByRole("button", { name: /Complete & Next/i }).click()
    await expect(page.getByText(/Required Workspace Incomplete/i)).toBeVisible()

    await page.getByRole("button", { name: /Run Guided Demo/i }).click()
    await expect(page.getByText("Simulated Demo Output", { exact: true })).toBeVisible()

    await page.getByLabel("What this tool category does").fill("Drafts marketing product copy.")
    await page.getByLabel("One marketing task it can help with").fill("Writing Aloe Vera Face Gel descriptions.")
    await page.getByLabel("One important limitation").fill("May hallucinate clinical claims.")
    await page.getByLabel("One situation where human review is required").fill("Verify product ingredients and facts.")
    await page.getByRole("button", { name: /Save Reflection/i }).click()
    await expect(page.getByText(/1\/6 categories reflected/i)).toBeVisible()

    // Retry advancement -> succeeds into Step 5 (independent_challenge)
    await page.getByRole("button", { name: /Complete & Next/i }).click()
    await expect(page.getByText(/Module 10: AI Output Comparison & Evaluation/i)).toBeVisible()

    // --- Test F (Gate 2) & Test D: Attempt advance before completing Comparison -> blocked ---
    await page.getByRole("button", { name: /Complete & Next/i }).click()
    await expect(page.getByText(/Required Workspace Incomplete/i)).toBeVisible()

    await page.getByRole("button", { name: /Save Ratings & Calculate Average/i }).click()
    await expect(page.getByText(/Transparent Score Breakdown/i)).toBeVisible()

    await page.getByLabel("Additional information required").fill("Lab testing certificates and full ingredient list.")
    await page.getByRole("button", { name: /Submit Claim Verification/i }).click()
    await expect(page.getByText(/Identified .* claim classifications accurately/i)).toBeVisible()

    await page.getByLabel("Selection reason").fill("Sample Output A sticks to supplied facts without unverified claims.")
    await page.getByLabel("Identified weakness").fill("Needs a stronger product page CTA.")
    await page.getByLabel("Required changes").fill("Add a Shop Now button.")
    await page.getByRole("button", { name: /Submit Final Comparison Decision/i }).click()
    await expect(page.getByText(/Comparison Evaluation Feedback/i)).toBeVisible()

    // Retry advancement -> Step 6 (deliverable_submission) -> Step 7 (simulated_results)
    await page.getByRole("button", { name: /Complete & Next/i }).click()
    await expect(page.getByText(/Module 10: Fact-Checking & Responsible AI Challenge/i)).toBeVisible()
    await page.getByRole("button", { name: /Complete & Next/i }).click()

    // --- Test F (Gate 3) & Test E: Blocked on simulated_results until all 6 Responsible AI challenges completed ---
    await page.getByRole("button", { name: /Complete & Next/i }).click()
    await expect(page.getByText(/Required Workspace Incomplete/i)).toBeVisible()

    // Challenge 1
    await page.getByLabel("Classification for c1_s2").selectOption("contradicted")
    await page.getByLabel("Classification for c1_s3").selectOption("unverifiable")
    await page.getByRole("button", { name: /Submit Classifications/i }).click()
    await expect(page.getByText(/Score: 15 \/ 15/i)).toBeVisible()

    // Challenge 2
    await page.getByRole("button", { name: /Verify Marketing Claims/i }).click()
    await page.getByLabel("Claim status for c2_m2").selectOption("reject_or_rewrite")
    await page.getByLabel("Problem for c2_m2").fill("Unverified cure and certification claims.")
    await page.getByLabel("Rewrite for c2_m2").fill("Lightweight aloe vera gel for daily skincare.")
    await page.getByRole("button", { name: /Submit Claim Review & Rewrites/i }).click()
    await expect(page.getByText(/Score: 20 \/ 20/i)).toBeVisible()

    // Challenge 3
    await page.getByRole("button", { name: /Identify Bias/i }).click()
    await page.getByLabel("Why biased").fill("Stereotypes age and income without evidence.")
    await page.getByLabel("Missing evidence").fill("Adult skincare survey data.")
    await page.getByLabel("Inclusive rewrite").fill("Target adults interested in lightweight skincare without age bias.")
    await page.getByRole("button", { name: /Submit Bias Evaluation/i }).click()
    await expect(page.getByText(/Score: 15 \/ 15/i)).toBeVisible()

    // Challenge 4
    await page.getByRole("button", { name: /Protect Privacy/i }).click()
    await page.getByLabel("Privacy category for c4_p2").selectOption("business_confidential")
    await page.getByLabel("Safe to share c4_p2").selectOption("false")
    await page.getByLabel("Privacy category for c4_p3").selectOption("personal")
    await page.getByLabel("Safe to share c4_p3").selectOption("false")
    await page.getByLabel("Privacy category for c4_p4").selectOption("highly_sensitive_credentials")
    await page.getByLabel("Safe to share c4_p4").selectOption("false")
    await page.getByRole("button", { name: /Submit Privacy Classifications/i }).click()
    await expect(page.getByText(/Score: 15 \/ 15/i)).toBeVisible()

    // Challenge 5
    await page.getByRole("button", { name: /Copyright and Content Responsibility/i }).click()
    await page.getByLabel("Copyright decision for c5_c1").selectOption("1")
    await page.getByRole("button", { name: /Submit Copyright Decisions/i }).click()
    await expect(page.getByText(/Score: 15 \/ 15/i)).toBeVisible()

    // Challenge 6
    await page.getByRole("button", { name: /Human Review and Responsible Publishing/i }).click()
    await expect(page.getByText(/Final 10-Point Responsible AI Pre-Publication Checklist/i)).toBeVisible()
    const checkboxes = page.getByRole("checkbox")
    const cbCount = await checkboxes.count()
    expect(cbCount).toBeGreaterThanOrEqual(10)
    for (let i = 0; i < cbCount; i++) {
      await checkboxes.nth(i).check({ force: true })
    }
    await page
      .getByLabel("Important issue explanation")
      .fill("Unverified dermatologist cure claim and customer email privacy risk require human review.")
    await page.getByRole("button", { name: /Complete Responsible AI Review/i }).click()
    await expect(page.getByText(/100\/100 pts/i)).toBeVisible()

    // Retry advancement -> enters assessment_feedback
    await page.getByRole("button", { name: /Complete & Next/i }).click()

    // --- Test G: Module 10 Assessment (<70 fails, >=70 passes & unlocks Module 11) ---
    // Failing score (0/100) keeps Module 11 locked
    await page.getByRole("button", { name: /Start Assessment/i }).click()
    for (let q = 0; q < 5; q++) {
      await page.locator('input[type="radio"]').first().check()
      if (q < 4) {
        await page.getByRole("button", { name: "Next", exact: true }).click()
      }
    }
    await page.getByRole("button", { name: /Review Answers/i }).click()
    await page.getByRole("button", { name: /Submit Assessment/i }).click()
    await page.getByRole("button", { name: /Submit Now/i }).click()
    await expect(page.getByText(/0% — Not Passed/i)).toBeVisible()

    const m11StillLocked = await request.get(`${API_BASE}/learning/modules/11/player/`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    expect(m11StillLocked.status()).toBe(403)

    // Passing score (100/100) -> unlocks Module 11 and persists after browser refresh
    await page.getByRole("button", { name: /Retry Assessment/i }).click()
    for (let q = 0; q < 5; q++) {
      await page.locator('input[type="radio"]').nth(1).check()
      if (q < 4) {
        await page.getByRole("button", { name: "Next", exact: true }).click()
      }
    }
    await page.getByRole("button", { name: /Review Answers/i }).click()
    await page.getByRole("button", { name: /Submit Assessment/i }).click()
    await page.getByRole("button", { name: /Submit Now/i }).click()
    await expect(page.getByText(/100% — Passed/i)).toBeVisible()

    await page.getByRole("button", { name: /Complete Module 10/i }).click()
    await expect(page).toHaveURL(/\/(dashboard|onboarding)/)
    if (page.url().includes("/onboarding")) {
      await page.getByRole("button", { name: /continue to student dashboard/i }).click()
      await expect(page).toHaveURL(/\/dashboard/)
    }
    await expect(page.getByRole("button", { name: "Continue Learning" })).toBeVisible()

    await page.reload()
    const m11Unlocked = await request.get(`${API_BASE}/learning/modules/11/player/`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    expect(m11Unlocked.status()).toBe(200)
  })
})
