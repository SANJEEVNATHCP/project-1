"""BrandLab M1 — Brand Setup & Market Research practical simulation.

Only three external tools are simulated: Google Search (competitor
research), Google Forms (customer survey) and ChatGPT (buyer persona /
objective generation). Own BrandLab branding, SIMULATED educational data,
deterministic adaptive assessment.

Assessment (brief section 4) evaluates six areas:
  1. business_profile        — business profile completion
  2. competitor_research     — competitor relevance and comparison
  3. survey_quality          — customer survey quality
  4. research_analysis       — customer research analysis
  5. buyer_persona           — buyer persona accuracy
  6. objectives_kpi          — marketing objective and KPI configuration
Mastery threshold is 80%. Below 80% the student gets the incorrect
activities, improvement guidance and another practical retry scenario.
At 80%+ (with no critical failures) Module 2 unlocks.

The engine accepts both the original workspace shape and the extended
shape (business products/price/description, selected competitors with
products/pricing/website/reviews, survey questions/responses/insights,
full persona fields, one objective with 2+ KPIs) so frontend iterations
do not break grading.

Parent wiring: BRANDLAB_URLPATTERNS in apps/simulators/urls.py,
mounted under api/v1/simulators/.
"""
import copy
import hashlib
import json
import re

from django.urls import path
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import SimulationRun

ENGINE_VERSION = "brandlab-engine-v2"
LABEL = "SIMULATED educational data — practice business, no real registration"
TOOL_NAME = "BrandLab"
BRAND = "Kavya Clothing (fictional practice brand)"
MASTERY_THRESHOLD = 80
NEXT_MODULE = {"number": 2,
               "title": "Website & Landing Page Development"}
SIMULATED_TOOLS = [
    {"id": "google_search", "name": "Google Search simulation",
     "stage": 2, "purpose": "Competitor research"},
    {"id": "google_forms", "name": "Google Forms simulation",
     "stage": 3, "purpose": "Customer survey and responses"},
    {"id": "chatgpt", "name": "ChatGPT simulation",
     "stage": 4, "purpose": "Buyer persona and objective generation"},
]
STAGES = [
    {"stage": 1, "id": "business_profile",
     "title": "Business Profile Creation", "tool": None},
    {"stage": 2, "id": "competitor_research",
     "title": "Competitor Research", "tool": "google_search"},
    {"stage": 3, "id": "customer_research",
     "title": "Customer Research", "tool": "google_forms"},
    {"stage": 4, "id": "buyer_persona",
     "title": "Buyer Persona Generation", "tool": "chatgpt"},
    {"stage": 5, "id": "objectives_kpi",
     "title": "Marketing Objectives & KPI Configuration", "tool": "chatgpt"},
]
# Six assessment areas, weights sum to 100.
AREA_DEFS = [
    {"id": "business_profile", "stage": 1, "max": 15,
     "title": "Business profile completion"},
    {"id": "competitor_research", "stage": 2, "max": 20,
     "title": "Competitor relevance and comparison"},
    {"id": "survey_quality", "stage": 3, "max": 15,
     "title": "Customer survey quality"},
    {"id": "research_analysis", "stage": 3, "max": 15,
     "title": "Customer research analysis"},
    {"id": "buyer_persona", "stage": 4, "max": 20,
     "title": "Buyer persona accuracy"},
    {"id": "objectives_kpi", "stage": 5, "max": 15,
     "title": "Marketing objective and KPI configuration"},
]
RETRY_SCENARIOS = [
    {"id": "retry-salon", "business": "Glow Studio Salon",
     "category": "Salon & Beauty", "city": "Coimbatore",
     "brief": "A neighbourhood salon wants more weekday bookings. "
              "Register the business, research 3 competing salons, survey "
              "customers, generate a buyer persona and set one objective "
              "with 2 KPIs."},
    {"id": "retry-cafe", "business": "Filter Coffee House",
     "category": "Restaurant & Cafe", "city": "Madurai",
     "brief": "A small cafe wants repeat customers. Register the business, "
              "research 3 competing cafes, survey customers, generate a "
              "buyer persona and set one objective with 2 KPIs."},
    {"id": "retry-gym", "business": "FitTrack Gym",
     "category": "Fitness & Gym", "city": "Salem",
     "brief": "A local gym wants January membership enquiries. Register "
              "the business, research 3 competing gyms, survey customers, "
              "generate a buyer persona and set one objective with 2 KPIs."},
]

CATEGORIES = ["Clothing & Fashion", "Restaurant & Cafe", "Salon & Beauty",
              "Education & Training", "Electronics", "Grocery & Kirana",
              "Fitness & Gym", "Home Services", "Jewellery", "Other"]
CITIES = ["Coimbatore", "Chennai", "Madurai", "Salem", "Trichy",
          "Bengaluru", "Hyderabad", "Mumbai", "Delhi", "Other"]
CHANNELS = ["Instagram", "WhatsApp", "Google Search", "Google Maps",
            "YouTube", "Facebook", "Walk-in / Offline", "Referral",
            "Marketplace (Amazon/Meesho)", "Website"]
PAIN_POINTS = ["Price too high", "Quality not trusted", "No home delivery",
               "Sizes/fit confusion", "Slow response on WhatsApp",
               "No offers/discounts", "Shop far from home",
               "No online payment", "Limited variety", "Poor after-sales"]
BUYING_FACTORS = ["Price", "Quality", "Reviews & ratings", "Offers",
                  "Location / delivery speed", "Brand trust",
                  "Variety", "Staff behaviour", "Return/exchange ease"]
KPI_OPTIONS = ["Number of enquiries", "Cost per lead (₹)", "Monthly orders",
               "Monthly revenue (₹)", "New leads", "Instagram followers",
               "WhatsApp enquiries", "Website visits",
               "Conversion rate (%)", "Repeat customers (%)",
               "Average order value (₹)"]
COMPETITOR_SEED = [
    {"name": "StyleKart Fashion", "category": "Clothing & Fashion",
     "location": "Coimbatore", "price_level": "Mid",
     "pricing": "Kurtis ₹799–₹1,499", "rating": 4.3, "reviews": 412,
     "products": ["Kurtis", "Sarees", "Leggings"],
     "services": ["Home delivery", "Exchange"],
     "website": "stylekart.example",
     "strengths": ["Strong Instagram reels", "Festival offers"],
     "weaknesses": ["Slow WhatsApp replies"],
     "channels": ["Instagram", "Walk-in / Offline"]},
    {"name": "Trendy Threads", "category": "Clothing & Fashion",
     "location": "Coimbatore", "price_level": "Budget",
     "pricing": "Tops ₹399–₹899", "rating": 3.9, "reviews": 268,
     "products": ["Tops", "Dresses", "Jeans"],
     "services": ["Marketplace delivery"],
     "website": "trendythreads.example",
     "strengths": ["Low prices", "Marketplace presence"],
     "weaknesses": ["Quality complaints", "No returns"],
     "channels": ["Marketplace (Amazon/Meesho)", "Facebook"]},
    {"name": "Ethnic Roots Boutique", "category": "Clothing & Fashion",
     "location": "Coimbatore", "price_level": "Premium",
     "pricing": "Sarees ₹2,499–₹7,999", "rating": 4.7, "reviews": 189,
     "products": ["Silk sarees", "Handloom kurtis"],
     "services": ["Blouse stitching", "Personal shopping"],
     "website": "ethnicroots.example",
     "strengths": ["Premium fabric quality", "Loyal repeat customers"],
     "weaknesses": ["High prices", "No online store"],
     "channels": ["Walk-in / Offline", "Referral"]},
    {"name": "CottonNest Store", "category": "Clothing & Fashion",
     "location": "Coimbatore", "price_level": "Mid",
     "pricing": "Cotton wear ₹599–₹1,299", "rating": 4.1, "reviews": 321,
     "products": ["Cotton kurtis", "Nightwear", "Dupattas"],
     "services": ["WhatsApp ordering"],
     "website": "cottonnest.example",
     "strengths": ["Fast WhatsApp ordering", "Good size range"],
     "weaknesses": ["Weak Instagram content"],
     "channels": ["WhatsApp", "Google Maps"]},
    {"name": "FestiveFits Online", "category": "Clothing & Fashion",
     "location": "Chennai", "price_level": "Mid",
     "pricing": "Festive sets ₹1,299–₹2,999", "rating": 4.0, "reviews": 540,
     "products": ["Festive sets", "Lehengas", "Kids ethnic"],
     "services": ["Pan-India shipping", "COD"],
     "website": "festivefits.example",
     "strengths": ["COD available", "Festival collections"],
     "weaknesses": ["Delivery takes 5–7 days", "Fit complaints"],
     "channels": ["Website", "Instagram", "YouTube"]},
]
SAMPLE_RESPONSES = [
    {"preference": "Cotton kurtis for office", "problem": "Sizes/fit confusion",
     "preferred_product": "Kurtis", "budget": "₹800–₹1,200",
     "expectation": "Easy exchange", "rating": 4},
    {"preference": "Festival sarees", "problem": "Price too high",
     "preferred_product": "Sarees", "budget": "₹1,500–₹2,500",
     "expectation": "Festival offers", "rating": 4},
    {"preference": "WhatsApp ordering", "problem": "Slow response on WhatsApp",
     "preferred_product": "Kurtis", "budget": "₹600–₹1,000",
     "expectation": "Reply within an hour", "rating": 3},
    {"preference": "Home delivery", "problem": "No home delivery",
     "preferred_product": "Leggings", "budget": "₹400–₹700",
     "expectation": "Delivery in 2 days", "rating": 3},
    {"preference": "Quality fabric", "problem": "Quality not trusted",
     "preferred_product": "Handloom kurtis", "budget": "₹1,200–₹1,800",
     "expectation": "Fabric details in photos", "rating": 4},
    {"preference": "Instagram reels to choose", "problem": "Limited variety",
     "preferred_product": "Dresses", "budget": "₹900–₹1,400",
     "expectation": "New designs weekly", "rating": 4},
    {"preference": "UPI payment", "problem": "No online payment",
     "preferred_product": "Sarees", "budget": "₹1,000–₹2,000",
     "expectation": "UPI and COD both", "rating": 3},
    {"preference": "Nearby shop", "problem": "Shop far from home",
     "preferred_product": "Nightwear", "budget": "₹500–₹800",
     "expectation": "Store pickup option", "rating": 4},
    {"preference": "Offers and combos", "problem": "No offers/discounts",
     "preferred_product": "Kurtis", "budget": "₹700–₹1,100",
     "expectation": "Combo offers", "rating": 4},
    {"preference": "Good after-sales", "problem": "Poor after-sales",
     "preferred_product": "Festive sets", "budget": "₹1,300–₹2,200",
     "expectation": "Alteration support", "rating": 3},
    {"preference": "Size chart in cm", "problem": "Sizes/fit confusion",
     "preferred_product": "Kurtis", "budget": "₹800–₹1,300",
     "expectation": "Clear size chart", "rating": 5},
    {"preference": "Reviews before buying", "problem": "Quality not trusted",
     "preferred_product": "Sarees", "budget": "₹1,100–₹1,900",
     "expectation": "Customer review photos", "rating": 4},
]


def _s(v):
    return str(v or "").strip()


def _dict(v):
    return v if isinstance(v, dict) else {}


def _items(v):
    if isinstance(v, list):
        return [x for x in v if _s(x) or isinstance(x, dict)]
    if _s(v):
        return [x.strip() for x in _s(v).split(",") if x.strip()]
    return []


def _list(v):
    return [_s(x) for x in _items(v) if _s(x)]


def _num(v):
    try:
        return float(v or 0)
    except (TypeError, ValueError):
        return 0.0


def _first(d, *keys):
    for k in keys:
        if _s(d.get(k)) or _items(d.get(k)) or _num(d.get(k)):
            return d.get(k)
    return None


def _business(ws):
    return _dict(ws.get("business") or ws.get("business_profile"))


def _competitors(ws):
    raw = ws.get("competitors")
    if not isinstance(raw, list):
        research = _dict(ws.get("competitor_research"))
        raw = (research.get("selected") or research.get("selected_competitors")
               or research.get("comparison") or research.get("results") or [])
    comps = [c for c in raw if isinstance(c, dict) and _s(c.get("name"))]
    selected = [c for c in comps if c.get("selected") is True]
    # Old shape lists only chosen competitors; treat all as selected then.
    return comps, selected or comps


def _survey(ws):
    cr = _dict(ws.get("customer_research"))
    survey = _dict(ws.get("survey") or ws.get("customer_survey")
                   or cr.get("survey") or cr.get("form"))
    questions = [q for q in _items(survey.get("questions"))
                 if isinstance(q, dict)]
    responses = survey.get("responses") or cr.get("responses") or []
    if not isinstance(responses, list):
        responses = []
    count = int(_num(survey.get("response_count")
                     or cr.get("survey_responses")
                     or cr.get("response_count") or len(responses)))
    count = max(count, len(responses))
    return cr, survey, questions, responses, count


def _insights(ws, cr):
    raw = _dict(ws.get("research_analysis") or ws.get("insights")
                or cr.get("insights") or cr.get("analysis"))
    return {
        "preferences": _list(_first(raw, "preferences", "customer_preferences")
                             or cr.get("preferences")),
        "problems": _list(_first(raw, "problems", "customer_problems",
                                 "pain_points") or cr.get("pain_points")),
        "preferred_products": _list(
            _first(raw, "preferred_products", "preferred_services",
                   "products") or cr.get("preferred_products")),
        "budget_preferences": _list(
            _first(raw, "budget_preferences", "budget", "budgets")
            or cr.get("budget_preferences")),
        "expectations": _list(_first(raw, "expectations",
                                     "customer_expectations")
                              or cr.get("expectations")),
        "buying_factors": _list(raw.get("buying_factors")
                                or cr.get("buying_factors")),
        "discovery_channels": _list(raw.get("discovery_channels")
                                    or cr.get("discovery_channels")),
    }


def _personas(ws):
    raw = ws.get("personas")
    if not isinstance(raw, list):
        one = ws.get("persona") or ws.get("buyer_persona")
        raw = [one] if isinstance(one, dict) else []
    return [p for p in raw if isinstance(p, dict) and _s(p.get("name"))]


def _objective_config(ws):
    cfg = _dict(ws.get("marketing_objective") or ws.get("objective_config")
                or ws.get("objectives_config"))
    objectives = [o for o in _items(ws.get("objectives"))
                  if isinstance(o, dict) and _s(o.get("goal") or o.get("objective"))]
    if not cfg and objectives:
        cfg = dict(objectives[0])
    kpis = [k for k in _items(cfg.get("kpis") or ws.get("kpis"))]
    if not kpis and len(objectives) > 1:
        # Old shape: each objective carried one KPI.
        kpis = [{"name": o.get("kpi"), "target": o.get("target")}
                for o in objectives if _s(o.get("kpi"))]
    elif not kpis and _s(cfg.get("kpi")):
        kpis = [{"name": cfg.get("kpi"), "target": cfg.get("target")}]
    return cfg, objectives, kpis


def _persona_fields(p):
    return {
        "name": _s(p.get("name")),
        "age_group": _s(_first(p, "age_group", "age_range", "age")),
        "occupation": _s(p.get("occupation")),
        "location": _s(_first(p, "location", "city")),
        "interests": _list(p.get("interests")),
        "goals": _list(p.get("goals")),
        "challenges": _list(_first(p, "challenges", "pains", "pain_points")),
        "buying_behaviour": _s(_first(p, "buying_behaviour",
                                      "buying_behavior")),
        "preferred_platforms": _list(_first(
            p, "preferred_platforms", "platforms", "channels")),
        "budget_inr": int(_num(_first(p, "budget_inr", "budget"))),
    }


def stats(ws):
    ws = _dict(ws)
    b = _business(ws)
    comps, selected = _competitors(ws)
    cr, survey, questions, responses, response_count = _survey(ws)
    ins = _insights(ws, cr)
    personas = _personas(ws)
    pfields = [_persona_fields(p) for p in personas]
    cfg, objectives, kpis = _objective_config(ws)
    qtypes = {_s(q.get("type") or q.get("question_type")).lower()
              .replace("-", "_").replace(" ", "_") for q in questions}
    return {
        "business_name": _s(b.get("name")), "category": _s(b.get("category")),
        "city": _s(_first(b, "location", "city")),
        "location": _s(_first(b, "location", "city")),
        "products_services": _list(_first(
            b, "products_services", "products", "services", "offerings")),
        "price_range": _s(_first(b, "price_range", "pricing")),
        "description": _s(_first(b, "description", "about")),
        "usp": _s(b.get("usp")), "tagline": _s(b.get("tagline")),
        "gst_registered": bool(b.get("gst_registered")),
        "udyam_registered": bool(b.get("udyam_registered")),
        "brand_colors": _list(b.get("brand_colors")),
        "monthly_budget_inr": int(_num(b.get("monthly_budget_inr"))),
        "competitors": len(comps), "selected_competitors": len(selected),
        "competitors_with_weakness": sum(
            1 for c in selected if _list(c.get("weaknesses"))),
        "competitors_with_channels": sum(
            1 for c in selected if _list(c.get("channels"))),
        "competitors_complete": sum(
            1 for c in selected
            if _list(_first(c, "products", "services"))
            and _s(_first(c, "pricing", "price_level"))
            and _s(c.get("website"))
            and (_num(c.get("rating")) or _num(c.get("reviews")))),
        "avg_competitor_rating": round(
            sum(_num(c.get("rating")) for c in selected) / len(selected), 2)
        if selected else 0,
        "survey_questions": len(questions),
        "survey_question_types": sorted(qtypes),
        "survey_previewed": bool(survey.get("previewed")
                                 or survey.get("preview")),
        "survey_published": bool(survey.get("published")
                                 or survey.get("publish")),
        "survey_responses": response_count,
        "interviews": int(_num(cr.get("interviews"))),
        "pain_points": ins["problems"],
        "buying_factors": ins["buying_factors"],
        "discovery_channels": ins["discovery_channels"],
        "insights": ins,
        "insights_identified": sum(1 for k in (
            "preferences", "problems", "preferred_products",
            "budget_preferences", "expectations") if ins[k]),
        "personas": len(personas),
        "personas_complete": sum(
            1 for f in pfields
            if f["age_group"] and f["occupation"] and f["location"]
            and f["interests"] and f["goals"] and f["challenges"]
            and f["buying_behaviour"] and f["preferred_platforms"]),
        "objectives": len(objectives) or (1 if _s(
            cfg.get("goal") or cfg.get("objective")) else 0),
        "objective": _s(cfg.get("goal") or cfg.get("objective")),
        "target_audience": _s(_first(cfg, "target_audience", "audience")
                              or b.get("target_market")),
        "objective_target": _num(_first(cfg, "target", "measurable_target")),
        "objective_period_days": int(_num(_first(
            cfg, "timeframe_days", "period_days", "completion_period_days",
            "duration_days"))),
        "kpis": len(kpis),
        "kpis_measurable": sum(
            1 for k in kpis
            if (_s(k.get("name") or k.get("kpi")) if isinstance(k, dict)
                else _s(k))
            and (not isinstance(k, dict) or _num(k.get("target")) > 0
                 or _s(k.get("target")))),
        "objectives_measurable": sum(
            1 for o in objectives
            if _s(o.get("kpi")) and _num(o.get("target")) > 0
            and _num(o.get("timeframe_days")) > 0),
    }


def _area(area_id, score, mistakes, missing, feedback, done, total):
    d = next(a for a in AREA_DEFS if a["id"] == area_id)
    score = max(0, min(d["max"], round(score)))
    pct = round(100 * score / d["max"]) if d["max"] else 0
    return {"id": area_id, "stage": d["stage"], "title": d["title"],
            "score": score, "max": d["max"], "percentage": pct,
            "status": ("complete" if pct >= MASTERY_THRESHOLD
                       else "needs_improvement" if score else "not_started"),
            "mistakes": mistakes, "missing_information": missing,
            "feedback": feedback,
            "improvement_suggestions": feedback,
            "checklist_done": done, "checklist_total": total,
            "completion_percentage": round(100 * done / total) if total else 0}


def _overlap(a, b):
    a = {_s(x).lower() for x in a if _s(x)}
    b = {_s(x).lower() for x in b if _s(x)}
    return bool(a & b) or any(x in y or y in x for x in a for y in b)


def assessment(ws):
    ws = _dict(ws)
    b = _business(ws)
    s = stats(ws)
    _, selected = _competitors(ws)
    cr, survey, questions, responses, _ = _survey(ws)
    ins = s["insights"]
    personas = [_persona_fields(p) for p in _personas(ws)]
    areas = []

    # 1. Business profile completion (15)
    checks = [("business name", bool(s["business_name"])),
              ("business category", bool(s["category"])),
              ("products or services", bool(s["products_services"])),
              ("business location", bool(s["location"])),
              ("price range", bool(s["price_range"])),
              ("business description (30+ characters)",
               len(s["description"] or s["usp"]) >= 30)]
    missing = [name for name, ok in checks if not ok]
    score = 2.5 * sum(ok for _, ok in checks)
    fb = ([f"Complete the business profile: add {', '.join(missing)}."]
          if missing else
          ["Business profile complete — every later stage uses this data."])
    areas.append(_area("business_profile", score, [], missing, fb,
                       sum(ok for _, ok in checks), len(checks)))

    # 2. Competitor relevance and comparison (20)
    relevant = 0
    for c in selected:
        cat = _s(c.get("category")).lower()
        if (not cat or cat == s["category"].lower()
                or _overlap(_list(_first(c, "products", "services")),
                            s["products_services"])):
            relevant += 1
    mistakes, missing, fb = [], [], []
    if s["selected_competitors"] < 3:
        missing.append(f"3 selected competitors "
                       f"({s['selected_competitors']}/3 selected)")
        fb.append("Search Google simulation and select 3 relevant "
                  "competitors into the comparison workspace.")
    if relevant < min(3, s["selected_competitors"]):
        mistakes.append("Some selected competitors are not relevant to "
                        "your business category/products.")
        fb.append("Replace irrelevant competitors with businesses selling "
                  "similar products to similar customers.")
    if s["competitors_complete"] < 3:
        missing.append("products, pricing, website and reviews for "
                       f"3 competitors ({s['competitors_complete']}/3 complete)")
        fb.append("Open each competitor profile and fill products/services, "
                  "pricing, website and customer reviews in the comparison.")
    if s["competitors_with_weakness"] < 3:
        missing.append("competitor weaknesses "
                       f"({s['competitors_with_weakness']}/3)")
        fb.append("Note each competitor's weakness — that is your ad angle.")
    score = (6 if s["selected_competitors"] >= 3
             else 2 * s["selected_competitors"]
             ) + (4 if relevant >= 3 else relevant) \
        + (6 if s["competitors_complete"] >= 3
           else 2 * s["competitors_complete"]) \
        + (4 if s["competitors_with_weakness"] >= 3
           else s["competitors_with_weakness"])
    done = min(3, s["selected_competitors"]) + min(3, relevant) \
        + min(3, s["competitors_complete"]) \
        + min(3, s["competitors_with_weakness"])
    areas.append(_area("competitor_research", score, mistakes, missing,
                       fb or ["3 relevant competitors compared with "
                              "products, pricing, website and reviews."],
                       done, 12))

    # 3. Customer survey quality (15)
    qtypes = set(s["survey_question_types"])
    has_mc = bool(qtypes & {"multiple_choice", "mcq", "choice"})
    has_short = bool(qtypes & {"short_answer", "short_text", "text"})
    has_rating = bool(qtypes & {"rating", "scale", "likert"})
    qtext = " ".join(_s(q.get("text") or q.get("question")).lower()
                     for q in questions)
    topics = [t for t in ("prefer", "problem", "product", "budget",
                          "price", "expect", "service") if t in qtext]
    mistakes, missing, fb = [], [], []
    if s["survey_questions"] < 5:
        missing.append(f"at least 5 survey questions "
                       f"({s['survey_questions']} added)")
        fb.append("Add questions covering preferences, problems, preferred "
                  "products, budget and expectations.")
    for label, ok in (("multiple-choice question", has_mc),
                      ("short-answer question", has_short),
                      ("rating question", has_rating)):
        if not ok:
            missing.append(label)
            fb.append(f"Add a {label} to the Google Forms simulation.")
    if not s["survey_previewed"]:
        missing.append("survey preview before publishing")
        fb.append("Preview the survey and check every question reads clearly.")
    if not s["survey_published"]:
        missing.append("published simulated survey")
        fb.append("Publish the simulated survey to receive responses.")
    if s["survey_published"] and not questions:
        mistakes.append("Survey published with no questions.")
    score = (4 if s["survey_questions"] >= 5
             else s["survey_questions"] * 0.8) \
        + 2 * sum((has_mc, has_short, has_rating)) \
        + (2 if len(topics) >= 4 else len(topics) * 0.5) \
        + (1.5 if s["survey_previewed"] else 0) \
        + (1.5 if s["survey_published"] else 0)
    # Old shape (response count only) earns partial survey credit.
    if not questions and s["survey_responses"]:
        score = max(score, 6)
    done = sum((s["survey_questions"] >= 5, has_mc, has_short, has_rating,
                s["survey_previewed"], s["survey_published"]))
    areas.append(_area("survey_quality", score, mistakes, missing,
                       fb or ["Survey covers all question types and was "
                              "previewed and published."], done, 6))

    # 4. Customer research analysis (15)
    mistakes, missing, fb = [], [], []
    if s["survey_responses"] < 10:
        missing.append(f"at least 10 customer responses "
                       f"({s['survey_responses']} collected)")
        fb.append("Collect at least 10 simulated responses before "
                  "trusting the insights.")
    labels = {"preferences": "customer preferences",
              "problems": "customer problems",
              "preferred_products": "preferred products/services",
              "budget_preferences": "budget preferences",
              "expectations": "customer expectations"}
    for key, label in labels.items():
        if not ins[key]:
            missing.append(label)
            fb.append(f"Identify {label} from the survey responses.")
    score = (5 if s["survey_responses"] >= 10
             else s["survey_responses"] * 0.5) \
        + 2 * s["insights_identified"]
    if s["survey_responses"] >= 50:
        score = min(15, score + 0)  # volume beyond 10 is already full marks
    done = (1 if s["survey_responses"] >= 10 else 0) \
        + s["insights_identified"]
    areas.append(_area("research_analysis", score, mistakes, missing,
                       fb or ["Responses analysed: preferences, problems, "
                              "products, budget and expectations identified."],
                       done, 6))

    # 5. Buyer persona accuracy (20)
    mistakes, missing, fb = [], [], []
    best = max(personas, key=lambda f: sum(
        bool(f[k]) for k in ("name", "age_group", "occupation", "location",
                             "interests", "goals", "challenges",
                             "buying_behaviour", "preferred_platforms")),
        default=None)
    field_labels = {"name": "customer name", "age_group": "age group",
                    "occupation": "occupation", "location": "location",
                    "interests": "interests", "goals": "goals",
                    "challenges": "challenges",
                    "buying_behaviour": "buying behaviour",
                    "preferred_platforms": "preferred digital platforms"}
    filled = 0
    if not best:
        missing.append("generated buyer persona")
        fb.append("Submit your customer research to the ChatGPT simulation "
                  "and generate a buyer persona.")
    else:
        for key, label in field_labels.items():
            if best[key]:
                filled += 1
            else:
                missing.append(f"persona {label}")
                fb.append(f"Add the persona's {label}, then regenerate/edit.")
    grounded = 0
    if best:
        if _overlap(best["challenges"], ins["problems"]):
            grounded += 1
        else:
            mistakes.append("Persona challenges do not match the customer "
                            "problems found in research.")
            fb.append("Base persona challenges on survey problems: "
                      + (", ".join(ins["problems"][:3]) or "collect responses first"))
        if _overlap(best["preferred_platforms"],
                    ins["discovery_channels"] + ["Instagram", "WhatsApp",
                                                  "Google Search", "YouTube",
                                                  "Facebook"]):
            grounded += 1
        if best["location"] and s["location"] and \
                best["location"].lower() in s["location"].lower():
            grounded += 1
        elif best["location"]:
            mistakes.append("Persona location differs from the business "
                            "location — check it is intentional.")
    score = (12 * filled / 9 if best else 0) + 2 * grounded \
        + (2 if len(personas) >= 2 else 0)
    done = filled + grounded
    areas.append(_area("buyer_persona", score, mistakes, missing,
                       fb or ["Persona is complete and grounded in your "
                              "customer research."], done, 12))

    # 6. Marketing objective and KPI configuration (15)
    mistakes, missing, fb = [], [], []
    checks = [("one marketing objective", bool(s["objective"])),
              ("target audience", bool(s["target_audience"])),
              ("measurable target", s["objective_target"] > 0),
              ("completion period", s["objective_period_days"] > 0),
              ("2 or more KPIs", s["kpis"] >= 2),
              ("measurable KPIs", s["kpis_measurable"] >= 2)]
    for label, ok in checks:
        if not ok:
            missing.append(label)
            fb.append(f"Configure {label} "
                      f"(example: 100 enquiries in 30 days; KPIs: number "
                      f"of enquiries, cost per lead).")
    if s["objective"] and s["objective_target"] <= 0:
        mistakes.append("Objective has no measurable numeric target.")
    score = 2.5 * sum(ok for _, ok in checks)
    areas.append(_area("objectives_kpi", score, mistakes, missing,
                       fb or ["Objective is measurable with 2+ KPIs and a "
                              "completion period."],
                       sum(ok for _, ok in checks), len(checks)))

    crit = critical_failures(ws)
    total = sum(a["score"] for a in areas)
    completion = round(100 * sum(a["checklist_done"] for a in areas)
                       / sum(a["checklist_total"] for a in areas))
    mastery = total >= MASTERY_THRESHOLD and not crit
    weak = [a for a in areas if a["percentage"] < MASTERY_THRESHOLD]
    attempt = int(_num(ws.get("attempt_number") or ws.get("attempt") or 1))
    retry_scenario = None
    if not mastery:
        base = RETRY_SCENARIOS[(attempt - 1) % len(RETRY_SCENARIOS)]
        retry_scenario = {**base,
                          "focus_areas": [a["id"] for a in weak],
                          "instruction": "Retry with this new practical "
                                         "scenario, focusing on: "
                                         + ", ".join(a["title"] for a in weak)}
    mistakes = [{"area": a["id"], "detail": m}
                for a in areas for m in a["mistakes"]]
    mistakes += [{"area": "critical", "detail": c["detail"]} for c in crit]
    return {
        "overall_score": total, "quality_score": total,
        "overall_completion_percentage": completion,
        "completion_percentage": completion,
        "mastery_threshold": MASTERY_THRESHOLD,
        "mastery": mastery, "passed": mastery,
        "activity_scores": areas,
        "areas": {a["id"]: a for a in areas},
        "stage_completion": [
            {"stage": st["stage"], "id": st["id"], "title": st["title"],
             "completion_percentage": round(
                 sum(a["completion_percentage"] for a in areas
                     if a["stage"] == st["stage"])
                 / max(1, sum(1 for a in areas
                              if a["stage"] == st["stage"])))}
            for st in STAGES],
        "mistakes": mistakes,
        "missing_information": [
            {"area": a["id"], "detail": m}
            for a in areas for m in a["missing_information"]],
        "feedback": [f for a in areas for f in a["feedback"]],
        "improvement_suggestions": [
            f for a in weak for f in a["improvement_suggestions"]],
        "incorrect_activities": [a["id"] for a in weak],
        "activities_to_improve": [
            {"id": a["id"], "title": a["title"],
             "percentage": a["percentage"],
             "improvement_suggestions": a["improvement_suggestions"]}
            for a in weak],
        "retry_required": not mastery,
        "retry_scenario": retry_scenario,
        "next_module_unlocked": mastery,
        "next_module": NEXT_MODULE if mastery else None,
        "module_completion_message": (
            f"Module 1 complete — mastery {total}% (threshold "
            f"{MASTERY_THRESHOLD}%). Module 2: {NEXT_MODULE['title']} "
            f"is unlocked." if mastery else None),
        "critical_failures": crit,
    }


def rubric(ws):
    result = assessment(ws)
    parts = {a["id"]: a["score"] for a in result["activity_scores"]}
    return {"parts": parts,
            "max": {a["id"]: a["max"] for a in result["activity_scores"]},
            "total": result["overall_score"],
            # Legacy 5-part view for older frontend builds.
            "legacy_parts": {
                "registration": parts["business_profile"],
                "competitor_research": parts["competitor_research"],
                "customer_research": parts["survey_quality"]
                + parts["research_analysis"],
                "personas": parts["buyer_persona"],
                "objectives_kpi": parts["objectives_kpi"]}}


def critical_failures(ws):
    ws = _dict(ws)
    b = _business(ws)
    s = stats(ws)
    out = []
    if not s["business_name"]:
        out.append({"code": "no_business_name",
                    "detail": "Business not registered: add a business name "
                              "first. Every later stage uses this profile."})
    email = _s(b.get("email"))
    if email and not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email):
        out.append({"code": "invalid_email",
                    "detail": "Business email format is invalid."})
    _, selected = _competitors(ws)
    names = [_s(c.get("name")).lower() for c in selected]
    if s["business_name"] and s["business_name"].lower() in names:
        out.append({"code": "self_as_competitor",
                    "detail": "Your own business is selected as a competitor."})
    if len(names) != len(set(names)):
        out.append({"code": "duplicate_competitor",
                    "detail": "Duplicate competitor entries in the "
                              "comparison workspace."})
    _, survey, questions, _, _ = _survey(ws)
    if (survey.get("published") or survey.get("publish")) and not questions:
        out.append({"code": "survey_published_no_questions",
                    "detail": "Survey published with no questions."})
    for f in (_persona_fields(p) for p in _personas(ws)):
        if not f["challenges"]:
            out.append({"code": "persona_no_challenges",
                        "detail": f"Persona '{f['name']}' has no challenges. "
                                  f"Ads speak to challenges."})
            break
    if s["objective"] and s["objective_target"] <= 0:
        out.append({"code": "objective_no_target",
                    "detail": "Objective has no measurable numeric target. "
                              "'Generate 100 enquiries in 30 days' is "
                              "measurable; 'grow sales' is not."})
    if s["objective"] and s["kpis"] < 2:
        out.append({"code": "kpis_below_two",
                    "detail": "Configure 2 or more KPIs for the objective "
                              "(example: number of enquiries, cost per lead)."})
    return out


def verdict(score):
    if score >= MASTERY_THRESHOLD:
        return "Module 1 mastery — next module unlocked"
    if score >= 60:
        return "Close to mastery — fix weak activities and retry"
    if score >= 40:
        return "On track"
    if score >= 20:
        return "Building foundation"
    return "Just started"


def simulate(ws):
    ws = copy.deepcopy(_dict(ws))
    result = assessment(ws)
    s = stats(ws)
    demand = min(100, 30 + min(30, s["survey_responses"] // 2)
                 + 5 * len(s["pain_points"]) + 5 * len(s["buying_factors"]))
    competition = min(100, 25 * s["selected_competitors"]
                      + int(s["avg_competitor_rating"] * 5))
    return {"label": LABEL, "tool": TOOL_NAME,
            "engine_version": ENGINE_VERSION,
            "simulated_tools": SIMULATED_TOOLS, "stages": STAGES,
            "stats": s, "rubric": rubric(ws),
            "assessment": result,
            "quality_score": result["overall_score"],
            "overall_score": result["overall_score"],
            "completion_percentage": result["completion_percentage"],
            "overall_completion_percentage":
                result["overall_completion_percentage"],
            "activity_scores": result["activity_scores"],
            "mistakes": result["mistakes"],
            "feedback": result["feedback"],
            "improvement_suggestions": result["improvement_suggestions"],
            "mastery_threshold": MASTERY_THRESHOLD,
            "mastery": result["mastery"],
            "retry_required": result["retry_required"],
            "retry_scenario": result["retry_scenario"],
            "next_module_unlocked": result["next_module_unlocked"],
            "next_module": result["next_module"],
            "module_completion_message":
                result["module_completion_message"],
            "verdict": verdict(result["overall_score"]),
            "market_snapshot": {"demand_score": demand,
                                "competition_intensity": competition,
                                "avg_competitor_rating":
                                    s["avg_competitor_rating"],
                                "top_pain_points": s["pain_points"][:3],
                                "top_buying_factors":
                                    s["buying_factors"][:3]},
            "critical_failures": result["critical_failures"]}


# Five tasks aligned to the five practical stages.
TASKS = [
    {"id": 1, "stage": 1, "xp": 50,
     "title": "Stage 1 · Create the business profile",
     "brief": "Register the practice business: name, category, products or "
              "services, location, price range and description. Save it — "
              "every later stage uses this profile.",
     "criteria": ["Name, category, location set", "Products/services listed",
                  "Price range set", "Description 30+ characters"]},
    {"id": 2, "stage": 2, "xp": 60, "tool": "google_search",
     "title": "Stage 2 · Competitor research (Google Search simulation)",
     "brief": "Search the simulated Google Search, open competitor "
              "profiles, select 3 relevant competitors and complete the "
              "comparison workspace: products, pricing, website, reviews.",
     "criteria": ["3 competitors selected",
                  "Comparison complete for 3 (products/pricing/website/reviews)",
                  "Weakness noted for 3"]},
    {"id": 3, "stage": 3, "xp": 70, "tool": "google_forms",
     "title": "Stage 3 · Customer research (Google Forms simulation)",
     "brief": "Create a survey with multiple-choice, short-answer and "
              "rating questions, preview and publish it, collect 10+ "
              "responses and identify preferences, problems, preferred "
              "products, budget and expectations.",
     "criteria": ["5+ questions, all 3 question types",
                  "Previewed and published", "10+ responses",
                  "Insights identified (preferences/problems/products/"
                  "budget/expectations)"]},
    {"id": 4, "stage": 4, "xp": 80, "tool": "chatgpt",
     "title": "Stage 4 · Buyer persona (ChatGPT simulation)",
     "brief": "Submit customer research to the simulated ChatGPT, "
              "generate a buyer persona with name, age group, occupation, "
              "location, interests, goals, challenges, buying behaviour "
              "and preferred platforms. Edit/regenerate until accurate.",
     "criteria": ["Complete persona (all 9 fields)",
                  "Challenges match research problems"]},
    {"id": 5, "stage": 5, "xp": 120, "tool": "chatgpt",
     "title": "Stage 5 · Objective, KPIs & module mastery",
     "brief": "Set one marketing objective with target audience, "
              "measurable target and completion period, configure 2+ KPIs "
              "and reach 80% module mastery to unlock Module 2.",
     "criteria": ["Objective + audience + target + period",
                  "2+ measurable KPIs",
                  "Module mastery 80%+, zero criticals, Module 2 unlocked"]},
]
TASK_BY_ID = {t["id"]: t for t in TASKS}
TOTAL_XP = sum(t["xp"] for t in TASKS)


def _c(label, target, achieved, met, hint):
    return {"label": label, "target": target, "achieved": achieved,
            "met": bool(met), "hint": hint}


def grade_task(task_id, ws):
    ws = copy.deepcopy(_dict(ws))
    s, sim = stats(ws), simulate(ws)
    result = sim["assessment"]
    qtypes = set(s["survey_question_types"])
    personas = [_persona_fields(p) for p in _personas(ws)]
    checks = {
        1: [_c("Business profile", "name+category+location",
               f"{s['business_name'] or '—'} / {s['category'] or '—'} / "
               f"{s['location'] or '—'}",
               bool(s["business_name"] and s["category"] and s["location"]),
               "Fill name, category, location."),
            _c("Products/services", "listed",
               ", ".join(s["products_services"]) or "—",
               bool(s["products_services"]),
               "List what the business sells."),
            _c("Price range", "set", s["price_range"] or "—",
               bool(s["price_range"]), "Example: ₹599–₹1,499."),
            _c("Description", "30+ chars",
               len(s["description"] or s["usp"]),
               len(s["description"] or s["usp"]) >= 30,
               "Describe the business in 2 clear lines.")],
        2: [_c("Competitors selected", "3", s["selected_competitors"],
               s["selected_competitors"] >= 3,
               "Select 3 relevant competitors from search results."),
            _c("Comparison complete", "3", s["competitors_complete"],
               s["competitors_complete"] >= 3,
               "Products, pricing, website and reviews for each."),
            _c("Weakness noted", "3", s["competitors_with_weakness"],
               s["competitors_with_weakness"] >= 3,
               "Weakness = your marketing angle.")],
        3: [_c("Survey questions", "5+, 3 types",
               f"{s['survey_questions']} questions, types: "
               f"{', '.join(sorted(qtypes)) or '—'}",
               s["survey_questions"] >= 5
               and bool(qtypes & {"multiple_choice", "mcq", "choice"})
               and bool(qtypes & {"short_answer", "short_text", "text"})
               and bool(qtypes & {"rating", "scale", "likert"}),
               "Multiple-choice + short-answer + rating questions."),
            _c("Previewed & published", "yes",
               f"preview={s['survey_previewed']}, "
               f"published={s['survey_published']}",
               s["survey_previewed"] and s["survey_published"],
               "Preview first, then publish the simulated survey."),
            _c("Responses", "10+", s["survey_responses"],
               s["survey_responses"] >= 10,
               "Collect at least 10 simulated responses."),
            _c("Insights identified", "5 areas",
               f"{s['insights_identified']}/5",
               s["insights_identified"] >= 5,
               "Preferences, problems, products, budget, expectations.")],
        4: [_c("Complete persona", "all 9 fields",
               f"{s['personas_complete']} complete",
               s["personas_complete"] >= 1,
               "Name, age, occupation, location, interests, goals, "
               "challenges, buying behaviour, platforms."),
            _c("Grounded in research", "challenges match problems",
               "; ".join(personas[0]["challenges"]) if personas else "—",
               bool(personas) and _overlap(
                   personas[0]["challenges"], s["pain_points"]),
               "Persona challenges must come from survey problems.")],
        5: [_c("Objective configured", "objective+audience+target+period",
               s["objective"] or "—",
               bool(s["objective"] and s["target_audience"]
                    and s["objective_target"] > 0
                    and s["objective_period_days"] > 0),
               "Example: 100 enquiries, women 22–45, in 30 days."),
            _c("KPIs", "2+ measurable", s["kpis_measurable"],
               s["kpis_measurable"] >= 2,
               "Example: number of enquiries, cost per lead."),
            _c("Module mastery 80%+", "80+ / 0 criticals",
               f"{result['overall_score']}% / "
               f"{len(result['critical_failures'])} criticals",
               result["mastery"],
               "Fix activities below 80% and retry — see feedback.")],
    }
    rows = checks[int(task_id)]
    # Criticals block only their own stage (all block final mastery),
    # so an unfinished Stage 5 never blocks Stage 1 grading.
    stage_crits = {
        1: {"no_business_name", "invalid_email"},
        2: {"self_as_competitor", "duplicate_competitor"},
        3: {"survey_published_no_questions"},
        4: {"persona_no_challenges"},
        5: None,  # all criticals
    }[int(task_id)]
    crit = [c for c in result["critical_failures"]
            if stage_crits is None or c["code"] in stage_crits]
    passed = all(r["met"] for r in rows) and not crit
    task = TASK_BY_ID[int(task_id)]
    return {"task_id": int(task_id), "stage": task["stage"],
            "title": task["title"], "passed": passed,
            "xp": task["xp"] if passed else 0, "xp_available": task["xp"],
            "criteria": rows, "quality_score": result["overall_score"],
            "completion_percentage": result["completion_percentage"],
            "assessment": result,
            "activity_scores": result["activity_scores"],
            "mistakes": result["mistakes"],
            "feedback": result["feedback"],
            "improvement_suggestions": result["improvement_suggestions"],
            "mastery_threshold": MASTERY_THRESHOLD,
            "mastery": result["mastery"],
            "retry_required": result["retry_required"],
            "retry_scenario": result["retry_scenario"],
            "next_module_unlocked": result["next_module_unlocked"],
            "next_module": result["next_module"],
            "module_completion_message":
                result["module_completion_message"],
            "critical_failures": crit, "stats": s}


def public_tasks(progress=None):
    progress = progress or {}
    out, unlocked = [], True
    for t in TASKS:
        p = progress.get(t["id"], {})
        status = "passed" if p.get("passed") else \
            "available" if unlocked else "locked"
        if not p.get("passed"):
            unlocked = False
        out.append({**t, "status": status, "best_score": p.get("best_score")})
    return {"label": LABEL, "tool": TOOL_NAME, "total_xp": TOTAL_XP,
            "mastery_threshold": MASTERY_THRESHOLD, "stages": STAGES,
            "simulated_tools": SIMULATED_TOOLS,
            "xp_earned": sum(t["xp"] for t in TASKS
                             if progress.get(t["id"], {}).get("passed")),
            "tasks": out}


def _survey_questions():
    return [
        {"text": "Which clothing do you prefer for daily wear?",
         "type": "multiple_choice",
         "options": ["Cotton kurtis", "Sarees", "Dresses", "Leggings"]},
        {"text": "What is your biggest problem when buying clothes online?",
         "type": "multiple_choice",
         "options": ["Sizes/fit confusion", "Price too high",
                     "No home delivery", "Quality not trusted"]},
        {"text": "Which product would you buy next from us?",
         "type": "multiple_choice",
         "options": ["Kurtis", "Sarees", "Festive sets", "Nightwear"]},
        {"text": "What is your usual budget for one outfit?",
         "type": "multiple_choice",
         "options": ["Under ₹600", "₹600–₹1,000", "₹1,000–₹1,500",
                     "Above ₹1,500"]},
        {"text": "What do you expect from a clothing store?",
         "type": "short_answer"},
        {"text": "How would you rate easy exchange and delivery?",
         "type": "rating", "scale": 5},
    ]


def starter_workspace():
    return {"mode": "guided",
            "business": {"name": "Kavya Clothing", "owner": "Kavya",
                         "category": "Clothing & Fashion",
                         "location": "Coimbatore", "city": "Coimbatore",
                         "products_services": ["Cotton kurtis", "Sarees"],
                         "price_range": "₹599–₹1,499",
                         "description": "Cotton ethnic wear for women in "
                                        "Coimbatore with easy 7-day exchange.",
                         "tagline": "Everyday ethnic wear, honest prices",
                         "usp": "Cotton ethnic wear stitched in Coimbatore, "
                                "easy exchange within 7 days",
                         "target_market": "Women 22-45, Coimbatore",
                         "website": "", "email": "hello@kavyaclothing.example",
                         "phone": "", "gst_registered": False,
                         "udyam_registered": True, "logo_text": "KC",
                         "brand_colors": ["#7c3aed", "#f59e0b"],
                         "monthly_budget_inr": 15000},
            "competitors": [dict(COMPETITOR_SEED[0], selected=True)],
            "survey": {"title": "Kavya Clothing customer survey",
                       "questions": _survey_questions()[:2],
                       "previewed": False, "published": False,
                       "responses": []},
            "customer_research": {
                "survey_responses": 0, "interviews": 2,
                "pain_points": ["Sizes/fit confusion"],
                "buying_factors": ["Price", "Quality"],
                "discovery_channels": ["Instagram", "WhatsApp"],
                "insights": {"preferences": ["Cotton kurtis"],
                             "problems": ["Sizes/fit confusion"]}},
            "personas": [{"name": "Priya, Working Professional",
                          "age_range": "25-34", "occupation": "IT employee",
                          "location": "Coimbatore", "city": "Coimbatore",
                          "interests": ["Office ethnic wear", "Instagram reels"],
                          "goals": ["Comfortable office ethnic wear"],
                          "challenges": ["Sizes/fit confusion"],
                          "pains": ["Sizes/fit confusion"],
                          "buying_behaviour": "Compares reviews, orders on "
                                              "WhatsApp, pays by UPI",
                          "preferred_platforms": ["Instagram", "WhatsApp"],
                          "channels": ["Instagram", "WhatsApp"],
                          "budget_inr": 3000}],
            "marketing_objective": {
                "objective": "Generate customer enquiries",
                "target_audience": "Women 22–45 in Coimbatore",
                "target": 100, "unit": "enquiries", "timeframe_days": 30,
                "kpis": [{"name": "Number of enquiries", "target": 100}]},
            "objectives": [{"goal": "Generate customer enquiries",
                            "kpi": "Number of enquiries", "target": 100,
                            "unit": "enquiries", "timeframe_days": 30}]}


def reference_workspace():
    ws = starter_workspace()
    ws["mode"] = "independent"
    ws["business"]["gst_registered"] = True
    ws["competitors"] = [dict(c, selected=True)
                         for c in COMPETITOR_SEED[:3]]
    ws["survey"] = {"title": "Kavya Clothing customer survey",
                    "questions": _survey_questions(),
                    "previewed": True, "published": True,
                    "responses": copy.deepcopy(SAMPLE_RESPONSES)}
    ws["customer_research"] = {
        "survey_responses": len(SAMPLE_RESPONSES), "interviews": 8,
        "pain_points": ["Sizes/fit confusion",
                        "Slow response on WhatsApp", "No home delivery"],
        "buying_factors": ["Price", "Quality", "Reviews & ratings"],
        "discovery_channels": ["Instagram", "WhatsApp", "Google Search"],
        "insights": {
            "preferences": ["Cotton kurtis for office", "Festival sarees",
                            "WhatsApp ordering"],
            "problems": ["Sizes/fit confusion",
                         "Slow response on WhatsApp", "No home delivery"],
            "preferred_products": ["Kurtis", "Sarees", "Festive sets"],
            "budget_preferences": ["₹800–₹1,200", "₹1,500–₹2,500"],
            "expectations": ["Easy exchange", "Reply within an hour",
                             "Clear size chart"]}}
    ws["personas"].append(
        {"name": "Meena, Homemaker", "age_range": "35-44",
         "occupation": "Homemaker", "location": "Coimbatore",
         "city": "Coimbatore",
         "interests": ["Festival shopping", "WhatsApp offers"],
         "goals": ["Festival sarees for family at honest price"],
         "challenges": ["Price too high", "No home delivery"],
         "pains": ["Price too high", "No home delivery"],
         "buying_behaviour": "Asks family, buys in store or WhatsApp, "
                             "prefers COD",
         "preferred_platforms": ["WhatsApp", "Walk-in / Offline"],
         "channels": ["WhatsApp", "Walk-in / Offline"],
         "budget_inr": 5000})
    ws["marketing_objective"]["kpis"] = [
        {"name": "Number of enquiries", "target": 100},
        {"name": "Cost per lead (₹)", "target": 150}]
    return ws


SCENARIO = {"label": LABEL, "tool": TOOL_NAME, "brand": BRAND,
            "module": "Module 1: Brand Setup & Market Research",
            "simulated_tools": SIMULATED_TOOLS, "stages": STAGES,
            "mastery_threshold": MASTERY_THRESHOLD,
            "next_module": NEXT_MODULE,
            "assessment_areas": AREA_DEFS,
            "retry_scenarios": RETRY_SCENARIOS,
            "categories": CATEGORIES, "cities": CITIES, "channels": CHANNELS,
            "pain_points": PAIN_POINTS, "buying_factors": BUYING_FACTORS,
            "kpi_options": KPI_OPTIONS,
            "competitor_results": COMPETITOR_SEED,
            "competitor_seed": COMPETITOR_SEED,
            "sample_customer_responses": SAMPLE_RESPONSES,
            "starter_workspace": starter_workspace(),
            "guidance": ["Complete the business profile first — every stage "
                         "uses the same business",
                         "Select 3 relevant competitors and complete the "
                         "comparison workspace",
                         "Survey: multiple-choice + short-answer + rating, "
                         "preview, publish, collect 10+ responses",
                         "Persona must be based on customer research data",
                         "One objective, measurable target, period, 2+ KPIs",
                         "Mastery is 80% — below that, fix weak activities "
                         "and retry with a new scenario"]}


def _digest(obj):
    return hashlib.sha256(json.dumps(obj, sort_keys=True,
                                     default=str).encode()).hexdigest()[:24]


def _progress(user):
    progress = {}
    for run in SimulationRun.objects.filter(
            user=user, scenario__startswith="brandlab-task-"):
        try:
            tid = int(run.scenario.rsplit("-", 1)[1])
        except (ValueError, IndexError):
            continue
        entry = progress.setdefault(tid, {"passed": False, "best_score": 0})
        if run.result.get("passed"):
            entry["passed"] = True
        entry["best_score"] = max(entry["best_score"],
                                  run.result.get("quality_score", 0))
    return progress


class BrandLabScenarioView(APIView):
    def get(self, request):
        return Response(SCENARIO)


class BrandLabSimulateView(APIView):
    def post(self, request):
        ws = request.data.get("workspace") or request.data
        result = simulate(ws)
        SimulationRun.objects.get_or_create(
            idempotency_key=f"brandlab-sim:{request.user.id}:"
                            f"{ENGINE_VERSION}:{_digest(ws)}",
            defaults={"user": request.user, "scenario": "brandlab",
                      "inputs": {"workspace": ws}, "result": result})
        return Response(result)


class BrandLabTasksView(APIView):
    def get(self, request):
        return Response(public_tasks(_progress(request.user)))


class BrandLabTaskGradeView(APIView):
    def post(self, request):
        task_id = request.data.get("task_id")
        if str(task_id) not in {str(t) for t in TASK_BY_ID}:
            return Response({"detail": "Unknown task_id."}, status=400)
        task_id = int(task_id)
        if task_id > 1 and not _progress(request.user).get(
                task_id - 1, {}).get("passed"):
            return Response({"detail": f"Task {task_id} is locked. "
                                       f"Pass task {task_id - 1} first."},
                            status=403)
        ws = request.data.get("workspace") or {}
        report = grade_task(task_id, ws)
        attempt = request.data.get("attempt_id") or _digest(ws)
        SimulationRun.objects.get_or_create(
            idempotency_key=f"brandlab-task:{request.user.id}:"
                            f"{task_id}:{attempt}",
            defaults={"user": request.user,
                      "scenario": f"brandlab-task-{task_id}",
                      "inputs": {"workspace": ws}, "result": report})
        return Response(report)


BRANDLAB_URLPATTERNS = [
    path("brandlab/scenario/", BrandLabScenarioView.as_view()),
    path("brandlab/simulate/", BrandLabSimulateView.as_view()),
    path("brandlab/tasks/", BrandLabTasksView.as_view()),
    path("brandlab/tasks/grade/", BrandLabTaskGradeView.as_view()),
]
