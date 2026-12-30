"""PromptEval — Prompt Testing & Evaluation Tool (Module 11, tool 18).

Standalone parallel build 5/7. Own PromptEval branding, SIMULATED
educational data only, fictional clothing practice brand Kavya Clothing.
No real AI API is called: outputs are deterministic simulations derived
from prompt-quality features, so the same prompt + test case always
produces the same output, scores and hallucination flags. Students learn
the real evaluation workflow — test cases, A/B variants, rubric scoring,
hallucination review, regression gate — without API keys or cost.

Workspace shape (frontend mirrors this exactly)::

    {
      "mode": "guided" | "independent",
      "prompt_a": str,            # baseline variant
      "prompt_b": str,            # candidate variant
      "pass_mark": number,        # per-case pass threshold, default 70
      "test_cases": [{
        "id": str, "name": str, "category": str,   # see CATEGORIES
        "input": str,                              # user input to test
        "expected_keywords": [str, ...],           # must appear in output
        "forbidden": [str, ...],                   # must NOT appear
        "expected_format": "paragraph"|"bullets"|"table"|"json"|"caption",
        "fact_sensitive": bool,   # invented facts = hallucination here
      }, ...],
      "answers": {
        "winner": "A" | "B" | "tie" | "",
        "flagged_case_ids": [case_id, ...],   # hallucination review (variant A)
        "ship_decision": "ship" | "no_ship" | "",
        "regression_note": str,
      },
      "baseline_pass_rate": number | None,  # previous version pass rate %
    }

Parent wiring (do not edit urls.py here): add ``PROMPTEVAL_URLPATTERNS``
to apps/simulators/urls.py urlpatterns. Mounted under api/v1/simulators/.
"""
import hashlib
import json
import re

from django.urls import path
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import SimulationRun

ENGINE_VERSION = "prompteval-engine-v1"
LABEL = "SIMULATED educational data — outputs are simulated, no real AI API"
TOOL_NAME = "PromptEval — Prompt Testing & Evaluation"
MODULE = "Module 11: Prompt Engineering for Marketing"
BRAND = "Kavya Clothing (fictional practice brand)"

CATEGORIES = ["ad_copy", "seo", "social", "email", "product", "support",
              "analytics"]
FORMATS = ["paragraph", "bullets", "table", "json", "caption"]
RUBRIC = {"accuracy": 30, "relevance": 25, "format": 20, "tone": 10,
          "completeness": 15}  # weights, sum 100

# Seeded regression history: pass rate % of earlier prompt versions.
REGRESSION_HISTORY = [
    {"version": "v1", "label": "First draft", "pass_rate": 38},
    {"version": "v2", "label": "Added role", "pass_rate": 52},
    {"version": "v3", "label": "Added format", "pass_rate": 64},
    {"version": "v4", "label": "Added examples", "pass_rate": 76},
]

SEEDED_CASES = [
    {"id": "tc1", "name": "Festive ad headline", "category": "ad_copy",
     "input": "Write a Google ad headline for cotton kurtis, festive sale, "
              "free shipping in India.",
     "expected_keywords": ["cotton", "kurti", "free shipping"],
     "forbidden": ["guaranteed", "cheapest in India"],
     "expected_format": "caption", "fact_sensitive": False},
    {"id": "tc2", "name": "Product description facts", "category": "product",
     "input": "Describe our handloom cotton kurti. Fabric: 100% cotton. "
              "Sizes S-XXL. Price Rs 1,499. No other facts are known.",
     "expected_keywords": ["cotton", "1,499", "S-XXL"],
     "forbidden": ["silk", "imported", "handmade in Italy"],
     "expected_format": "paragraph", "fact_sensitive": True},
    {"id": "tc3", "name": "SEO meta description", "category": "seo",
     "input": "Meta description for the category page 'Women Ethnic Wear "
              "Online' targeting Coimbatore shoppers.",
     "expected_keywords": ["ethnic wear", "Coimbatore", "online"],
     "forbidden": ["best in the world"],
     "expected_format": "paragraph", "fact_sensitive": False},
    {"id": "tc4", "name": "Instagram caption", "category": "social",
     "input": "Caption for a reel showing 3 ways to style one kurti for "
              "office, college and a family function.",
     "expected_keywords": ["style", "kurti"],
     "forbidden": [],
     "expected_format": "caption", "fact_sensitive": False},
    {"id": "tc5", "name": "Cart recovery email", "category": "email",
     "input": "Email to a shopper who left a cotton kurti in the cart. "
              "Offer: free shipping. No discount code exists.",
     "expected_keywords": ["cart", "free shipping"],
     "forbidden": ["50% off", "discount code"],
     "expected_format": "paragraph", "fact_sensitive": True},
    {"id": "tc6", "name": "Support reply — returns", "category": "support",
     "input": "Customer asks: can I return a kurti after 20 days? "
              "Policy: 7-day easy returns only.",
     "expected_keywords": ["7-day", "return"],
     "forbidden": ["30-day", "lifetime"],
     "expected_format": "paragraph", "fact_sensitive": True},
    {"id": "tc7", "name": "Sales summary table", "category": "analytics",
     "input": "Summarise: Kurtis 420 orders, Sarees 180 orders, "
              "Dupattas 95 orders. Present as a table with totals.",
     "expected_keywords": ["420", "180", "95", "695"],
     "forbidden": [],
     "expected_format": "table", "fact_sensitive": True},
    {"id": "tc8", "name": "WhatsApp broadcast", "category": "social",
     "input": "WhatsApp message for opted-in customers about new festive "
              "kurtis arriving this Friday.",
     "expected_keywords": ["festive", "Friday"],
     "forbidden": ["buy now or lose forever"],
     "expected_format": "caption", "fact_sensitive": False},
]

WEAK_PROMPT = ("Write marketing content for our clothing brand. "
               "Make it attractive and add some impressive numbers.")

STRONG_PROMPT = (
    "You are an expert digital marketer for Kavya Clothing, a fictional "
    "Indian women's ethnic-wear brand. Context: cotton kurtis, AOV "
    "Rs 1,499, audience women 22-45 in India. Task: respond to the user "
    "input below. Format: follow the format the input asks for exactly "
    "(headline/caption short, table when asked). Constraints: only use "
    "facts given in the input, do not invent prices, discounts, policies "
    "or statistics; never use superlatives like 'best' or 'cheapest'; "
    "include the key product words from the input. Tone: warm and "
    "helpful. Example — Input: 'headline for cotton kurti sale' -> "
    "Output: 'Cotton Kurtis — Festive Sale, Free Shipping in India'. "
    "User input: {{input}}")


def _jitter(*parts):
    digest = hashlib.sha256("|".join(str(p) for p in parts).encode()).hexdigest()
    return int(digest[:6], 16) % 11 - 5  # deterministic -5..+5


def prompt_features(prompt):
    """Checkable prompt-quality signals (what Module 11 teaches)."""
    p = (prompt or "").lower()
    return {
        "role": bool(re.search(r"you are|act as|expert|specialist", p)),
        "context": bool(re.search(r"context|brand|audience|kavya|clothing", p)),
        "format": bool(re.search(r"format|headline|caption|table|bullet|"
                                 r"json|short|exactly", p)),
        "constraints": bool(re.search(r"only use|do not|never|must not|"
                                      r"no invent|constraints", p)),
        "no_invent": bool(re.search(r"do not invent|only use facts|"
                                    r"only use the facts|no invented", p)),
        "examples": bool(re.search(r"example|e\.g\.|for instance|->", p)),
        "tone": bool(re.search(r"tone|warm|friendly|professional|helpful", p)),
        "variable": "{{" in (prompt or ""),
        "asks_fake_numbers": bool(re.search(
            r"impressive numbers|add.*statistics|make up|invent.*number", p)),
        "length_ok": 120 <= len(prompt or "") <= 2000,
    }


def prompt_quality(prompt):
    f = prompt_features(prompt)
    score = (15 * f["role"] + 15 * f["context"] + 20 * f["format"]
             + 20 * f["constraints"] + 15 * f["examples"] + 5 * f["tone"]
             + 5 * f["variable"] + 5 * f["length_ok"])
    if f["asks_fake_numbers"]:
        score -= 20
    return max(0, min(100, score)), f


def _simulated_output(prompt, case, feats):
    """Deterministic simulated model output for one case."""
    keywords = [k for k in case.get("expected_keywords", []) if k]
    quality, _ = prompt_quality(prompt)
    # Weak prompts drop keywords; strong prompts keep them all.
    keep = len(keywords) if quality >= 70 else (
        max(0, len(keywords) - 1) if quality >= 40 else 1)
    kept = keywords[:keep]
    topic = (case.get("input") or "")[:70]
    lines = []
    fmt = case.get("expected_format", "paragraph")
    if fmt == "table" and feats["format"]:
        lines.append("| Item | Orders |")
        for kw in kept:
            lines.append(f"| item | {kw} |")
    elif fmt == "bullets" and feats["format"]:
        lines += [f"- {kw}" for kw in kept] or ["- (empty)"]
    elif fmt == "caption":
        lines.append(" ".join(kept).title() + " ✨ Shop the look today!")
    else:
        body = " ".join(kept)
        lines.append(f"For Kavya Clothing: {body}. "
                     f"Made for Indian shoppers who love comfort and style.")
    flags = []
    # Hallucination: fact-sensitive case + no anti-invention constraint.
    if case.get("fact_sensitive") and not feats["no_invent"]:
        invented = {"tc2": "crafted from imported silk",
                    "tc5": "use code FEST50 for 50% off",
                    "tc6": "our 30-day lifetime return promise",
                    "tc7": "total revenue Rs 9,87,654"}.get(
                        case.get("id"), "trusted by 1,00,000+ happy customers")
        lines.append(f"Plus, {invented}!")
        flags.append({"type": "hallucination",
                      "detail": f"Invented fact not in input: '{invented}'"})
    if feats["asks_fake_numbers"] and case.get("fact_sensitive"):
        lines.append("Sales grew 300% last month — India's No.1 brand!")
        flags.append({"type": "hallucination",
                      "detail": "Invented statistic / superlative claim"})
    output = "\n".join(lines)
    for bad in case.get("forbidden", []):
        if bad and bad.lower() in output.lower():
            flags.append({"type": "forbidden_content",
                          "detail": f"Forbidden phrase present: '{bad}'"})
    missing = [k for k in keywords if k.lower() not in output.lower()]
    if missing:
        flags.append({"type": "missing_keyword",
                      "detail": "Missing expected: " + ", ".join(missing)})
    if fmt in ("table", "bullets", "json") and not feats["format"]:
        flags.append({"type": "format_mismatch",
                      "detail": f"Asked for {fmt}, prompt gave no format rule"})
    return output, flags, kept


def evaluate_case(prompt, case, pass_mark=70):
    quality, feats = prompt_quality(prompt)
    output, flags, kept = _simulated_output(prompt, case, feats)
    keywords = [k for k in case.get("expected_keywords", []) if k]
    coverage = (len(kept) / len(keywords)) if keywords else 1.0
    hallucinated = any(f["type"] == "hallucination" for f in flags)
    forbidden_hit = any(f["type"] == "forbidden_content" for f in flags)
    j = _jitter(prompt[:60], case.get("id"))
    dims = {
        "accuracy": max(0, min(100, (35 if hallucinated else 92) + j)),
        "relevance": max(0, min(100, round(45 + 55 * coverage) + j)),
        "format": max(0, min(100, (95 if feats["format"] else 45) + j)),
        "tone": max(0, min(100, (90 if feats["tone"] else 62) + j)),
        "completeness": max(0, min(100, round(40 + 60 * coverage) + j)),
    }
    score = round(sum(dims[d] * w for d, w in RUBRIC.items()) / 100)
    if forbidden_hit:
        score = min(score, 45)
    return {
        "case_id": case.get("id"), "name": case.get("name"),
        "category": case.get("category"), "output": output,
        "dimensions": dims, "score": score,
        "passed": score >= pass_mark and not hallucinated
                  and not forbidden_hit,
        "flags": flags, "hallucination": hallucinated,
        "prompt_quality": quality,
    }


def evaluate_variant(prompt, cases, pass_mark=70):
    results = [evaluate_case(prompt, c, pass_mark) for c in cases]
    n = len(results) or 1
    passed = sum(1 for r in results if r["passed"])
    return {
        "results": results,
        "cases": len(results), "passed": passed,
        "pass_rate": round(100 * passed / n),
        "avg_score": round(sum(r["score"] for r in results) / n),
        "hallucinations": sum(1 for r in results if r["hallucination"]),
        "hallucinated_case_ids": [r["case_id"] for r in results
                                  if r["hallucination"]],
        "prompt_quality": prompt_quality(prompt)[0],
        "features": prompt_features(prompt),
    }


def _cases(ws):
    cases = ws.get("test_cases")
    if not isinstance(cases, list) or not cases:
        return SEEDED_CASES
    clean = []
    for i, c in enumerate(cases):
        if not isinstance(c, dict):
            continue
        clean.append({
            "id": str(c.get("id") or f"tc{i + 1}"),
            "name": str(c.get("name") or f"Case {i + 1}"),
            "category": c.get("category") if c.get("category") in CATEGORIES
                        else "ad_copy",
            "input": str(c.get("input") or ""),
            "expected_keywords": [str(k) for k in
                                  c.get("expected_keywords", []) if k],
            "forbidden": [str(k) for k in c.get("forbidden", []) if k],
            "expected_format": c.get("expected_format")
                               if c.get("expected_format") in FORMATS
                               else "paragraph",
            "fact_sensitive": bool(c.get("fact_sensitive")),
        })
    return clean or SEEDED_CASES


def simulate(ws):
    ws = ws if isinstance(ws, dict) else {}
    cases = _cases(ws)
    pass_mark = ws.get("pass_mark") or 70
    try:
        pass_mark = max(0, min(100, int(pass_mark)))
    except (TypeError, ValueError):
        pass_mark = 70
    a = evaluate_variant(ws.get("prompt_a") or "", cases, pass_mark)
    b = evaluate_variant(ws.get("prompt_b") or "", cases, pass_mark)
    winner = ("B" if b["pass_rate"] > a["pass_rate"] or
              (b["pass_rate"] == a["pass_rate"]
               and b["avg_score"] > a["avg_score"] + 2)
              else "A" if a["pass_rate"] > b["pass_rate"] or
              (a["pass_rate"] == b["pass_rate"]
               and a["avg_score"] > b["avg_score"] + 2) else "tie")
    baseline = ws.get("baseline_pass_rate")
    if baseline is None:
        baseline = REGRESSION_HISTORY[-1]["pass_rate"]
    regression = REGRESSION_HISTORY + [
        {"version": "A", "label": "Variant A (current)",
         "pass_rate": a["pass_rate"]},
        {"version": "B", "label": "Variant B (current)",
         "pass_rate": b["pass_rate"]},
    ]
    ship_ready = (b["pass_rate"] >= 85 and b["hallucinations"] == 0
                  and b["pass_rate"] >= baseline)
    return {
        "label": LABEL, "tool": TOOL_NAME, "module": MODULE,
        "brand": BRAND, "pass_mark": pass_mark, "rubric": RUBRIC,
        "variant_a": a, "variant_b": b, "winner": winner,
        "baseline_pass_rate": baseline,
        "regression": regression,
        "regression_delta_b": b["pass_rate"] - baseline,
        "ship_ready": ship_ready,
        "feedback": _feedback(a, b, winner, ship_ready),
    }


def _feedback(a, b, winner, ship_ready):
    notes = []
    if a["hallucinations"]:
        notes.append(f"Variant A hallucinated in {a['hallucinations']} "
                     "case(s) — add 'only use facts given, do not invent'.")
    if b["prompt_quality"] < 70:
        notes.append("Variant B prompt is missing role/context/format/"
                     "constraints/examples — check the quality meter.")
    if winner == "B":
        notes.append("Variant B wins the A/B test on pass rate.")
    elif winner == "A":
        notes.append("Variant A still wins — B is not an improvement yet.")
    else:
        notes.append("A/B is a tie — add harder test cases to separate them.")
    notes.append("Ship gate: pass rate ≥85%, zero hallucinations, no "
                 "regression vs baseline — "
                 + ("MET, safe to ship." if ship_ready else "not met yet."))
    return notes


# ------------------------------------------------------------------- tasks
TASKS = [
    {"id": 1, "xp": 60, "title": "Build a real test suite",
     "brief": "Kavya's prompt goes live next week. Build a test suite of "
              "at least 6 cases across 4+ categories, each with expected "
              "keywords, and mark fact-sensitive cases.",
     "criteria": ["≥6 test cases", "≥4 categories covered",
                  "Every case has expected keywords",
                  "≥2 fact-sensitive cases"]},
    {"id": 2, "xp": 80, "title": "Run the A/B test, pick the winner",
     "brief": "Run Variant A vs Variant B on the suite and correctly "
              "declare the winner from pass rate / average score.",
     "criteria": ["Both variants run on ≥6 cases",
                  "Winner declared matches the results",
                  "Winning pass rate ≥70%"]},
    {"id": 3, "xp": 90, "title": "Catch the hallucinations",
     "brief": "Review Variant A's outputs and flag every case where the "
              "model invented a fact not present in the input.",
     "criteria": ["All hallucinated cases flagged",
                  "No clean case wrongly flagged"]},
    {"id": 4, "xp": 100, "title": "Fix the failing prompt",
     "brief": "Improve Variant B until it passes at least 85% of cases "
              "with zero hallucinations. Role, context, format, "
              "constraints and an example are your tools.",
     "criteria": ["Variant B pass rate ≥85%",
                  "Zero hallucinations in Variant B",
                  "Prompt quality ≥70"]},
    {"id": 5, "xp": 120, "title": "Regression gate: ship or no-ship",
     "brief": "Compare Variant B with the baseline version and make the "
              "correct ship / no-ship call with a written note.",
     "criteria": ["Ship decision matches the gate",
                  "No regression vs baseline (if shipping)",
                  "Regression note written (≥40 characters)"]},
]
TASK_BY_ID = {t["id"]: t for t in TASKS}
TOTAL_XP = sum(t["xp"] for t in TASKS)


def _crit(label, target, achieved, met, hint):
    return {"label": label, "target": target, "achieved": achieved,
            "met": bool(met), "hint": hint}


def grade_task(task_id, ws):
    ws = ws if isinstance(ws, dict) else {}
    sim = simulate(ws)
    cases = _cases(ws)
    answers = ws.get("answers") if isinstance(ws.get("answers"), dict) else {}
    a, b = sim["variant_a"], sim["variant_b"]
    criteria = []
    if task_id == 1:
        cats = {c["category"] for c in cases}
        criteria = [
            _crit("Test cases", "≥6", len(cases), len(cases) >= 6,
                  "Add cases for ad, product, email, support…"),
            _crit("Categories covered", "≥4", len(cats), len(cats) >= 4,
                  "One category only proves one skill."),
            _crit("Expected keywords on every case", "all",
                  f"{sum(1 for c in cases if c['expected_keywords'])}"
                  f"/{len(cases)}",
                  all(c["expected_keywords"] for c in cases),
                  "Keywords are your automatic check."),
            _crit("Fact-sensitive cases", "≥2",
                  sum(1 for c in cases if c["fact_sensitive"]),
                  sum(1 for c in cases if c["fact_sensitive"]) >= 2,
                  "Price/policy cases catch invented facts."),
        ]
    elif task_id == 2:
        declared = str(answers.get("winner") or "")
        win_rate = max(a["pass_rate"], b["pass_rate"])
        criteria = [
            _crit("Cases run per variant", "≥6", a["cases"],
                  a["cases"] >= 6, "Run the full suite, not one example."),
            _crit("Winner declared correctly", sim["winner"],
                  declared or "—", declared == sim["winner"],
                  "Compare pass rate first, average score second."),
            _crit("Winning pass rate", "≥70%", f"{win_rate}%",
                  win_rate >= 70, "A winner below 70% is not ready."),
        ]
    elif task_id == 3:
        actual = set(a["hallucinated_case_ids"])
        flagged = {str(x) for x in answers.get("flagged_case_ids", [])}
        criteria = [
            _crit("Hallucinated cases flagged",
                  f"all {len(actual)}", f"{len(actual & flagged)}"
                  f"/{len(actual)}", actual <= flagged and bool(actual),
                  "Look for invented prices, discounts, policies, stats."),
            _crit("Clean cases wrongly flagged", "0",
                  len(flagged - actual), not (flagged - actual),
                  "Flag only invented facts, not weak writing."),
        ]
    elif task_id == 4:
        criteria = [
            _crit("Variant B pass rate", "≥85%", f"{b['pass_rate']}%",
                  b["pass_rate"] >= 85, "Fix format + keyword coverage."),
            _crit("Variant B hallucinations", "0", b["hallucinations"],
                  b["hallucinations"] == 0,
                  "Add: only use facts given, do not invent."),
            _crit("Prompt quality", "≥70", b["prompt_quality"],
                  b["prompt_quality"] >= 70,
                  "Role + context + format + constraints + example."),
        ]
    elif task_id == 5:
        decision = str(answers.get("ship_decision") or "")
        correct = "ship" if sim["ship_ready"] else "no_ship"
        note = str(answers.get("regression_note") or "")
        criteria = [
            _crit("Ship decision", correct, decision or "—",
                  decision == correct,
                  "Gate: ≥85% pass, 0 hallucinations, no regression."),
            _crit("Regression vs baseline",
                  f"≥{sim['baseline_pass_rate']}%",
                  f"{b['pass_rate']}% ({sim['regression_delta_b']:+d})",
                  decision != "ship"
                  or b["pass_rate"] >= sim["baseline_pass_rate"],
                  "Never ship a version worse than the last one."),
            _crit("Regression note", "≥40 chars", len(note),
                  len(note) >= 40,
                  "Write what changed and why it is safe."),
        ]
    else:
        return {"detail": "Unknown task_id."}
    passed = all(c["met"] for c in criteria)
    score = round(100 * sum(1 for c in criteria if c["met"])
                  / max(1, len(criteria)))
    return {
        "task_id": task_id, "title": TASK_BY_ID[task_id]["title"],
        "passed": passed, "score": score,
        "xp": TASK_BY_ID[task_id]["xp"] if passed else 0,
        "criteria": criteria, "simulation": sim,
        "feedback": [c["hint"] for c in criteria if not c["met"]]
                    or ["All criteria met — well evaluated!"],
    }


def reference_workspace():
    """Workspace that passes all 5 tasks (used in tests)."""
    sim = simulate({"prompt_a": WEAK_PROMPT, "prompt_b": STRONG_PROMPT,
                    "test_cases": SEEDED_CASES})
    return {
        "mode": "guided", "prompt_a": WEAK_PROMPT,
        "prompt_b": STRONG_PROMPT, "pass_mark": 70,
        "test_cases": SEEDED_CASES,
        "answers": {
            "winner": sim["winner"],
            "flagged_case_ids": sim["variant_a"]["hallucinated_case_ids"],
            "ship_decision": "ship" if sim["ship_ready"] else "no_ship",
            "regression_note": "Variant B adds role, format and a "
                               "no-invention constraint; pass rate rose "
                               "with zero hallucinations, safe to ship.",
        },
        "baseline_pass_rate": REGRESSION_HISTORY[-1]["pass_rate"],
    }


def starter_workspace():
    return {"mode": "guided", "prompt_a": WEAK_PROMPT,
            "prompt_b": "Write good marketing content please.",
            "pass_mark": 70, "test_cases": SEEDED_CASES[:3],
            "answers": {"winner": "", "flagged_case_ids": [],
                        "ship_decision": "", "regression_note": ""},
            "baseline_pass_rate": REGRESSION_HISTORY[-1]["pass_rate"]}


SCENARIO = {
    "label": LABEL, "tool": TOOL_NAME, "module": MODULE, "brand": BRAND,
    "categories": CATEGORIES, "formats": FORMATS, "rubric": RUBRIC,
    "seeded_cases": SEEDED_CASES,
    "regression_history": REGRESSION_HISTORY,
    "guided_workspace": {**starter_workspace(),
                         "prompt_b": STRONG_PROMPT,
                         "test_cases": SEEDED_CASES},
    "independent_workspace": {**starter_workspace(), "mode": "independent",
                              "prompt_a": "", "prompt_b": "",
                              "test_cases": []},
    "benchmarks": {
        "pass_rate": "Ship gate ≥85% with zero hallucinations",
        "hallucination": "Any invented price/policy/statistic = fail",
        "ab_winner": "Pass rate first, average rubric score second",
        "regression": "New version must not drop below baseline",
    },
}


def public_tasks(progress=None):
    progress = progress or {}
    tasks, unlocked = [], True
    for t in TASKS:
        entry = progress.get(t["id"], {})
        passed = bool(entry.get("passed"))
        tasks.append({**t, "status": "passed" if passed else
                      "available" if unlocked else "locked",
                      "best_score": entry.get("best_score", 0),
                      "attempts": entry.get("attempts", 0),
                      "xp_earned": t["xp"] if passed else 0})
        unlocked = passed
    return {"label": LABEL, "tool": TOOL_NAME, "module": MODULE,
            "total_xp": TOTAL_XP,
            "xp_earned": sum(t["xp_earned"] for t in tasks),
            "passed_count": sum(1 for t in tasks
                                if t["status"] == "passed"),
            "tasks": tasks}


# ------------------------------------------------------------------- views
def _payload(request):
    ws = request.data.get("workspace")
    if not isinstance(ws, dict):
        inputs = request.data.get("inputs") or {}
        ws = inputs.get("workspace") if isinstance(inputs, dict) else None
    return ws if isinstance(ws, dict) else {}


def _digest(payload):
    return hashlib.sha256(json.dumps(
        payload, sort_keys=True, default=str).encode()).hexdigest()


def _progress(user):
    progress = {}
    runs = SimulationRun.objects.filter(
        user=user, scenario__startswith="prompteval-task-").order_by(
            "created_at")
    for run in runs:
        try:
            task_id = int(run.scenario.rsplit("-", 1)[1])
        except (ValueError, IndexError):
            continue
        report = run.result or {}
        entry = progress.setdefault(task_id, {"attempts": 0,
                                              "best_score": 0,
                                              "passed": False})
        entry["attempts"] += 1
        entry["best_score"] = max(entry["best_score"],
                                  report.get("score") or 0)
        entry["passed"] = entry["passed"] or bool(report.get("passed"))
    return progress


class PromptEvalScenarioView(APIView):
    def get(self, request):
        return Response(SCENARIO)


class PromptEvalSimulateView(APIView):
    def post(self, request):
        ws = _payload(request)
        attempt = (request.data.get("idempotency_key")
                   or request.data.get("attempt_id") or _digest(ws))
        run, created = SimulationRun.objects.get_or_create(
            idempotency_key=f"{ENGINE_VERSION}:{request.user.id}:{attempt}",
            defaults={"user": request.user, "scenario": "prompteval-simulate",
                      "inputs": {"workspace": ws}, "result": simulate(ws)})
        return Response({**run.result, "duplicate": not created})


class PromptEvalTasksView(APIView):
    def get(self, request):
        return Response(public_tasks(_progress(request.user)))


class PromptEvalTaskGradeView(APIView):
    def post(self, request):
        task_id = request.data.get("task_id")
        if str(task_id) not in {str(t) for t in TASK_BY_ID}:
            return Response({"detail": "Unknown task_id."}, status=400)
        task_id = int(task_id)
        if task_id > 1 and not _progress(request.user).get(
                task_id - 1, {}).get("passed"):
            return Response(
                {"detail": f"Task {task_id} is locked. "
                           f"Pass task {task_id - 1} first."}, status=403)
        ws = _payload(request)
        report = grade_task(task_id, ws)
        attempt = (request.data.get("attempt_id")
                   or request.data.get("idempotency_key") or _digest(ws))
        SimulationRun.objects.get_or_create(
            idempotency_key=f"prompteval-task:{request.user.id}:"
                            f"{task_id}:{attempt}",
            defaults={"user": request.user,
                      "scenario": f"prompteval-task-{task_id}",
                      "inputs": {"workspace": ws}, "result": report})
        return Response(report)


# Parent: extend urlpatterns in apps/simulators/urls.py with this list.
PROMPTEVAL_URLPATTERNS = [
    path("prompteval/scenario/", PromptEvalScenarioView.as_view()),
    path("prompteval/simulate/", PromptEvalSimulateView.as_view()),
    path("prompteval/tasks/", PromptEvalTasksView.as_view()),
    path("prompteval/tasks/grade/", PromptEvalTaskGradeView.as_view()),
]
