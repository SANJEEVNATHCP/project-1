# KEYWORD AND AD GROUP ENGINE (MODULE 06)

## 1. Backend APIs (`/api/v1/simulators/google-ads/`)
All endpoints enforce `IsAuthenticated` and isolate data to the student's `SimulatorSession`:
- `GET, POST /ad-groups/` — List ad groups + Module 06 assignment progress (`3 ad groups`, `8–10 keywords/group`, `10 negative keywords`) or create an ad group.
- `PATCH, DELETE /ad-groups/{group_id}/` — Edit or delete an ad group before submission.
- `POST /ad-groups/{group_id}/keywords/` — Add keyword (`broad`, `phrase`, `exact`) and run 6 quality checks (returns recommendations without mutating student input).
- `DELETE /ad-groups/{group_id}/keywords/{keyword_id}/` — Remove keyword.
- `POST, DELETE /negative-keywords/` — Add or remove negative keywords.
- `GET /keyword-suggestions/` — Seeded educational suggestions tailored to the student's Practice Brand.
- `GET /search-terms/` — Deterministic fictional search-term simulation showing matched ad group, negative keyword exclusions, and explanations.
- `GET /keyword-performance/` — Deterministic simulated Impressions, Clicks, CTR, Avg CPC, Cost, and Conversions.

## 2. Keyword Quality Checks (`KeywordAdGroupService.evaluate_keyword_quality`)
1. Empty keyword rejection
2. Duplicate within the same ad group
3. Repeated keyword across different ad groups
4. Very broad / vague 1-word terms
5. Low-intent / freebie terms (`free`, `jobs`, `pdf`, `salary`)
6. Keyword-to-ad relevance (RSA headlines/descriptions)
7. Keyword-to-landing-page relevance
