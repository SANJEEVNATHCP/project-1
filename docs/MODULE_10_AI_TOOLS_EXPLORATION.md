# Module 10: AI Tools Exploration Workspace

## 1. Workspace Purpose
Provides an interactive, guided environment inside **Module 10 (AI Fundamentals for Marketers)** where students explore six categories of marketing AI tools using a consistent fictional business (**GreenLeaf Naturals — Aloe Vera Face Gel**), run deterministic demo interactions, review limitations and privacy risks, and submit editable reflections.

This workspace teaches AI fundamentals only; autonomous AI agents, multi-agent orchestration, and workflow automation belong to Phase 3.

---

## 2. Six AI Tool Categories
1. **AI Text and Writing Tools** (`text-writing`)
2. **AI Research Tools** (`research`)
3. **AI Image Tools** (`image`)
4. **AI Video Tools** (`video`)
5. **AI Analytics Tools** (`analytics`)
6. **AI Customer Communication Tools** (`customer-communication`)

---

## 3. Catalogue & Database Models (`backend/apps/ai_services/models.py`)
- `AIToolCategory`: Stores category details, capabilities, strengths, limitations, appropriate/human-review situations, and guided example config.
- `AIToolCatalogueEntry`: Stores example/demo/live tools, privacy considerations, and `integration_status` (`example`, `demo`, `live_configured`), editable via Django Admin (`apps/ai_services/admin.py`) without modifying frontend code.
- `StudentAIToolExploration`: Tracks per-student category openings, selected tool, demo interaction completion, and last prompt/response.
- `StudentAIToolReflection`: Stores per-student editable 4-part reflections (`what_category_does`, `marketing_task`, `important_limitation`, `human_review_situation`).

---

## 4. Demo Mode vs Live Provider Mode
- **Demo Mode (Default)**: Works without any external API key; returns deterministic, clearly labeled sample outputs (`is_demo_output: true`, `"Simulated Demo Output"`).
- **Live Provider Mode**: Only enabled when `AI_LIVE_PROVIDER_ENABLED=true` and a valid backend API key (`OPENAI_API_KEY` or `GEMINI_API_KEY`) are configured. Requests for `mode="live"` without configuration return `HTTP 400`.

---

## 5. Backend API Endpoints (`/api/v1/module-10/ai-tools/`)
- `GET /categories/` — List all 6 categories, fictional business context, and provider status.
- `GET /categories/<uuid>/` — Category detail + catalogue tools + student's saved reflection; marks category opened.
- `GET /catalogue/` & `GET /catalogue/<uuid>/` — Filterable AI tool information catalogue.
- `POST /explore/` — Run guided demo interaction and log `AIInteraction`.
- `GET/POST /reflections/` — Retrieve or save/edit student reflections.
- `GET /progress/` — Workspace progress summary (does not auto-complete Module 10 or unlock Module 11).

---

## 6. Frontend Components (`frontend/src/features/ai-tools/`)
- `AIToolsWorkspace.tsx` (embedded inside Module 10 of `ModuleWorkspacePage.tsx`)
- `WorkspaceProgress.tsx`
- `AIToolCategoryCard.tsx`
- `AIToolCategoryDetail.tsx`
- `AIToolCatalogue.tsx`
- `AIToolInformationPanel.tsx`
- `GuidedAIToolInteraction.tsx`
- `DemoResponsePanel.tsx`
- `ToolLimitationPanel.tsx`
- `StudentReflectionForm.tsx`

---

## 7. Known Limitations
- Live external AI provider calls are intentionally disabled unless backend environment secrets are configured.
- Demo mode uses deterministic educational responses rather than generative inference.
