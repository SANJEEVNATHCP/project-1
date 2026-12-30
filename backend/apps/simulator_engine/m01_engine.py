"""Module 01 — Business Strategy and Digital Marketing Planning Simulator.

One handler on the Prompt 24 generic engine (no new engine). Ten sequential
stages evaluated deterministically from the student's actual inputs; the
strategy report in the output is assembled from those inputs (never canned).
Prompt 28's rubric consumes output.stage_evaluations fractions.
"""
from .base import BaseSimulationHandler, SimulationResult

ALLOWED_OBJECTIVES = {"brand_awareness", "website_traffic", "lead_generation",
                      "sales_growth", "customer_retention", "customer_engagement"}
ALLOWED_CHANNELS = {"SEO", "Content Marketing", "Social Media", "Google Ads",
                    "Meta Ads", "Email Marketing", "WhatsApp Marketing"}
STAGES = ["business_discovery", "product_analysis", "target_audience", "customer_personas",
          "competitor_analysis", "swot_analysis", "objectives_positioning",
          "channel_strategy", "budget_allocation", "integrated_strategy"]


def _text(v):
    return str(v or "").strip()


def _list(v):
    return v if isinstance(v, list) else []


def _stage(fraction, met, missing, mistakes, recommendations):
    fraction = max(0.0, min(1.0, fraction))
    return {"fraction": round(fraction, 3), "score_out_of_10": round(fraction * 10, 2),
            "completed": fraction >= 0.7, "completed_requirements": met,
            "missing": missing, "mistakes": mistakes, "recommendations": recommendations}


class BusinessStrategyHandler(BaseSimulationHandler):
    engine_key = "business_strategy"

    def validate(self, inputs, config):
        # Structural validation only; quality is scored per-stage, not rejected.
        if inputs.get("budget_allocation") is not None and not isinstance(inputs.get("budget_allocation"), dict):
            return {"budget_allocation": "must be an object mapping channel -> amount"}
        return {}

    # ---- stage evaluators -------------------------------------------------
    def _s1(self, i):
        met, missing, mistakes = [], [], []
        checks = [("business_model", "Business model identified"), ("business_problem", "Main business problem identified")]
        for f, label in checks:
            (met if _text(i.get(f)) else missing).append(label)
        obj = _text(i.get("primary_objective"))
        if obj in ALLOWED_OBJECTIVES:
            met.append("Primary objective selected")
        else:
            missing.append("Primary business objective"); mistakes.append("Select a recognised primary objective (awareness, traffic, leads, sales, retention, engagement).")
        frac = len(met) / 3
        return _stage(frac, met, missing, mistakes, ["Inspect the scenario card and name the model and core problem before choosing an objective."])

    def _s2(self, i):
        met, missing, mistakes = [], [], []
        products = _list(i.get("key_products"))
        if len(products) >= 2: met.append(f"{len(products)} key products identified")
        else: missing.append("At least 2 key products/services")
        for f, label in [("product_benefits", "Product benefits"), ("customer_problems_solved", "Customer problems solved"), ("usp", "Unique selling proposition")]:
            (met if _text(i.get(f)) else missing).append(label)
        frac = len(met) / 4
        return _stage(frac, met, missing, mistakes, ["Tie every product to a benefit and the problem it solves; state one USP."])

    def _s3(self, i):
        met, missing, mistakes = [], [], []
        segs = _list(i.get("audience_segments"))
        if len(segs) >= 2: met.append(f"{len(segs)} audience segments")
        else: missing.append("At least 2 audience segments")
        for f, label in [("primary_audience", "Primary target audience selected"), ("customer_needs", "Customer needs"), ("pain_points", "Pain points")]:
            (met if _text(i.get(f)) else missing).append(label)
        if _text(i.get("primary_audience")) and segs and _text(i.get("primary_audience")) not in [str(s) for s in segs]:
            mistakes.append("Primary audience should be one of the listed segments.")
        return _stage(len(met) / 4, met, missing, mistakes, ["Choose ONE primary audience and evidence it with needs and pain points."])

    def _s4(self, i):
        met, missing, mistakes = [], [], []
        personas = [p for p in _list(i.get("personas")) if isinstance(p, dict)]
        fields = ["name", "segment", "needs", "challenges", "interests", "motivations", "channels", "behaviour"]
        if personas:
            best = max(sum(1 for f in fields if _text(p.get(f)) or _list(p.get(f))) for p in personas)
            if best >= 6: met.append(f"Detailed persona profile ({best}/8 attributes)")
            else: missing.append("Persona needs at least 6 of 8 attributes (name, segment, needs, challenges, interests, motivations, channels, behaviour)")
            for p in personas:
                if not _text(p.get("name")):
                    mistakes.append("A persona is missing its name.")
            frac = (best / 8) * (1.0 if personas else 0)
            if len(personas) >= 2: met.append("Multiple personas created")
        else:
            missing.append("At least one customer persona"); frac = 0.0
        return _stage(frac, met, missing, mistakes, ["Complete the persona builder: name, segment, needs, challenges, interests, motivations, channels and buying behaviour."])

    def _s5(self, i):
        met, missing, mistakes = [], [], []
        comps = [c for c in _list(i.get("competitors")) if isinstance(c, dict)]
        if len(comps) >= 2: met.append(f"{len(comps)} competitors compared")
        else: missing.append("At least 2 competitors")
        detailed = [c for c in comps if _text(c.get("strengths")) and _text(c.get("weaknesses"))]
        if detailed: met.append("Competitor strengths/weaknesses recorded")
        else: missing.append("Competitor strengths and weaknesses")
        if _text(i.get("market_gap")): met.append("Market gap identified")
        else: missing.append("Market gap / differentiation opportunity")
        return _stage(len(met) / 4, met, missing, mistakes, ["Compare at least two competitors' models, channels and positioning; name one market gap."])

    def _s6(self, i, scenario):
        met, missing, mistakes = [], [], []
        swot = i.get("swot") if isinstance(i.get("swot"), dict) else {}
        quads = ["strengths", "weaknesses", "opportunities", "threats"]
        filled = [q for q in quads if len(_list(swot.get(q))) >= 2]
        if len(filled) == 4: met.append("All four SWOT quadrants populated (>=2 each)")
        else: missing.append(f"SWOT quadrants needing 2+ items: {', '.join(q for q in quads if q not in filled)}")
        # Relevance: items should reference scenario vocabulary (products/audience/challenges)
        tokens = set()
        if scenario:
            blob = " ".join([scenario.business_name, scenario.industry, scenario.business_type,
                             " ".join(scenario.products_services or []),
                             " ".join(scenario.challenges or []),
                             str(scenario.target_audience or {})]).lower()
            tokens = {w.strip(".,") for w in blob.split() if len(w) > 4}
        items = [str(x) for q in quads for x in _list(swot.get(q))]
        relevant = sum(1 for x in items if tokens & set(x.lower().split()))
        frac_quad = len(filled) / 4
        frac_rel = (relevant / len(items)) if items else 0
        if items and frac_rel >= 0.4: met.append(f"SWOT relevance to this business: {relevant}/{len(items)} items reference scenario facts")
        elif items: mistakes.append("Most SWOT items are generic — tie them to this business's products, audience or challenges.")
        return _stage(0.5 * frac_quad + 0.5 * frac_rel, met, missing, mistakes,
                      ["Move generic points into evidence from the scenario (products, challenges, competitors)."])

    def _s7(self, i):
        met, missing, mistakes = [], [], []
        objectives = [o for o in _list(i.get("marketing_objectives")) if isinstance(o, dict)]
        complete = [o for o in objectives if _text(o.get("metric")) and _text(o.get("target")) and _text(o.get("timeframe"))]
        if len(complete) >= 2: met.append(f"{len(complete)} measurable objectives (metric + target + timeframe)")
        else: missing.append("At least 2 measurable objectives with metric, target and timeframe")
        bad_type = [o for o in objectives if _text(o.get("type")) and o["type"] not in ALLOWED_OBJECTIVES]
        if bad_type: mistakes.append("Some objective types are not recognised categories.")
        for f, label in [("positioning", "Brand positioning"), ("value_proposition", "Value proposition"), ("marketing_message", "Core marketing message")]:
            (met if _text(i.get(f)) else missing).append(label)
        return _stage(len(met) / 4, met, missing, mistakes, ["Make objectives SMART (metric, target %, timeframe) and write positioning + value proposition."])

    def _s8(self, i):
        met, missing, mistakes = [], [], []
        channels = [c for c in _list(i.get("channels")) if isinstance(c, dict)]
        names = [_text(c.get("name")) for c in channels]
        valid = [n for n in names if n in ALLOWED_CHANNELS]
        if len(valid) >= 3: met.append(f"{len(valid)} valid channels selected")
        else: missing.append("Select at least 3 recognised channels (SEO, Content, Social, Google Ads, Meta Ads, Email, WhatsApp)")
        unknown = [n for n in names if n and n not in ALLOWED_CHANNELS]
        if unknown: mistakes.append(f"Unrecognised channel(s): {', '.join(unknown)}")
        reasoned = [c for c in channels if _text(c.get("reason"))]
        if len(reasoned) >= 3: met.append("Channel rationale recorded for each selection")
        else: missing.append("Reason for selecting each channel (audience/objective fit)")
        return _stage(len(met) / 2, met, missing, mistakes, ["Justify every channel by audience, objective, budget and buying behaviour."])

    def _s9(self, i, scenario):
        met, missing, mistakes = [], [], []
        alloc = i.get("budget_allocation") if isinstance(i.get("budget_allocation"), dict) else {}
        available = float(i.get("available_budget") or (float(scenario.available_budget) if scenario and scenario.available_budget else 0) or 0)
        allocated = round(sum(float(v or 0) for v in alloc.values()), 2)
        selected = {c.get("name") for c in _list(i.get("channels")) if isinstance(c, dict)}
        if available <= 0:
            missing.append("Available budget (from scenario or input)")
            return _stage(0, met, missing, mistakes, ["Load the scenario budget before allocating."]), {"available": available, "allocated": allocated, "remaining": available - allocated, "by_channel": alloc}
        fracs = []
        if allocated > 0: met.append(f"Allocated ₹{allocated:,.0f} of ₹{available:,.0f}")
        else: missing.append("No budget allocated")
        fracs.append(1.0 if allocated > 0 else 0.0)
        if allocated <= available:
            met.append("Total within available budget"); fracs.append(1.0)
        else:
            mistakes.append(f"Over-allocated by ₹{allocated - available:,.0f} — total exceeds the available budget."); fracs.append(0.0)
        unselected = [k for k, v in alloc.items() if float(v or 0) > 0 and selected and k not in selected]
        if unselected:
            mistakes.append(f"Allocated to unselected channel(s): {', '.join(unselected)}"); fracs.append(0.0)
        else:
            met.append("Allocations match selected channels"); fracs.append(1.0)
        util = allocated / available if available else 0
        fracs.append(1.0 if 0.5 <= util <= 1.0 else 0.5 if util > 0 else 0.0)
        if not (0.5 <= util <= 1.0) and allocated > 0:
            mistakes.append(f"Utilisation {util:.0%} — aim to allocate most of the budget to selected channels.")
        summary = {"available": available, "allocated": allocated, "remaining": round(available - allocated, 2), "by_channel": alloc, "utilisation_percent": round(util * 100, 1)}
        return _stage(sum(fracs) / len(fracs), met, missing, mistakes, ["Allocate the full budget across selected channels only, then re-run."]), summary

    def _s10(self, i, stage_results):
        met, missing = [], []
        sections = ["business_overview", "objectives", "products", "audience", "personas",
                    "competitors", "swot", "marketing_objectives", "positioning",
                    "channels", "budget", "kpis", "action_plan"]
        prior = [stage_results[s]["fraction"] for s in STAGES[:9]]
        present = sum(1 for s in STAGES[:9] if stage_results[s]["fraction"] > 0)
        if _text(i.get("strategy_summary")): met.append("Integrated strategy summary written")
        else: missing.append("Final integrated strategy summary")
        if _list(i.get("kpi_framework")): met.append("KPI framework defined")
        else: missing.append("KPI framework")
        if _list(i.get("action_plan")): met.append("Action plan defined")
        else: missing.append("Marketing action plan")
        frac = 0.4 * (len(met) / 3) + 0.6 * (sum(prior) / 9 if prior else 0)
        return _stage(frac, met, missing, [], ["Complete all stages, add KPIs + action plan, and write the integrated summary."])

    def run(self, inputs, config):
        from apps.simulators.models import BusinessScenario
        scenario = None
        slug = _text(inputs.get("scenario_slug"))
        if slug:
            scenario = BusinessScenario.objects.filter(slug=slug, status="published").first()
        stage_results = {
            "business_discovery": self._s1(inputs),
            "product_analysis": self._s2(inputs),
            "target_audience": self._s3(inputs),
            "customer_personas": self._s4(inputs),
            "competitor_analysis": self._s5(inputs),
            "swot_analysis": self._s6(inputs, scenario),
            "objectives_positioning": self._s7(inputs),
            "channel_strategy": self._s8(inputs),
        }
        budget_stage, budget_summary = self._s9(inputs, scenario)
        stage_results["budget_allocation"] = budget_stage
        stage_results["integrated_strategy"] = self._s10(inputs, stage_results)

        ordered = {s: stage_results[s] for s in STAGES}
        overall = round(sum(ordered[s]["fraction"] for s in STAGES) / len(STAGES) * 100, 2)
        # assembled ONLY from actual student inputs
        report = {
            "business_overview": {"business_model": inputs.get("business_model", ""), "problem": inputs.get("business_problem", ""),
                                  "primary_objective": inputs.get("primary_objective", ""),
                                  "scenario": scenario.business_name if scenario else slug,
                                  "scenario_version": scenario.version if scenario else None},
            "products": inputs.get("key_products", []), "usps": inputs.get("usp", ""),
            "target_audience": {"segments": inputs.get("audience_segments", []), "primary": inputs.get("primary_audience", ""),
                                "needs": inputs.get("customer_needs", ""), "pain_points": inputs.get("pain_points", "")},
            "personas": inputs.get("personas", []),
            "competitor_analysis": {"competitors": inputs.get("competitors", []), "market_gap": inputs.get("market_gap", "")},
            "swot": inputs.get("swot", {}),
            "marketing_objectives": inputs.get("marketing_objectives", []),
            "positioning": {"positioning": inputs.get("positioning", ""), "value_proposition": inputs.get("value_proposition", ""),
                            "message": inputs.get("marketing_message", ""), "differentiation": inputs.get("differentiation", "")},
            "channels": inputs.get("channels", []),
            "budget_allocation": inputs.get("budget_allocation", {}),
            "kpi_framework": inputs.get("kpi_framework", []),
            "action_plan": inputs.get("action_plan", []),
            "strategy_summary": inputs.get("strategy_summary", ""),
        }
        return SimulationResult(
            output={
                "is_simulated": True,
                "disclaimer": "Educational simulation with fictional scenario data. Stage scores are computed deterministically from your inputs.",
                "scenario": {"slug": scenario.slug, "business_name": scenario.business_name, "version": scenario.version} if scenario else None,
                "stage_evaluations": ordered,
                "budget_summary": budget_summary,
                "strategy_report": report,
                "overall_score": overall,
            },
            score=overall,
            passed=overall >= 70 and all(ordered[s]["fraction"] > 0 for s in STAGES),
            evaluation={
                "summary": (f"Business strategy simulation scored {overall}/100 across 10 stages. "
                            + ("All stages evidenced — ready for final evaluation." if overall >= 70 else "Complete the weakest stages shown below, then rerun.")),
                "overall_score": overall,
                "weakest_stages": sorted(STAGES, key=lambda s: ordered[s]["fraction"])[:3],
            },
        )
