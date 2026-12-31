"""BrandLab M1 — Brand Setup & Market Research, actual-app style.

Student registers a practice business, researches competitors and customers,
creates buyer personas, configures marketing objectives/KPIs — like working
in a real brand/marketing workspace app. Own BrandLab branding, SIMULATED
educational data, deterministic scoring.

Workspace shape (frontend mirrors this exactly)::

    {
      "mode": "guided" | "independent",
      "business": {"name","owner","category","city","tagline","usp",
                   "target_market","website","email","phone",
                   "gst_registered": bool, "udyam_registered": bool,
                   "logo_text","brand_colors": [...], "monthly_budget_inr": int},
      "competitors": [{"name","price_level","rating","strengths":[],
                       "weaknesses":[],"channels":[]}],
      "customer_research": {"survey_responses": int, "interviews": int,
                            "pain_points": [], "buying_factors": [],
                            "discovery_channels": []},
      "personas": [{"name","age_range","occupation","city","goals":[],
                    "pains":[],"budget_inr": int,"channels":[]}],
      "objectives": [{"goal","kpi","target": number,"unit","timeframe_days": int}],
    }

Parent wiring: add BRANDLAB_URLPATTERNS to apps/simulators/urls.py.
Mounted under api/v1/simulators/.
"""
import copy
import hashlib
import json
import re

from django.urls import path
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import SimulationRun

ENGINE_VERSION = "brandlab-engine-v1"
LABEL = "SIMULATED educational data — practice business, no real registration"
TOOL_NAME = "BrandLab"
BRAND = "Kavya Clothing (fictional practice brand)"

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
KPI_OPTIONS = ["Monthly orders", "Monthly revenue (₹)", "New leads",
               "Instagram followers", "WhatsApp enquiries",
               "Website visits", "Conversion rate (%)",
               "Repeat customers (%)", "Average order value (₹)",
               "Cost per lead (₹)"]
COMPETITOR_SEED = [
    {"name": "StyleKart Fashion", "price_level": "Mid", "rating": 4.3,
     "strengths": ["Strong Instagram reels", "Festival offers"],
     "weaknesses": ["Slow WhatsApp replies"], "channels": ["Instagram", "Walk-in / Offline"]},
    {"name": "Trendy Threads", "price_level": "Budget", "rating": 3.9,
     "strengths": ["Low prices", "Marketplace presence"],
     "weaknesses": ["Quality complaints", "No returns"],
     "channels": ["Marketplace (Amazon/Meesho)", "Facebook"]},
    {"name": "Ethnic Roots Boutique", "price_level": "Premium", "rating": 4.7,
     "strengths": ["Premium fabric quality", "Loyal repeat customers"],
     "weaknesses": ["High prices", "No online store"],
     "channels": ["Walk-in / Offline", "Referral"]},
]


def _s(v):
    return str(v or "").strip()


def _list(v):
    return [x for x in (v or []) if _s(x)]


def stats(ws):
    b = ws.get("business") or {}
    comps = [c for c in (ws.get("competitors") or []) if _s(c.get("name"))]
    cr = ws.get("customer_research") or {}
    personas = [p for p in (ws.get("personas") or []) if _s(p.get("name"))]
    objs = [o for o in (ws.get("objectives") or []) if _s(o.get("goal"))]
    return {
        "business_name": _s(b.get("name")), "category": _s(b.get("category")),
        "city": _s(b.get("city")), "usp": _s(b.get("usp")),
        "gst_registered": bool(b.get("gst_registered")),
        "udyam_registered": bool(b.get("udyam_registered")),
        "brand_colors": _list(b.get("brand_colors")),
        "monthly_budget_inr": int(b.get("monthly_budget_inr") or 0),
        "competitors": len(comps),
        "competitors_with_weakness": sum(1 for c in comps if _list(c.get("weaknesses"))),
        "competitors_with_channels": sum(1 for c in comps if _list(c.get("channels"))),
        "avg_competitor_rating": round(
            sum(float(c.get("rating") or 0) for c in comps) / len(comps), 2) if comps else 0,
        "survey_responses": int(cr.get("survey_responses") or 0),
        "interviews": int(cr.get("interviews") or 0),
        "pain_points": _list(cr.get("pain_points")),
        "buying_factors": _list(cr.get("buying_factors")),
        "discovery_channels": _list(cr.get("discovery_channels")),
        "personas": len(personas),
        "personas_complete": sum(1 for p in personas
                                 if _list(p.get("goals")) and _list(p.get("pains"))
                                 and _list(p.get("channels"))),
        "objectives": len(objs),
        "objectives_measurable": sum(1 for o in objs
                                     if _s(o.get("kpi")) and float(o.get("target") or 0) > 0
                                     and int(o.get("timeframe_days") or 0) > 0),
    }


def rubric(ws):
    b = ws.get("business") or {}
    s = stats(ws)
    registration = sum([
        4 if s["business_name"] else 0,
        3 if s["category"] else 0,
        3 if s["city"] else 0,
        4 if len(s["usp"]) >= 15 else 2 if s["usp"] else 0,
        2 if _s(b.get("tagline")) else 0,
        2 if s["gst_registered"] or s["udyam_registered"] else 0,
        2 if len(s["brand_colors"]) >= 2 else 1 if s["brand_colors"] else 0,
    ])
    competitor = sum([
        8 if s["competitors"] >= 3 else 5 if s["competitors"] == 2 else 2 if s["competitors"] == 1 else 0,
        6 if s["competitors_with_weakness"] >= 3 else 2 * s["competitors_with_weakness"],
        6 if s["competitors_with_channels"] >= 3 else 2 * s["competitors_with_channels"],
    ])
    customer = sum([
        6 if s["survey_responses"] >= 50 else 4 if s["survey_responses"] >= 25 else 2 if s["survey_responses"] > 0 else 0,
        4 if s["interviews"] >= 5 else 2 if s["interviews"] > 0 else 0,
        5 if len(s["pain_points"]) >= 3 else 2 * len(s["pain_points"]) if len(s["pain_points"]) < 3 else 5,
        5 if len(s["buying_factors"]) >= 3 else 2 * len(s["buying_factors"]) if len(s["buying_factors"]) < 3 else 5,
    ])
    customer = min(20, customer)
    persona = sum([
        8 if s["personas"] >= 2 else 4 if s["personas"] == 1 else 0,
        8 if s["personas_complete"] >= 2 else 4 * s["personas_complete"],
        4 if s["personas"] and all(int(p.get("budget_inr") or 0) > 0
                                   for p in (ws.get("personas") or []) if _s(p.get("name"))) else 0,
    ])
    objectives = sum([
        8 if s["objectives"] >= 3 else 5 if s["objectives"] == 2 else 2 if s["objectives"] == 1 else 0,
        8 if s["objectives_measurable"] >= 3 else 3 * s["objectives_measurable"] if s["objectives_measurable"] < 3 else 8,
        4 if s["monthly_budget_inr"] >= 5000 else 2 if s["monthly_budget_inr"] > 0 else 0,
    ])
    objectives = min(20, objectives)
    parts = {"registration": min(20, registration), "competitor_research": min(20, competitor),
             "customer_research": customer, "personas": min(20, persona),
             "objectives_kpi": objectives}
    return {"parts": parts, "total": min(100, sum(parts.values())),
            "max": {k: 20 for k in parts}}


def critical_failures(ws):
    b = ws.get("business") or {}
    s = stats(ws)
    out = []
    if not s["business_name"]:
        out.append({"code": "no_business_name",
                    "detail": "Business not registered: add a business name first. Every later module markets this business."})
    email = _s(b.get("email"))
    if email and not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email):
        out.append({"code": "invalid_email",
                    "detail": "Business email format is invalid. Customers and ad platforms will reject it."})
    names = [_s(c.get("name")).lower() for c in (ws.get("competitors") or []) if _s(c.get("name"))]
    if s["business_name"] and s["business_name"].lower() in names:
        out.append({"code": "self_as_competitor",
                    "detail": "Your own business is listed as a competitor. Research real competitors, not yourself."})
    if len(names) != len(set(names)):
        out.append({"code": "duplicate_competitor",
                    "detail": "Duplicate competitor entries. Merge them — duplicate research wastes the analysis."})
    for p in (ws.get("personas") or []):
        if _s(p.get("name")) and not _list(p.get("pains")):
            out.append({"code": "persona_no_pains",
                        "detail": f"Persona '{_s(p.get('name'))}' has no pain points. Ads speak to pains — a persona without pains cannot guide creative."})
            break
    for o in (ws.get("objectives") or []):
        if _s(o.get("goal")) and float(o.get("target") or 0) <= 0:
            out.append({"code": "kpi_no_target",
                        "detail": f"Objective '{_s(o.get('goal'))}' has no numeric KPI target. 'Grow sales' is a wish; '300 orders in 90 days' is a KPI."})
            break
    if s["objectives"] and s["monthly_budget_inr"] == 0:
        out.append({"code": "objectives_no_budget",
                    "detail": "Objectives set with zero marketing budget. Set a monthly budget so targets stay realistic."})
    return out


def verdict(score):
    if score >= 85:
        return "Brand foundation ready for marketing"
    if score >= 70:
        return "Strong start — polish weak section"
    if score >= 50:
        return "On track"
    if score >= 25:
        return "Building foundation"
    return "Just started"


def simulate(ws):
    ws = copy.deepcopy(ws or {})
    crit, rub, s = critical_failures(ws), rubric(ws), stats(ws)
    # Deterministic market snapshot from research inputs (simulated).
    demand = min(100, 30 + min(30, s["survey_responses"] // 2)
                 + 5 * len(s["pain_points"]) + 5 * len(s["buying_factors"]))
    competition = min(100, 25 * s["competitors"] + int(s["avg_competitor_rating"] * 5))
    return {"label": LABEL, "tool": TOOL_NAME, "engine_version": ENGINE_VERSION,
            "stats": s, "rubric": rub, "quality_score": rub["total"],
            "verdict": verdict(rub["total"]),
            "market_snapshot": {"demand_score": demand,
                                "competition_intensity": competition,
                                "avg_competitor_rating": s["avg_competitor_rating"],
                                "top_pain_points": s["pain_points"][:3],
                                "top_buying_factors": s["buying_factors"][:3]},
            "critical_failures": crit,
            "mastery": rub["total"] >= 70 and not crit,
            "feedback": _feedback(ws, crit)}


def _feedback(ws, crit):
    s = stats(ws)
    out = []
    if not s["business_name"]:
        out.append("Register the practice business: name, category, city, USP.")
    elif len(s["usp"]) < 15:
        out.append("USP is too short. Say why customers choose you in one clear line.")
    if s["competitors"] < 3:
        out.append(f"Competitor research: {s['competitors']}/3 competitors. Add 3 with strengths, weaknesses and channels.")
    if s["survey_responses"] < 50:
        out.append(f"Customer research: {s['survey_responses']} survey responses. Aim 50+ before trusting the pain points.")
    if s["personas_complete"] < 2:
        out.append("Create 2 complete buyer personas: goals, pains, budget, channels.")
    if s["objectives_measurable"] < 3:
        out.append("Set 3 measurable objectives: KPI + numeric target + timeframe.")
    if crit:
        out.append("Fix critical failures before running ads for this brand.")
    if not out:
        out.append("Brand foundation complete — ready for Website (M2) and Ads (M6/M7).")
    return out


TASKS = [
    {"id": 1, "title": "Register the practice business", "xp": 50,
     "brief": "Register Kavya Clothing (or your practice business): name, "
              "category, city, tagline, USP, brand colours, GST/Udyam.",
     "criteria": ["Business name, category, city set", "Clear USP (15+ chars)",
                  "2+ brand colours"]},
    {"id": 2, "title": "Research 3 competitors", "xp": 60,
     "brief": "Add 3 real-style competitors with rating, strengths, "
              "weaknesses and channels. Weaknesses are your ad angles.",
     "criteria": ["3+ competitors", "Weakness noted for 3",
                  "Channels noted for 3"]},
    {"id": 3, "title": "Run customer research", "xp": 70,
     "brief": "Collect 50+ survey responses and 5+ interviews. Pick "
              "top pain points and buying factors from evidence.",
     "criteria": ["50+ survey responses", "5+ interviews",
                  "3+ pain points", "3+ buying factors"]},
    {"id": 4, "title": "Create 2 buyer personas", "xp": 80,
     "brief": "Two personas with age, occupation, goals, pains, budget "
              "and channels. Every ad later targets one persona.",
     "criteria": ["2+ personas", "2 complete (goals+pains+channels)",
                  "Budget set for personas"]},
    {"id": 5, "title": "Brand foundation capstone", "xp": 120,
     "brief": "3 measurable objectives with KPI targets and timeframe, "
              "monthly budget set, brand score 85+, zero criticals.",
     "criteria": ["3 measurable objectives", "Monthly budget ₹5,000+",
                  "Brand score 85+, zero criticals"]},
]
TASK_BY_ID = {t["id"]: t for t in TASKS}
TOTAL_XP = sum(t["xp"] for t in TASKS)


def _c(label, target, achieved, met, hint):
    return {"label": label, "target": target, "achieved": achieved,
            "met": bool(met), "hint": hint}


def grade_task(task_id, ws):
    ws = copy.deepcopy(ws or {})
    s, crit, sim = stats(ws), critical_failures(ws), simulate(ws)
    checks = {
        1: [_c("Business registered", "name+category+city",
               f"{s['business_name'] or '—'} / {s['category'] or '—'} / {s['city'] or '—'}",
               bool(s["business_name"] and s["category"] and s["city"]),
               "Fill name, category, city."),
            _c("USP clear", "15+ chars", len(s["usp"]), len(s["usp"]) >= 15,
               "One line: why customers choose you."),
            _c("Brand colours", "2+", len(s["brand_colors"]),
               len(s["brand_colors"]) >= 2, "Pick primary + accent colour.")],
        2: [_c("Competitors", "3+", s["competitors"], s["competitors"] >= 3,
               "Add 3 competitors."),
            _c("Weakness noted", "3", s["competitors_with_weakness"],
               s["competitors_with_weakness"] >= 3, "Weakness = your ad angle."),
            _c("Channels noted", "3", s["competitors_with_channels"],
               s["competitors_with_channels"] >= 3, "Where do they get customers?")],
        3: [_c("Survey responses", "50+", s["survey_responses"],
               s["survey_responses"] >= 50, "Share survey on WhatsApp/Instagram."),
            _c("Interviews", "5+", s["interviews"], s["interviews"] >= 5,
               "Talk to 5 real customers."),
            _c("Pain points", "3+", len(s["pain_points"]),
               len(s["pain_points"]) >= 3, "Pick from survey evidence."),
            _c("Buying factors", "3+", len(s["buying_factors"]),
               len(s["buying_factors"]) >= 3, "Why do they buy?")],
        4: [_c("Personas", "2+", s["personas"], s["personas"] >= 2,
               "Create 2 personas."),
            _c("Complete personas", "2", s["personas_complete"],
               s["personas_complete"] >= 2, "Goals + pains + channels each."),
            _c("Persona budgets", "set", s["personas"],
               s["personas"] >= 2 and all(
                   int(p.get("budget_inr") or 0) > 0
                   for p in (ws.get("personas") or []) if _s(p.get("name"))),
               "Monthly spend budget per persona.")],
        5: [_c("Measurable objectives", "3", s["objectives_measurable"],
               s["objectives_measurable"] >= 3, "KPI + target + timeframe."),
            _c("Monthly budget", "₹5,000+", s["monthly_budget_inr"],
               s["monthly_budget_inr"] >= 5000, "Realistic starting budget."),
            _c("Brand score 85+, zero criticals", "85+ / 0",
               f"{sim['quality_score']} / {len(crit)}",
               sim["quality_score"] >= 85 and not crit,
               "Raise the weakest rubric section.")],
    }
    rows = checks[int(task_id)]
    passed = all(r["met"] for r in rows) and not crit
    task = TASK_BY_ID[int(task_id)]
    return {"task_id": int(task_id), "title": task["title"], "passed": passed,
            "xp": task["xp"] if passed else 0, "xp_available": task["xp"],
            "criteria": rows, "quality_score": sim["quality_score"],
            "critical_failures": crit, "stats": s, "feedback": sim["feedback"]}


def public_tasks(progress=None):
    progress = progress or {}
    out, unlocked = [], True
    for t in TASKS:
        p = progress.get(t["id"], {})
        status = "passed" if p.get("passed") else "available" if unlocked else "locked"
        if not p.get("passed"):
            unlocked = False
        out.append({**t, "status": status, "best_score": p.get("best_score")})
    return {"label": LABEL, "tool": TOOL_NAME, "total_xp": TOTAL_XP,
            "xp_earned": sum(t["xp"] for t in TASKS
                             if progress.get(t["id"], {}).get("passed")),
            "tasks": out}


def starter_workspace():
    return {"mode": "guided",
            "business": {"name": "Kavya Clothing", "owner": "Kavya",
                         "category": "Clothing & Fashion", "city": "Coimbatore",
                         "tagline": "Everyday ethnic wear, honest prices",
                         "usp": "Cotton ethnic wear stitched in Coimbatore, "
                                "easy exchange within 7 days",
                         "target_market": "Women 22-45, Coimbatore",
                         "website": "", "email": "hello@kavyaclothing.example",
                         "phone": "", "gst_registered": False,
                         "udyam_registered": True, "logo_text": "KC",
                         "brand_colors": ["#7c3aed", "#f59e0b"],
                         "monthly_budget_inr": 15000},
            "competitors": copy.deepcopy(COMPETITOR_SEED[:1]),
            "customer_research": {"survey_responses": 20, "interviews": 2,
                                  "pain_points": ["Sizes/fit confusion"],
                                  "buying_factors": ["Price", "Quality"],
                                  "discovery_channels": ["Instagram", "WhatsApp"]},
            "personas": [{"name": "Priya, Working Professional",
                          "age_range": "25-34", "occupation": "IT employee",
                          "city": "Coimbatore",
                          "goals": ["Comfortable office ethnic wear"],
                          "pains": ["Sizes/fit confusion", "Slow response on WhatsApp"],
                          "budget_inr": 3000,
                          "channels": ["Instagram", "WhatsApp"]}],
            "objectives": [{"goal": "Grow monthly orders", "kpi": "Monthly orders",
                            "target": 300, "unit": "orders", "timeframe_days": 90}]}


def reference_workspace():
    ws = starter_workspace()
    ws["mode"] = "independent"
    ws["business"]["gst_registered"] = True
    ws["competitors"] = copy.deepcopy(COMPETITOR_SEED)
    ws["customer_research"] = {
        "survey_responses": 120, "interviews": 8,
        "pain_points": ["Sizes/fit confusion", "Slow response on WhatsApp",
                        "No home delivery"],
        "buying_factors": ["Price", "Quality", "Reviews & ratings"],
        "discovery_channels": ["Instagram", "WhatsApp", "Google Search"]}
    ws["personas"].append(
        {"name": "Meena, Homemaker", "age_range": "35-44",
         "occupation": "Homemaker", "city": "Coimbatore",
         "goals": ["Festival sarees for family at honest price"],
         "pains": ["Price too high", "No offers/discounts"],
         "budget_inr": 5000, "channels": ["WhatsApp", "Walk-in / Offline"]})
    ws["objectives"] = [
        {"goal": "Grow monthly orders", "kpi": "Monthly orders",
         "target": 300, "unit": "orders", "timeframe_days": 90},
        {"goal": "Build Instagram audience", "kpi": "Instagram followers",
         "target": 10000, "unit": "followers", "timeframe_days": 180},
        {"goal": "Increase WhatsApp enquiries", "kpi": "WhatsApp enquiries",
         "target": 500, "unit": "enquiries/month", "timeframe_days": 90}]
    return ws


SCENARIO = {"label": LABEL, "tool": TOOL_NAME, "brand": BRAND,
            "module": "Module 1: Brand Setup & Market Research",
            "categories": CATEGORIES, "cities": CITIES, "channels": CHANNELS,
            "pain_points": PAIN_POINTS, "buying_factors": BUYING_FACTORS,
            "kpi_options": KPI_OPTIONS, "competitor_seed": COMPETITOR_SEED,
            "starter_workspace": starter_workspace(),
            "guidance": ["Register the business before any marketing",
                         "Competitor weakness = your ad angle",
                         "50+ survey responses before trusting insights",
                         "Every ad targets one persona",
                         "KPI = number + timeframe, not a wish"]}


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
