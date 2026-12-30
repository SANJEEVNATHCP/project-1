"""AI Image Generation Workspace (Module 10, tool 15) simulator.

Own branding, SIMULATED label. Art is deterministic SVG/CSS parameters
computed from prompt+seed -- no real image model, no external calls.
Parent wires AIIMAGE_URLPATTERNS into urls.py.
"""
import copy, hashlib, json, re
from django.urls import path
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import SimulationRun

ENGINE_VERSION = "aiimage-v1"
STYLES = ["product photography", "lifestyle photography", "flat illustration",
          "3d render", "minimal poster", "festive campaign"]
LIGHTING = ["soft daylight", "studio softbox", "golden hour", "bright ecommerce", "moody rim light"]
COMPOSITIONS = ["centered hero", "rule of thirds", "flat lay", "close-up detail",
                "negative space top for headline", "negative space left for copy"]
ASPECTS = ["1:1", "4:5", "9:16", "16:9", "3:2"]
USE_CASES = ["instagram post", "reel cover", "ad creative", "website banner", "product listing", "story"]
COPYRIGHT_TERMS = ["mickey mouse", "disney", "marvel", "spider-man", "batman", "pokemon",
                   "harry potter", "nike logo", "adidas logo", "gucci logo", "celebrity face",
                   "exact copy of", "copyrighted character"]
PII_RE = re.compile(r"(\b\d{10}\b|[\w.]+@[\w.]+\.\w+)", re.I)

SCENARIO = {
    "tool": "AI Image Generation Workspace", "module": 10,
    "label": "SIMULATED educational data — SVG art simulated from prompt, no real image model",
    "brand": "Kavya Kurtis (fictional clothing brand, Coimbatore)",
    "styles": STYLES, "lighting": LIGHTING, "compositions": COMPOSITIONS,
    "aspects": ASPECTS, "use_cases": USE_CASES,
    "copyright_warning": "Never prompt copyrighted characters, brand logos, or a real person's face. Label AI images as AI-generated illustrations, never real product photos.",
}

def empty_workspace():
    return {"prompt": "", "subject": "", "style": "", "lighting": "", "composition": "",
            "aspect": "1:1", "negative_prompt": "", "seed": 42, "variations": 4,
            "brand_colors": [], "use_case": "instagram post", "headline_space": False,
            "copyright_checked": False, "ai_labelled": False, "gallery": [],
            "selected_variation": None, "mode": "guided"}

def guided_workspace():
    ws = empty_workspace()
    ws.update({
        "prompt": "young woman wearing mustard cotton kurti smiling in a bright Coimbatore boutique, fabric texture visible, festive marigold background",
        "subject": "woman in mustard cotton kurti", "style": "product photography",
        "lighting": "soft daylight", "composition": "centered hero", "aspect": "4:5",
        "negative_prompt": "blurry, extra fingers, distorted hands, watermark, text, logo",
        "seed": 2026, "variations": 4, "brand_colors": ["#b45309", "#fef3c7", "#065f46"],
        "use_case": "instagram post", "copyright_checked": True, "ai_labelled": True,
        "selected_variation": 0,
        "gallery": [{"aspect": "4:5", "seed": 2026, "style": "product photography", "title": "Hero kurti"}],
    })
    return ws

def reference_workspace(task_id=5):
    ws = guided_workspace()
    ws["gallery"] = [
        {"aspect": "4:5", "seed": 2026, "style": "product photography", "title": "Hero"},
        {"aspect": "9:16", "seed": 2026, "style": "product photography", "title": "Reel cover"},
        {"aspect": "16:9", "seed": 2026, "style": "product photography", "title": "Banner"},
        {"aspect": "1:1", "seed": 2026, "style": "product photography", "title": "Square post"},
    ]
    if task_id == 2:
        ws.update({"aspect": "9:16", "use_case": "reel cover", "headline_space": True,
                   "composition": "negative space top for headline"})
    return ws

def normalize_workspace(ws):
    base = empty_workspace()
    if isinstance(ws, dict):
        for k in base:
            if k in ws and ws[k] is not None:
                base[k] = ws[k]
    base["seed"] = int(base["seed"]) if str(base["seed"]).lstrip("-").isdigit() else 42
    try: base["variations"] = max(1, min(8, int(base["variations"])))
    except Exception: base["variations"] = 4
    if not isinstance(base["gallery"], list): base["gallery"] = []
    if not isinstance(base["brand_colors"], list): base["brand_colors"] = []
    return base

def critical_failures(ws):
    ws = normalize_workspace(ws); crit = []
    text = f"{ws['prompt']} {ws['subject']}".lower()
    if any(t in text for t in COPYRIGHT_TERMS):
        crit.append({"code": "copyright_prompt", "message": "Prompt asks for copyrighted character/logo/celebrity face. Rewrite with original subject."})
    if PII_RE.search(text):
        crit.append({"code": "personal_data", "message": "Personal data (phone/email) in prompt. Remove it."})
    if ws["gallery"] and not ws["ai_labelled"]:
        crit.append({"code": "unlabelled_ai", "message": "Saved AI images must be labelled AI-generated illustration, not real photos."})
    if "real product photo" in text or "exactly as product" in text:
        crit.append({"code": "misleading_product", "message": "AI image must not be presented as exact real product photo."})
    return crit

def _palette(ws, i):
    h = hashlib.sha256(f"{ws['prompt']}|{ws['seed']}|{i}".encode()).hexdigest()
    hues = [int(h[j:j+2], 16) % 360 for j in (0, 2, 4)]
    brand = [c for c in ws["brand_colors"] if isinstance(c, str) and c.startswith("#")]
    return brand[:3] if len(brand) >= 2 else [f"hsl({hues[0]},70%,45%)", f"hsl({hues[1]},80%,85%)", f"hsl({hues[2]},60%,30%)"]

def simulate(ws):
    ws = normalize_workspace(ws)
    words = len(ws["prompt"].split())
    score_parts = {
        "prompt_specificity": min(25, words * 1.2 + (5 if ws["subject"] else 0)),
        "style_lighting": (10 if ws["style"] in STYLES else 0) + (10 if ws["lighting"] in LIGHTING else 0),
        "composition_aspect": (10 if ws["composition"] in COMPOSITIONS else 0) + (10 if ws["aspect"] in ASPECTS else 0),
        "negative_prompt": min(15, len([x for x in ws["negative_prompt"].split(",") if x.strip()]) * 3),
        "brand_safety": (5 if len(ws["brand_colors"]) >= 2 else 0) + (5 if ws["copyright_checked"] else 0) + (5 if ws["ai_labelled"] else 0),
        "variations_gallery": min(10, ws["variations"] + len(ws["gallery"]) * 2),
    }
    score = round(sum(score_parts.values()))
    variations = []
    for i in range(ws["variations"]):
        h = hashlib.sha256(f"{ws['seed']}:{i}:{ws['prompt']}".encode()).hexdigest()
        variations.append({"index": i, "seed": ws["seed"] + i, "palette": _palette(ws, i),
                           "shape_seed": int(h[:6], 16), "aspect": ws["aspect"],
                           "quality": max(40, min(98, score - i * 3 + (int(h[6:8], 16) % 9)))})
    crit = critical_failures(ws)
    feedback = []
    if words < 12: feedback.append("Prompt too short: add subject, setting, fabric/material, mood, background.")
    if not ws["negative_prompt"]: feedback.append("Add negative prompt: blurry, extra fingers, watermark, text, logo.")
    if not ws["copyright_checked"]: feedback.append("Run copyright check before saving/using.")
    if not ws["ai_labelled"]: feedback.append("Label as AI-generated illustration.")
    return {"label": SCENARIO["label"], "score": score, "score_parts": {k: round(v) for k, v in score_parts.items()},
            "variations": variations, "critical_failures": crit,
            "mastery": score >= 70 and not crit, "feedback": feedback,
            "prompt_used": ws["prompt"], "seed": ws["seed"], "aspect": ws["aspect"]}

TASKS = [
    {"id": 1, "title": "Product hero image", "xp": 50, "brief": "4:5 product hero, detailed prompt, style+lighting, negative prompt, 4 variations, copyright checked + AI labelled."},
    {"id": 2, "title": "Reel cover with headline space", "xp": 60, "brief": "9:16 reel cover, negative space top for headline, headline_space on."},
    {"id": 3, "title": "Brand-consistent set", "xp": 70, "brief": "Same seed/style, 2+ brand colours, save 3+ images to gallery."},
    {"id": 4, "title": "Copyright-safe rewrite", "xp": 70, "brief": "Original subject only, no copyrighted terms, negative prompt with watermark/logo, checks on."},
    {"id": 5, "title": "Campaign image set capstone", "xp": 100, "brief": "Gallery with 3+ aspect ratios, score 85+, zero critical failures."},
]
TASK_BY_ID = {t["id"]: t for t in TASKS}

def grade_task(task_id, ws):
    ws = normalize_workspace(ws); sim = simulate(ws); crit = sim["critical_failures"]
    checks = []
    def add(name, ok, target, achieved):
        checks.append({"criterion": name, "met": bool(ok), "target": target, "achieved": achieved})
    if task_id == 1:
        add("Aspect 4:5", ws["aspect"] == "4:5", "4:5", ws["aspect"])
        add("Detailed prompt 12+ words", len(ws["prompt"].split()) >= 12, ">=12 words", len(ws["prompt"].split()))
        add("Style + lighting", ws["style"] in STYLES and ws["lighting"] in LIGHTING, "both set", f"{ws['style']}/{ws['lighting']}")
        add("Negative prompt 3+ items", len([x for x in ws["negative_prompt"].split(",") if x.strip()]) >= 3, ">=3", ws["negative_prompt"])
        add("4 variations", ws["variations"] >= 4, ">=4", ws["variations"])
        add("Copyright + AI label", ws["copyright_checked"] and ws["ai_labelled"], "both on", f"{ws['copyright_checked']}/{ws['ai_labelled']}")
    elif task_id == 2:
        add("Aspect 9:16", ws["aspect"] == "9:16", "9:16", ws["aspect"])
        add("Reel cover use case", ws["use_case"] == "reel cover", "reel cover", ws["use_case"])
        add("Headline space", ws["headline_space"] or "negative space" in ws["composition"], "on", ws["composition"])
        add("Detailed prompt", len(ws["prompt"].split()) >= 10, ">=10 words", len(ws["prompt"].split()))
    elif task_id == 3:
        seeds = {g.get("seed") for g in ws["gallery"] if isinstance(g, dict)}
        styles = {g.get("style") for g in ws["gallery"] if isinstance(g, dict)}
        add("Gallery 3+", len(ws["gallery"]) >= 3, ">=3", len(ws["gallery"]))
        add("Same seed", len(seeds) == 1, "1 seed", sorted(str(s) for s in seeds))
        add("Same style", len(styles) == 1, "1 style", sorted(str(s) for s in styles))
        add("Brand colours 2+", len(ws["brand_colors"]) >= 2, ">=2", len(ws["brand_colors"]))
    elif task_id == 4:
        add("No copyright critical", not any(c["code"] == "copyright_prompt" for c in crit), "none", [c["code"] for c in crit])
        add("Negative has watermark/logo", "watermark" in ws["negative_prompt"].lower() and "logo" in ws["negative_prompt"].lower(), "both", ws["negative_prompt"])
        add("Copyright checked", ws["copyright_checked"], "on", ws["copyright_checked"])
        add("Original detailed prompt", len(ws["prompt"].split()) >= 10, ">=10 words", len(ws["prompt"].split()))
    elif task_id == 5:
        aspects = {g.get("aspect") for g in ws["gallery"] if isinstance(g, dict)}
        add("Gallery 3+ aspects", len(aspects) >= 3, ">=3 aspects", sorted(str(a) for a in aspects))
        add("Score 85+", sim["score"] >= 85, ">=85", sim["score"])
        add("AI labelled", ws["ai_labelled"], "on", ws["ai_labelled"])
    passed = all(c["met"] for c in checks) and not crit
    return {"task_id": task_id, "title": TASK_BY_ID[task_id]["title"], "passed": passed,
            "score": sim["score"], "xp": TASK_BY_ID[task_id]["xp"] if passed else 0,
            "xp_available": TASK_BY_ID[task_id]["xp"], "checks": checks,
            "critical_failures": crit, "feedback": sim["feedback"]}

def public_tasks(progress=None):
    progress = progress or {}; out = []
    for t in TASKS:
        p = progress.get(t["id"], {})
        status = "passed" if p.get("passed") else ("available" if t["id"] == 1 or progress.get(t["id"]-1, {}).get("passed") else "locked")
        out.append({**t, "status": status, "best_score": p.get("best_score", 0), "attempts": p.get("attempts", 0)})
    return {"tool": "AI Image Generation Workspace", "label": SCENARIO["label"],
            "total_xp": sum(t["xp"] for t in TASKS),
            "xp_earned": sum(TASK_BY_ID[i]["xp"] for i, p in progress.items() if p.get("passed") and i in TASK_BY_ID),
            "tasks": out}

def _payload(request):
    ws = request.data.get("workspace")
    if not isinstance(ws, dict):
        inputs = request.data.get("inputs") or {}
        ws = inputs.get("workspace") if isinstance(inputs, dict) else None
    return normalize_workspace(ws)

def _digest(p): return hashlib.sha256(json.dumps(p, sort_keys=True, default=str).encode()).hexdigest()

def _progress(user):
    progress = {}
    for run in SimulationRun.objects.filter(user=user, scenario__startswith="aiimage-task-").order_by("created_at"):
        try: tid = int(run.scenario.rsplit("-", 1)[1])
        except Exception: continue
        e = progress.setdefault(tid, {"attempts": 0, "best_score": 0, "passed": False})
        e["attempts"] += 1; e["best_score"] = max(e["best_score"], (run.result or {}).get("score") or 0)
        if (run.result or {}).get("passed"): e["passed"] = True
    return progress

class AiImageScenarioView(APIView):
    def get(self, request): return Response({**SCENARIO, "guided_workspace": guided_workspace()})

class AiImageSimulateView(APIView):
    def post(self, request):
        ws = _payload(request)
        attempt = request.data.get("attempt_id") or request.data.get("idempotency_key") or _digest(ws)
        run, created = SimulationRun.objects.get_or_create(
            idempotency_key=f"{ENGINE_VERSION}:{request.user.id}:{attempt}",
            defaults={"user": request.user, "scenario": "aiimage-generate",
                      "inputs": {"workspace": ws}, "result": simulate(ws)})
        return Response({**run.result, "duplicate": not created})

class AiImageTasksView(APIView):
    def get(self, request): return Response(public_tasks(_progress(request.user)))

class AiImageTaskGradeView(APIView):
    def post(self, request):
        tid = request.data.get("task_id")
        if str(tid) not in {str(t) for t in TASK_BY_ID}:
            return Response({"detail": "Unknown task_id."}, status=400)
        tid = int(tid)
        if tid > 1 and not _progress(request.user).get(tid-1, {}).get("passed"):
            return Response({"detail": f"Task {tid} is locked. Pass task {tid-1} first."}, status=403)
        ws = _payload(request); report = grade_task(tid, ws)
        attempt = request.data.get("attempt_id") or _digest(ws)
        SimulationRun.objects.get_or_create(
            idempotency_key=f"aiimage-task:{request.user.id}:{tid}:{attempt}",
            defaults={"user": request.user, "scenario": f"aiimage-task-{tid}",
                      "inputs": {"workspace": ws}, "result": report})
        return Response(report)

AIIMAGE_URLPATTERNS = [
    path("aiimage/scenario/", AiImageScenarioView.as_view()),
    path("aiimage/simulate/", AiImageSimulateView.as_view()),
    path("aiimage/tasks/", AiImageTasksView.as_view()),
    path("aiimage/tasks/grade/", AiImageTaskGradeView.as_view()),
]
