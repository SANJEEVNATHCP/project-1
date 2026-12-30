"""Personal Prompt Library — Tool 20, Module 11 Prompt Engineering.

Standalone tool (parallel process 7/7). Own PromptLibrary branding,
SIMULATED educational data, fictional clothing practice brand Kavya
Clothing. No real AI API is called; prompt quality, organisation health
and portfolio readiness are scored deterministically. Same inputs = same
results.

Workspace shape (frontend mirrors this exactly)::

    {
      "mode": "guided" | "independent",
      "folders": [{"id": str, "name": str, "color": str}, ...],
      "prompts": [{
        "id": str, "title": str, "body": str,
        "folder_id": str,               # "" = uncategorised
        "tags": [str, ...], "favorite": bool,
        "module": str,                  # e.g. "M06 Google Ads"
        "purpose": str, "example_output": str,
        "rating": 0..5, "use_count": int,
        "versions": [{"version": int, "body": str, "note": str}, ...],
      }, ...],
      "export": {"format": "markdown"|"json"|"text",
                 "portfolio_title": str, "bio": str,
                 "include_versions": bool, "include_examples": bool,
                 "selected_ids": [prompt_id, ...]},
    }

Parent wiring (do not edit urls.py here): add ``PROMPTLIBRARY_URLPATTERNS``
to apps/simulators/urls.py urlpatterns. Mounted under api/v1/simulators/.
"""
import copy
import hashlib
import json
import re

from django.urls import path
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import SimulationRun

ENGINE_VERSION = "promptlibrary-engine-v1"
LABEL = "SIMULATED educational data — personal prompt library, no real AI call"
TOOL_NAME = "Personal Prompt Library"
BRAND = "Kavya Clothing (fictional practice brand)"

STARTER_FOLDERS = [
    {"id": "seo", "name": "SEO & Content", "color": "#0f766e"},
    {"id": "ads", "name": "Paid Ads", "color": "#1d4ed8"},
    {"id": "social", "name": "Social Media", "color": "#be185d"},
    {"id": "email", "name": "Email & WhatsApp", "color": "#b45309"},
    {"id": "analytics", "name": "Analytics & CRM", "color": "#6d28d9"},
]

MODULES = ["M03 SEO", "M04 Content", "M05 Social", "M06 Google Ads",
           "M07 Meta Ads", "M08 Email/WhatsApp", "M09 GA4 Analytics",
           "M11 Prompt Engineering", "M16 CRM", "M18 Capstone"]

_VARIABLE_RE = re.compile(r"\{\{\s*([a-zA-Z][a-zA-Z0-9_]*)\s*\}\}")
_EMAIL_RE = re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+")
_PHONE_RE = re.compile(r"(?:\+?91[\s-]?)?[6-9]\d{9}\b")
_DECEPTIVE = ("fake review", "fake reviews", "false review",
              "invent testimonial", "buy followers", "spam message",
              "mislead customers", "guaranteed #1 ranking")
_COPYRIGHT = ("copy the full text", "reproduce the entire",
              "pirated", "bypass paywall")


def variables_in(body):
    return sorted(set(_VARIABLE_RE.findall(body or "")))


def prompt_quality(prompt):
    """Deterministic 0-100 quality of one saved prompt."""
    body = (prompt.get("body") or "").strip()
    low = body.lower()
    parts = {}
    parts["role"] = 15 if re.search(r"\b(you are|act as|role:)\b", low) else 0
    parts["context"] = 15 if any(w in low for w in
                                 ("context", "brand", "audience", "business")) else 0
    parts["task"] = 20 if any(w in low for w in
                              ("write", "create", "generate", "analyse",
                               "analyze", "list", "draft")) else 0
    parts["format"] = 15 if any(w in low for w in
                                ("format", "table", "bullet", "headings",
                                 "json", "word limit", "characters")) else 0
    parts["constraints"] = 15 if any(w in low for w in
                                     ("do not", "avoid", "only", "must",
                                      "tone", "limit")) else 0
    parts["variables"] = min(20, 7 * len(variables_in(body)))
    if len(body) < 60:
        parts = {k: min(v, 5) for k, v in parts.items()}
    return {"score": sum(parts.values()), "parts": parts,
            "variables": variables_in(body)}


def critical_failures(ws):
    out = []
    seen = {}
    for p in ws.get("prompts", []):
        title = (p.get("title") or "").strip().lower()
        body = p.get("body") or ""
        low = body.lower()
        if title and title in seen:
            out.append({"code": "duplicate_title",
                        "detail": f"Duplicate prompt title: {p.get('title')}"})
        seen[title] = True
        if not body.strip():
            out.append({"code": "empty_prompt",
                        "detail": f"'{p.get('title') or 'Untitled'}' has an empty body."})
        if _EMAIL_RE.search(body) or _PHONE_RE.search(body):
            out.append({"code": "personal_data",
                        "detail": "Prompt contains an email/phone. Use {{variables}}, never real personal data."})
        scrubbed = re.sub(r"(do not|don't|never|avoid|no)\s+[^.]{0,40}", "", low)
        if any(x in scrubbed for x in _DECEPTIVE):
            out.append({"code": "deceptive_prompt",
                        "detail": "Deceptive marketing prompt (fake reviews/spam/false claims) must not be saved or shared."})
        if any(x in low for x in _COPYRIGHT):
            out.append({"code": "copyright_request",
                        "detail": "Prompt asks to copy protected text. Rewrite it as original-content generation."})
    return out


def library_stats(ws):
    prompts = ws.get("prompts", [])
    folders = ws.get("folders", [])
    folder_ids = {f.get("id") for f in folders}
    qualities = [prompt_quality(p)["score"] for p in prompts]
    tags = sorted({t.strip().lower() for p in prompts
                   for t in p.get("tags", []) if t.strip()})
    return {
        "prompt_count": len(prompts),
        "folder_count": len(folders),
        "favorite_count": sum(1 for p in prompts if p.get("favorite")),
        "uncategorised": sum(1 for p in prompts
                             if p.get("folder_id") not in folder_ids),
        "untagged": sum(1 for p in prompts if len(p.get("tags", [])) < 2),
        "tag_count": len(tags), "tags": tags,
        "modules_covered": sorted({p.get("module") for p in prompts
                                   if p.get("module")}),
        "folders_used": len({p.get("folder_id") for p in prompts
                             if p.get("folder_id") in folder_ids}),
        "with_variables": sum(1 for p in prompts if variables_in(p.get("body"))),
        "total_uses": sum(int(p.get("use_count") or 0) for p in prompts),
        "versioned": sum(1 for p in prompts if len(p.get("versions", [])) >= 2),
        "max_versions": max([len(p.get("versions", [])) for p in prompts] or [0]),
        "avg_quality": round(sum(qualities) / len(qualities), 1) if qualities else 0,
        "rated_favorites": sum(1 for p in prompts if p.get("favorite")
                               and float(p.get("rating") or 0) >= 4),
    }


def rubric(ws):
    s = library_stats(ws)
    exp = ws.get("export", {})
    parts = {
        "collection": min(20, s["prompt_count"] * 2),
        "organisation": max(0, 20 - 4 * s["uncategorised"] - 2 * s["untagged"]
                            + min(6, s["folder_count"] * 2)) if s["prompt_count"] else 0,
        "quality": round(s["avg_quality"] * 0.25),
        "reuse": min(15, s["with_variables"] * 3 + min(6, s["total_uses"])),
        "versioning": min(10, s["versioned"] * 4 + (4 if s["max_versions"] >= 3 else 0)),
        "portfolio": (10 if exp.get("portfolio_title") and exp.get("bio") else
                      5 if exp.get("portfolio_title") else 0),
    }
    parts["organisation"] = min(20, parts["organisation"])
    return {"parts": parts, "total": min(100, sum(parts.values())),
            "max": {"collection": 20, "organisation": 20, "quality": 25,
                    "reuse": 15, "versioning": 10, "portfolio": 10}}


def export_portfolio(ws):
    """Render the selected prompts as a shareable portfolio document."""
    exp = ws.get("export", {})
    selected = set(exp.get("selected_ids") or [])
    prompts = [p for p in ws.get("prompts", [])
               if not selected or p.get("id") in selected]
    folders = {f["id"]: f["name"] for f in ws.get("folders", [])}
    fmt = exp.get("format", "markdown")
    if fmt == "json":
        doc = {"title": exp.get("portfolio_title") or "My Prompt Portfolio",
               "bio": exp.get("bio", ""), "label": LABEL,
               "prompts": [{**{k: p.get(k) for k in
                                ("title", "body", "tags", "module", "purpose",
                                 "rating", "use_count")},
                            "folder": folders.get(p.get("folder_id"), "Uncategorised"),
                            **({"versions": p.get("versions", [])}
                               if exp.get("include_versions") else {}),
                            **({"example_output": p.get("example_output", "")}
                               if exp.get("include_examples") else {})}
                           for p in prompts]}
        return {"format": fmt, "content": json.dumps(doc, indent=2),
                "prompt_count": len(prompts)}
    lines = [f"# {exp.get('portfolio_title') or 'My Prompt Portfolio'}", ""]
    if exp.get("bio"):
        lines += [exp["bio"], ""]
    lines += [f"_{LABEL}_", ""]
    for p in prompts:
        lines += [f"## {p.get('title') or 'Untitled'}",
                  f"**Folder:** {folders.get(p.get('folder_id'), 'Uncategorised')} · "
                  f"**Module:** {p.get('module') or '-'} · "
                  f"**Tags:** {', '.join(p.get('tags', [])) or '-'}", ""]
        if p.get("purpose"):
            lines += [f"**Purpose:** {p['purpose']}", ""]
        lines += ["```", p.get("body", ""), "```", ""]
        if exp.get("include_examples") and p.get("example_output"):
            lines += [f"**Example output:** {p['example_output']}", ""]
        if exp.get("include_versions") and p.get("versions"):
            lines.append("**Version history:**")
            for v in p["versions"]:
                lines.append(f"- v{v.get('version')}: {v.get('note') or 'saved'}")
            lines.append("")
    return {"format": fmt, "content": "\n".join(lines),
            "prompt_count": len(prompts)}


def simulate(ws):
    ws = copy.deepcopy(ws or {})
    crit = critical_failures(ws)
    rub = rubric(ws)
    return {
        "label": LABEL, "tool": TOOL_NAME, "engine_version": ENGINE_VERSION,
        "stats": library_stats(ws), "rubric": rub,
        "quality_score": rub["total"],
        "critical_failures": crit,
        "mastery": rub["total"] >= 70 and not crit,
        "prompt_quality": {p.get("id"): prompt_quality(p)
                           for p in ws.get("prompts", [])},
        "export_preview": export_portfolio(ws),
        "feedback": _feedback(ws, crit),
    }


def _feedback(ws, crit):
    s = library_stats(ws)
    out = []
    if s["uncategorised"]:
        out.append(f"{s['uncategorised']} prompt(s) have no folder — file them so you can find them in class.")
    if s["untagged"]:
        out.append(f"{s['untagged']} prompt(s) need at least 2 tags (task + channel works well).")
    if s["with_variables"] < 3:
        out.append("Add {{variables}} like {{brand}} and {{audience}} so prompts are reusable for any client.")
    if s["max_versions"] < 3:
        out.append("Improve one prompt through 3 versions and note what changed each time.")
    if not ws.get("export", {}).get("portfolio_title"):
        out.append("Name your portfolio and write a 1-line bio before exporting for interviews.")
    if crit:
        out.append("Fix critical failures before sharing/exporting this library.")
    if not out:
        out.append("Library is organised, reusable and portfolio-ready.")
    return out


# ---------------------------------------------------------------- tasks
TASKS = [
    {"id": 1, "title": "Save your first 3 prompts", "xp": 50,
     "brief": "Kavya Clothing needs repeatable marketing prompts. Save at "
              "least 3 prompts, each filed in a folder with 2+ tags.",
     "criteria": ["3+ prompts saved", "Every prompt in a folder",
                  "Every prompt has 2+ tags"]},
    {"id": 2, "title": "Organise like a professional", "xp": 60,
     "brief": "Grow to 5+ prompts across 3+ folders. Star your 2 best "
              "prompts as favorites so they are one click away.",
     "criteria": ["5+ prompts", "3+ folders used", "2+ favorites",
                  "Nothing uncategorised"]},
    {"id": 3, "title": "Version and improve one prompt", "xp": 70,
     "brief": "Take one prompt through 3 versions. Each version needs a "
              "note, and the latest must use {{variables}} and a format.",
     "criteria": ["One prompt with 3+ versions", "Version notes written",
                  "Latest version has variables + format"]},
    {"id": 4, "title": "Make prompts reusable", "xp": 70,
     "brief": "Reusable prompts win jobs. 3+ prompts must contain "
              "{{variables}}, total uses 5+, favorites rated 4+.",
     "criteria": ["3+ prompts with {{variables}}", "5+ total uses",
                  "Favorites rated 4+"]},
    {"id": 5, "title": "Export your prompt portfolio", "xp": 100,
     "brief": "Capstone: 8+ prompts across 4+ folders and 3+ modules, "
              "portfolio title + bio, export selection ready, zero "
              "critical failures. Score 85+.",
     "criteria": ["8+ prompts", "4+ folders used", "3+ modules covered",
                  "Portfolio title + bio", "Export selection set",
                  "Score 85+, zero criticals"]},
]
TASK_BY_ID = {t["id"]: t for t in TASKS}
TOTAL_XP = sum(t["xp"] for t in TASKS)


def _criterion(label, target, achieved, met, hint):
    return {"label": label, "target": target, "achieved": achieved,
            "met": bool(met), "hint": hint}


def grade_task(task_id, ws):
    ws = copy.deepcopy(ws or {})
    s = library_stats(ws)
    crit = critical_failures(ws)
    sim = simulate(ws)
    exp = ws.get("export", {})
    best_versioned = max(ws.get("prompts", []),
                         key=lambda p: len(p.get("versions", [])), default={})
    versions = best_versioned.get("versions", [])
    latest = (versions[-1].get("body") if versions else "") or \
        best_versioned.get("body", "")
    checks = {
        1: [_criterion("Prompts saved", "3+", s["prompt_count"],
                       s["prompt_count"] >= 3, "Use + New prompt."),
            _criterion("All filed in folders", "0 uncategorised",
                       s["uncategorised"], s["prompt_count"] >= 3 and s["uncategorised"] == 0,
                       "Pick a folder in the editor."),
            _criterion("2+ tags each", "0 under-tagged", s["untagged"],
                       s["prompt_count"] >= 3 and s["untagged"] == 0,
                       "Add task + channel tags, comma separated.")],
        2: [_criterion("Prompts saved", "5+", s["prompt_count"],
                       s["prompt_count"] >= 5, "Save prompts for more modules."),
            _criterion("Folders used", "3+", s["folders_used"],
                       s["folders_used"] >= 3, "Spread prompts across folders."),
            _criterion("Favorites", "2+", s["favorite_count"],
                       s["favorite_count"] >= 2, "Star your best prompts."),
            _criterion("Nothing uncategorised", "0", s["uncategorised"],
                       s["uncategorised"] == 0, "File every prompt.")],
        3: [_criterion("Versions on one prompt", "3+", s["max_versions"],
                       s["max_versions"] >= 3, "Save version after each edit."),
            _criterion("Version notes", "all noted",
                       sum(1 for v in versions if v.get("note")),
                       len(versions) >= 3 and all(v.get("note") for v in versions),
                       "Write what changed, e.g. 'added format'."),
            _criterion("Latest has variables + format", "yes",
                       variables_in(latest),
                       bool(variables_in(latest)) and
                       any(w in latest.lower() for w in
                           ("format", "table", "bullet", "headings")),
                       "Add {{brand}} and an output format line.")],
        4: [_criterion("Prompts with {{variables}}", "3+", s["with_variables"],
                       s["with_variables"] >= 3, "Replace fixed names with {{brand}}."),
            _criterion("Total uses", "5+", s["total_uses"],
                       s["total_uses"] >= 5, "Use/copy prompts to log reuse."),
            _criterion("Favorites rated 4+", "all favorites",
                       s["rated_favorites"],
                       s["favorite_count"] >= 1 and
                       s["rated_favorites"] == s["favorite_count"],
                       "Rate favorites after testing them.")],
        5: [_criterion("Prompts saved", "8+", s["prompt_count"],
                       s["prompt_count"] >= 8, "Build a full module set."),
            _criterion("Folders used", "4+", s["folders_used"],
                       s["folders_used"] >= 4, "Cover ads, social, email, analytics."),
            _criterion("Modules covered", "3+", len(s["modules_covered"]),
                       len(s["modules_covered"]) >= 3, "Tag prompts by module."),
            _criterion("Portfolio title + bio", "both set",
                       bool(exp.get("portfolio_title") and exp.get("bio")),
                       bool(exp.get("portfolio_title") and exp.get("bio")),
                       "Fill the Export panel."),
            _criterion("Export selection", "8+ selected",
                       len(exp.get("selected_ids") or []),
                       len(exp.get("selected_ids") or []) >= 8,
                       "Select prompts for the portfolio."),
            _criterion("Score 85+, zero criticals", "85+ / 0",
                       f"{sim['quality_score']} / {len(crit)}",
                       sim["quality_score"] >= 85 and not crit,
                       "Raise quality: role, context, format, variables.")],
    }
    rows = checks[int(task_id)]
    passed = all(r["met"] for r in rows) and not crit
    task = TASK_BY_ID[int(task_id)]
    return {"task_id": int(task_id), "title": task["title"],
            "passed": passed, "xp": task["xp"] if passed else 0,
            "xp_available": task["xp"], "criteria": rows,
            "quality_score": sim["quality_score"],
            "critical_failures": crit, "stats": s,
            "feedback": sim["feedback"]}


def public_tasks(progress=None):
    progress = progress or {}
    out, unlocked = [], True
    for t in TASKS:
        p = progress.get(t["id"], {})
        status = "passed" if p.get("passed") else \
            "available" if unlocked else "locked"
        if not p.get("passed"):
            unlocked = False
        out.append({**t, "status": status,
                    "best_score": p.get("best_score")})
    return {"label": LABEL, "tool": TOOL_NAME, "total_xp": TOTAL_XP,
            "xp_earned": sum(t["xp"] for t in TASKS
                             if progress.get(t["id"], {}).get("passed")),
            "tasks": out}


def _prompt(pid, title, folder, tags, module, body, fav=False, rating=0,
            uses=0, versions=None, purpose="", example=""):
    return {"id": pid, "title": title, "body": body, "folder_id": folder,
            "tags": tags, "favorite": fav, "module": module,
            "purpose": purpose, "example_output": example,
            "rating": rating, "use_count": uses,
            "versions": versions or [{"version": 1, "body": body,
                                      "note": "First saved version"}]}


def starter_workspace():
    return {"mode": "guided", "folders": copy.deepcopy(STARTER_FOLDERS),
            "prompts": [_prompt(
                "p1", "Instagram caption writer", "social",
                ["caption", "instagram"], "M05 Social",
                "You are a social media copywriter. Context: {{brand}} sells "
                "to {{audience}}. Write 3 captions for {{product}}. "
                "Format: bullet list, under 40 words each. Tone: friendly. "
                "Do not use fake claims.",
                purpose="Daily captions in minutes")],
            "export": {"format": "markdown", "portfolio_title": "",
                       "bio": "", "include_versions": True,
                       "include_examples": True, "selected_ids": []}}


def reference_workspace():
    """A complete library that passes all 5 tasks (used in tests)."""
    def body(task, extra=""):
        return (f"You are an expert digital marketer. Context: {{{{brand}}}} "
                f"serves {{{{audience}}}} in {{{{city}}}}. {task} "
                f"Format: headings and bullet table. Tone: clear and honest. "
                f"Do not invent prices or fake reviews. Limit: 200 words. {extra}")
    prompts = [
        _prompt("p1", "SEO blog outline", "seo", ["seo", "blog"], "M03 SEO",
                body("Create an SEO outline for {{keyword}}."),
                fav=True, rating=5, uses=3, purpose="Rank local searches",
                example="H1 + 5 H2 sections with search intent notes."),
        _prompt("p2", "Meta description writer", "seo", ["seo", "meta"],
                "M03 SEO", body("Write 5 meta descriptions for {{page}}."),
                uses=1),
        _prompt("p3", "Google Ads RSA headlines", "ads", ["ads", "rsa"],
                "M06 Google Ads",
                body("Generate 15 headlines for {{product}} under 30 characters."),
                fav=True, rating=5, uses=4, purpose="Ad copy at scale",
                versions=[
                    {"version": 1, "body": "Write ad headlines for kurtis.",
                     "note": "First try, too vague"},
                    {"version": 2, "body": "You are an ads copywriter. Write 15 headlines for {{product}}.",
                     "note": "Added role + variable"},
                    {"version": 3, "body": body("Generate 15 headlines for {{product}} under 30 characters."),
                     "note": "Added context, format and constraints"}]),
        _prompt("p4", "Instagram reel hook", "social", ["reel", "hook"],
                "M05 Social", body("Write 10 reel hooks for {{product}}."), uses=2),
        _prompt("p5", "Caption + hashtags", "social", ["caption", "instagram"],
                "M05 Social", body("Write a caption with 8 hashtags for {{post_topic}}."),
                fav=True, rating=4, uses=2),
        _prompt("p6", "Welcome email sequence", "email", ["email", "welcome"],
                "M08 Email/WhatsApp",
                body("Draft a 3-email welcome sequence for {{offer}}."), uses=1),
        _prompt("p7", "WhatsApp broadcast copy", "email",
                ["whatsapp", "broadcast"], "M08 Email/WhatsApp",
                body("Write a WhatsApp template for {{offer}} with one CTA button.")),
        _prompt("p8", "GA4 insight explainer", "analytics",
                ["ga4", "reporting"], "M09 GA4 Analytics",
                body("Analyse {{metrics}} and list 3 actions for {{brand}}."), uses=1),
        _prompt("p9", "Lead follow-up script", "analytics",
                ["crm", "leads"], "M16 CRM",
                body("Write a polite follow-up for {{lead_name}} about {{course}}."),
                uses=1),
    ]
    return {"mode": "independent",
            "folders": copy.deepcopy(STARTER_FOLDERS), "prompts": prompts,
            "export": {"format": "markdown",
                       "portfolio_title": "Sanjeev — Digital Marketing Prompt Portfolio",
                       "bio": "Reusable, tested prompts for SEO, ads, social, "
                              "email and analytics, built on a practice brand.",
                       "include_versions": True, "include_examples": True,
                       "selected_ids": [p["id"] for p in prompts]}}


SCENARIO = {"label": LABEL, "tool": TOOL_NAME, "brand": BRAND,
            "module": "Module 11 — Prompt Engineering",
            "folders": STARTER_FOLDERS, "modules": MODULES,
            "starter_workspace": starter_workspace(),
            "guidance": ["Folders by channel, tags by task",
                         "Variables make prompts reusable",
                         "Version every improvement with a note",
                         "Never save personal data or deceptive prompts",
                         "Export a portfolio for interviews"]}


def _digest(obj):
    return hashlib.sha256(json.dumps(obj, sort_keys=True,
                                     default=str).encode()).hexdigest()[:24]


def _progress(user):
    progress = {}
    runs = SimulationRun.objects.filter(
        user=user, scenario__startswith="promptlibrary-task-")
    for run in runs:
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


class PromptLibraryScenarioView(APIView):
    def get(self, request):
        return Response(SCENARIO)


class PromptLibrarySimulateView(APIView):
    def post(self, request):
        ws = request.data.get("workspace") or request.data
        result = simulate(ws)
        SimulationRun.objects.get_or_create(
            idempotency_key=f"promptlibrary-sim:{request.user.id}:"
                            f"{ENGINE_VERSION}:{_digest(ws)}",
            defaults={"user": request.user, "scenario": "promptlibrary",
                      "inputs": {"workspace": ws}, "result": result})
        return Response(result)


class PromptLibraryTasksView(APIView):
    def get(self, request):
        return Response(public_tasks(_progress(request.user)))


class PromptLibraryTaskGradeView(APIView):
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
            idempotency_key=f"promptlibrary-task:{request.user.id}:"
                            f"{task_id}:{attempt}",
            defaults={"user": request.user,
                      "scenario": f"promptlibrary-task-{task_id}",
                      "inputs": {"workspace": ws}, "result": report})
        return Response(report)


# Parent: extend urlpatterns in apps/simulators/urls.py with this list.
PROMPTLIBRARY_URLPATTERNS = [
    path("promptlibrary/scenario/", PromptLibraryScenarioView.as_view()),
    path("promptlibrary/simulate/", PromptLibrarySimulateView.as_view()),
    path("promptlibrary/tasks/", PromptLibraryTasksView.as_view()),
    path("promptlibrary/tasks/grade/", PromptLibraryTaskGradeView.as_view()),
]
