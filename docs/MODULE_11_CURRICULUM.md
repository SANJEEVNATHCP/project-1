# Module 11 — Prompt Engineering for Marketing

## 1. Overview
- **Module Number:** 11
- **Module Title:** Prompt Engineering for Marketing
- **Phase:** Phase 2 — Understand & Apply AI
- **Consistent Practice Business:** GreenLeaf Naturals (Botanical Skincare & Aloe Vera Face Gel)
- **Prerequisite:** Mastery of Module 10 (AI Fundamentals for Marketers, score ≥ 70)
- **Progression Target:** Mastery of Module 11 (score ≥ 70) unlocks Module 12 (AI Agent Fundamentals)

## 2. Seven Ordered Learning Units
Seeded idempotently by `Module11SeedService.ensure_module11_seeded()` (`backend/apps/curriculum/module11_seed.py`) and wired into `CurriculumStructureService.ensure_default_course()` and `LearningPlayerService.get_player_payload()`:

1. **Unit 1: Introduction to Prompt Engineering** — Prompt definition, weak vs specific prompts, why context matters, common beginner mistakes, and human review (`knowledge_check`).
2. **Unit 2: The Five Components of an Effective Prompt** — Role, Task, Context, Constraints, and Output Format using the GreenLeaf Naturals Aloe Vera Face Gel example, plus failure modes when each component is missing (`explore_diagram` + `matching`).
3. **Unit 3: Zero-Shot Prompting** — Giving instructions without examples, advantages/limitations, and marketing use cases (`short_response`).
4. **Unit 4: Few-Shot Prompting** — Guiding tone and structure with 1 or 2+ examples inside a prompt (`reveal_card`).
5. **Unit 5: Structured Output Prompting** — Headings, bullet lists, tables, and beginner-friendly JSON key-value pairs (`knowledge_check`).
6. **Unit 6: Prompt Testing and Refinement** — Diagnosing missing context, ambiguous instructions, and conflicting constraints across v1 → v2 → v3 iterations (`sorting`).
7. **Unit 7: Marketing Prompt Applications & Reusable Templates** — Channel templates with `[variable]` placeholders for SEO, Ads, Email, and Analytics (`knowledge_check`).

## 3. Practical Activities (`LearningActivity` — 6 Items)
1. **Diagnose Weak vs Specific Prompts** (`multiple_choice`)
2. **Identify the Five Prompt Components** (`short_answer`)
3. **Write a Zero-Shot Marketing Prompt** (`content_creation`)
4. **Few-Shot Prompting Analysis** (`multiple_choice`)
5. **Convert to a Structured Output Prompt** (`content_creation`)
6. **Refine a Conflicting Prompt** (`short_answer`)

## 4. Mastery Assessment (`AssessmentQuestion` — 5 Items, 100 Marks, Passing ≥ 70)
1. Why brand context and constraints improve marketing prompts (20 marks)
2. Five components of an effective prompt (20 marks)
3. Few-shot vs zero-shot prompting (20 marks)
4. Why marketers request structured outputs (tables / JSON) (20 marks)
5. Diagnosing conflicting constraints in a Google Search headline prompt (20 marks)

## 5. Verification
- **Backend (`apps/learning/test_module11.py` + Phase 2 suite):** 24/24 tests passed.
- **Django Checks:** `manage.py check` and `manage.py makemigrations --check --dry-run` passed with no issues.
- **Frontend:** `npm run build` (`tsc -b && vite build`) passed; `npx vitest run` passed 17/18 files (35/35 Phase 2 and core tests passed; 1 unrelated failure in `src/simulations/modules/m02/__tests__/stages.test.tsx`).
