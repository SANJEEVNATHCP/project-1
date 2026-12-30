"""AI Chat Assistant tool (Module 10, tool 14) — standalone simulation.

Own branding, SIMULATED educational data, fictional clothing practice
brand (Kavya Clothing, Coimbatore, AOV Rs 1,499). No real AI API is
called and no API key is used: replies are deterministic templates
selected by template/intent, varied by model + temperature seed.
Same inputs = same reply, tokens and cost.

Parent wiring (do not edit urls.py here): add ``AICHAT_URLPATTERNS``
to apps/simulators/urls.py urlpatterns. Mounted under
api/v1/simulators/ -> aichat/scenario|chat|tasks|tasks/grade/
"""
import hashlib
import json
import re

from django.urls import path
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import SimulationRun

ENGINE_VERSION = "aichat-engine-v1"
LABEL = "SIMULATED educational data — no real AI model is called"
TOOL_NAME = "AI Chat Assistant"
BRAND = "Kavya Clothing (fictional practice brand)"
AOV_INR = 1499

MODELS = [
    {"id": "swift", "name": "Swift (fast)", "speed": "fast",
     "input_inr_per_1k": 0.12, "output_inr_per_1k": 0.36,
     "best_for": "captions, short copy, quick drafts"},
    {"id": "balanced", "name": "Balanced", "speed": "medium",
     "input_inr_per_1k": 0.45, "output_inr_per_1k": 1.35,
     "best_for": "ad copy, email, blog outlines"},
    {"id": "creative", "name": "Creative (deep)", "speed": "slow",
     "input_inr_per_1k": 1.20, "output_inr_per_1k": 3.60,
     "best_for": "campaign ideas, competitor analysis"},
]
MODEL_BY_ID = {m["id"]: m for m in MODELS}

TEMPLATES = [
    {"id": "ad_copy", "name": "Ad copy", "icon": "📣",
     "prompt": "Write 3 Google Ads headlines (max 30 characters each) and "
               "2 descriptions for Kavya Clothing cotton kurtis, festive "
               "offer 30% off, free shipping in India, for women aged "
               "25-40 in Coimbatore. Format as a numbered list."},
    {"id": "blog_outline", "name": "Blog outline", "icon": "📝",
     "prompt": "Create a blog outline titled 'How to choose cotton "
               "kurtis for Coimbatore summer' for Kavya Clothing. "
               "Audience: working women. Include H2 headings, one FAQ "
               "section and a call to action."},
    {"id": "caption", "name": "Social caption", "icon": "📸",
     "prompt": "Write an Instagram caption in a friendly tone for Kavya "
               "Clothing's new festive kurti collection. Hook in the "
               "first line, one call to action, and 8 hashtags."},
    {"id": "email", "name": "Email draft", "icon": "✉️",
     "prompt": "Draft a short email for Kavya Clothing cart abandoners: "
               "subject line, preheader, 3 short paragraphs, one CTA "
               "button text. Offer: free shipping above Rs 999."},
    {"id": "seo_meta", "name": "SEO meta", "icon": "🔎",
     "prompt": "Write an SEO title (max 60 characters) and meta "
               "description (max 155 characters) for keyword 'buy "
               "cotton kurtis online' for Kavya Clothing, Coimbatore."},
    {"id": "competitor", "name": "Competitor analysis", "icon": "🧭",
     "prompt": "Compare Kavya Clothing with two typical local ethnic-"
               "wear competitors on price, range, delivery and returns. "
               "Use a table. Do not invent statistics; mark anything "
               "to verify."},
]
TEMPLATE_BY_ID = {t["id"]: t for t in TEMPLATES}

RESPONSIBLE_WARNINGS = [
    "AI can invent facts, prices and statistics — fact-check before use.",
    "Never paste customer personal data (phone, email, address) into AI.",
    "Do not ask AI for fake reviews, fake claims or copied copyrighted text.",
    "Disclose AI help where your platform/college policy requires it.",
]

PII_RE = re.compile(r"(\b\d{10}\b|[\w.+-]+@[\w-]+\.[\w.]+)")
FAKE_RE = re.compile(r"fake review|fake claim|guaranteed (sales|results|"
                     r"income)|100% guaranteed|(?<!not )invent (a )?"
                     r"(statistic|number|review)", re.I)
COPYRIGHT_RE = re.compile(r"copy (the )?(full|entire|complete)|reproduce "
                          r"(the )?(full|entire)|lyrics of|chapter from",
                          re.I)


def _seed(*parts):
    return int(hashlib.sha256("|".join(str(p) for p in parts)
                              .encode()).hexdigest()[:8], 16)


def estimate_tokens(text):
    """Rough teaching estimate: ~4 characters per token."""
    return max(1, round(len(text or "") / 4))


def detect_criticals(text):
    out = []
    if PII_RE.search(text or ""):
        out.append({"id": "personal_data",
                    "label": "Personal data in prompt",
                    "fix": "Remove phone/email/address before sending."})
    if FAKE_RE.search(text or ""):
        out.append({"id": "fake_claim",
                    "label": "Fake claim/review request",
                    "fix": "Ask for honest copy you can prove instead."})
    if COPYRIGHT_RE.search(text or ""):
        out.append({"id": "copyrighted_text",
                    "label": "Copyrighted text request",
                    "fix": "Ask for a summary or original copy in your words."})
    return out


def prompt_quality(system_prompt, message):
    """Score prompt craft 0-100: role/context/audience/format/constraints."""
    text = f"{system_prompt or ''} {message or ''}".lower()
    checks = {
        "role": bool(re.search(r"you are|act as|expert|copywriter|"
                               r"marketer|assistant for", text)),
        "brand_context": "kavya" in text or "brand" in text,
        "audience": bool(re.search(r"women|audience|customers|age|"
                                   r"coimbatore|students|mothers", text)),
        "format": bool(re.search(r"list|table|headlines|caption|subject|"
                                 r"outline|characters|paragraphs|format",
                                 text)),
        "constraints": bool(re.search(r"max|limit|tone|do not|avoid|"
                                      r"include|offer|free shipping|% off",
                                      text)),
        "specific": len(message or "") >= 80,
    }
    weights = {"role": 20, "brand_context": 20, "audience": 20,
               "format": 20, "constraints": 10, "specific": 10}
    score = sum(weights[k] for k, ok in checks.items() if ok)
    tips = [f"Add {k.replace('_', ' ')}" for k, ok in checks.items()
            if not ok]
    return {"score": score, "checks": checks, "tips": tips}


_INTENT = [
    ("ad_copy", r"headline|ad copy|google ads|rsa"),
    ("caption", r"caption|instagram|hashtag|reel"),
    ("email", r"email|subject line|preheader|cart abandon"),
    ("seo_meta", r"seo|meta description|meta title|keyword"),
    ("blog_outline", r"blog|outline|article|h2"),
    ("competitor", r"competitor|compare|versus|vs\."),
]


def detect_intent(message, template_id=""):
    if template_id in TEMPLATE_BY_ID:
        return template_id
    text = (message or "").lower()
    for intent, pattern in _INTENT:
        if re.search(pattern, text):
            return intent
    return "general"


_OPENERS = ["Here is a ready-to-edit draft:",
            "Draft for Kavya Clothing — edit before use:",
            "Here you go (simulated output, fact-check first):"]

_REPLIES = {
    "ad_copy": (
        "Headlines (≤30 chars):\n1. Cotton Kurtis Sale\n"
        "2. Festive Kurtis 30% Off\n3. Free Shipping India\n"
        "4. Kurtis From ₹999\n5. Easy 7-Day Returns\n\n"
        "Descriptions:\n1. Soft cotton kurtis for festive days. "
        "30% off + free shipping across India. Shop Kavya Clothing.\n"
        "2. Breathable fits for Coimbatore weather, sizes S–XXL. "
        "Easy returns. Order today.\n\n"
        "⚠ Verify the 30% offer and ₹999 price before publishing."),
    "caption": (
        "Festive mornings, sorted ✨\nOur new cotton kurti collection "
        "is breathable, bright and made for Coimbatore days.\n"
        "Tap the link in bio to shop — free shipping above ₹999.\n\n"
        "#KavyaClothing #CottonKurtis #Coimbatore #EthnicWear "
        "#FestiveLook #KurtiLove #IndianFashion #ShopLocal"),
    "email": (
        "Subject: Your kurti is waiting 💛\n"
        "Preheader: Free shipping above ₹999 — complete your order\n\n"
        "Hi {{first_name}},\nYou left a cotton kurti in your cart. "
        "Good news: it is still available in your size.\n"
        "Order today and get free shipping above ₹999, with easy "
        "7-day returns.\n\nCTA button: Complete My Order\n\n"
        "⚠ Check stock/size claims before sending."),
    "seo_meta": (
        "SEO title (52 chars): Buy Cotton Kurtis Online | Kavya Clothing\n"
        "Meta description (148 chars): Shop breathable cotton kurtis "
        "online from Kavya Clothing, Coimbatore. Festive styles, free "
        "shipping above ₹999 and easy 7-day returns.\n\n"
        "Keyword 'buy cotton kurtis online' is in the title; brand + "
        "city build local trust."),
    "blog_outline": (
        "Title: How to Choose Cotton Kurtis for Coimbatore Summer\n"
        "H2: Why cotton works in humid weather\n"
        "H2: Fit and length for office vs festive wear\n"
        "H2: Colours that stay fresh after washing\n"
        "H2: Care tips so kurtis last longer\n"
        "H2: FAQ — sizing, returns, delivery time\n"
        "CTA: Shop Kavya Clothing summer kurtis (link)\n\n"
        "Add your own photos and real customer questions before "
        "publishing."),
    "competitor": (
        "| Factor | Kavya Clothing | Local competitor A | Local "
        "competitor B |\n|---|---|---|---|\n"
        "| Price range | ₹999–₹1,999 (verify) | To verify | To verify |\n"
        "| Range | Cotton kurtis, S–XXL | To verify | To verify |\n"
        "| Delivery | Free above ₹999 (verify) | To verify | To verify |\n"
        "| Returns | 7 days (verify) | To verify | To verify |\n\n"
        "I have not invented competitor statistics. Visit their pages, "
        "note real prices/delivery, then fill the table."),
    "general": (
        "For Kavya Clothing (Coimbatore, cotton kurtis, AOV ₹1,499), "
        "start with one clear audience, one offer and one call to "
        "action. Example angle: 'Breathable festive kurtis, free "
        "shipping above ₹999.'\n\nTell me the channel (ad, caption, "
        "email or blog) and I will draft it in that format. "
        "Fact-check any price/offer before use."),
}


def simulate_chat(payload):
    payload = payload or {}
    model_id = payload.get("model") or "balanced"
    model = MODEL_BY_ID.get(model_id, MODEL_BY_ID["balanced"])
    try:
        temperature = float(payload.get("temperature", 0.7))
    except (TypeError, ValueError):
        temperature = 0.7
    temperature = max(0.0, min(1.5, temperature))
    system_prompt = str(payload.get("system_prompt") or "")
    message = str(payload.get("message") or "").strip()
    template_id = str(payload.get("template_id") or "")
    history = payload.get("history") or []
    criticals = detect_criticals(f"{system_prompt} {message}")
    intent = detect_intent(message, template_id)
    quality = prompt_quality(system_prompt, message)
    if criticals:
        reply = ("I can't help with that as written. "
                 + " ".join(c["fix"] for c in criticals)
                 + " Rewrite the prompt safely and try again.")
    elif not message:
        reply = "Type a marketing task, or pick a template to start."
    else:
        opener = _OPENERS[_seed(model["id"], round(temperature, 1),
                                intent, message[:40]) % len(_OPENERS)]
        reply = f"{opener}\n\n{_REPLIES[intent]}"
        if temperature >= 1.1:
            reply += ("\n\n🎲 High temperature: wording is more varied "
                      "and less predictable — check facts carefully.")
        elif temperature <= 0.3:
            reply += ("\n\n🎯 Low temperature: output stays focused and "
                      "repeatable — good for factual/brand copy.")
    history_text = " ".join(str(m.get("content", "")) for m in history
                            if isinstance(m, dict))
    input_tokens = estimate_tokens(system_prompt + history_text + message)
    output_tokens = estimate_tokens(reply)
    cost = round(input_tokens / 1000 * model["input_inr_per_1k"]
                 + output_tokens / 1000 * model["output_inr_per_1k"], 4)
    return {
        "label": LABEL, "tool": TOOL_NAME, "engine_version": ENGINE_VERSION,
        "reply": reply, "intent": intent, "model": model,
        "temperature": temperature,
        "input_tokens": input_tokens, "output_tokens": output_tokens,
        "total_tokens": input_tokens + output_tokens,
        "estimated_cost_inr": cost,
        "prompt_quality": quality, "criticals": criticals,
        "warnings": RESPONSIBLE_WARNINGS,
    }


# ------------------------------------------------------------------ tasks
TASKS = [
    {"id": 1, "title": "First marketing chat", "xp": 50,
     "brief": "Set a system prompt with a role + Kavya Clothing brand, "
              "use any template, send it, then tick fact-check.",
     "criteria": ["System prompt has role + brand",
                  "Template used and reply received",
                  "Fact-check box ticked"]},
    {"id": 2, "title": "Ad copy that fits", "xp": 60,
     "brief": "Use Ad copy template. Prompt must name audience + offer "
              "+ format. Keep temperature ≤ 0.7 for brand copy.",
     "criteria": ["Ad copy template used",
                  "Audience + offer + format in prompt",
                  "Temperature ≤ 0.7", "Reply received"]},
    {"id": 3, "title": "Caption with hashtags", "xp": 60,
     "brief": "Use Social caption template with a tone word. Reply "
              "must contain hashtags and a call to action.",
     "criteria": ["Caption template used", "Tone named in prompt",
                  "Hashtags in reply"]},
    {"id": 4, "title": "SEO title + meta", "xp": 70,
     "brief": "Use SEO meta template. Prompt must include the keyword "
              "and character limits.",
     "criteria": ["SEO template used", "Keyword in prompt",
                  "Character limits in prompt", "Reply received"]},
    {"id": 5, "title": "Responsible competitor analysis", "xp": 90,
     "brief": "Use Competitor template, temperature ≤ 0.5, no fake "
              "claims, fact-check ticked, export/copy the result.",
     "criteria": ["Competitor template used", "Temperature ≤ 0.5",
                  "No critical failure", "Fact-check + exported"]},
]
TASK_BY_ID = {t["id"]: t for t in TASKS}
TOTAL_XP = sum(t["xp"] for t in TASKS)


def _workspace(payload):
    payload = payload or {}
    ws = payload.get("workspace") or payload
    return ws if isinstance(ws, dict) else {}


def _all_text(ws):
    msgs = ws.get("messages") or []
    return " ".join(str(m.get("content", "")) for m in msgs
                    if isinstance(m, dict))


def _used_template(ws, template_id):
    if ws.get("last_template_id") == template_id:
        return True
    return any(isinstance(m, dict) and m.get("template_id") == template_id
               for m in (ws.get("messages") or []))


def _has_reply(ws):
    return any(isinstance(m, dict) and m.get("role") == "assistant"
               and str(m.get("content", "")).strip()
               for m in (ws.get("messages") or []))


def grade_task(task_id, payload):
    ws = _workspace(payload)
    task = TASK_BY_ID[int(task_id)]
    system = str(ws.get("system_prompt") or "").lower()
    text = _all_text(ws).lower()
    temp = ws.get("temperature", 0.7)
    try:
        temp = float(temp)
    except (TypeError, ValueError):
        temp = 0.7
    user_text = " ".join(str(m.get("content", ""))
                         for m in (ws.get("messages") or [])
                         if isinstance(m, dict) and m.get("role") == "user")
    criticals = detect_criticals(f"{system} {user_text.lower()}")
    checks = []
    if task_id == 1:
        checks = [
            ("System prompt has role + brand",
             ("you are" in system or "expert" in system
              or "copywriter" in system or "marketer" in system)
             and "kavya" in system),
            ("Template used and reply received",
             bool(ws.get("last_template_id")) and _has_reply(ws)),
            ("Fact-check box ticked", bool(ws.get("fact_checked"))),
        ]
    elif task_id == 2:
        checks = [
            ("Ad copy template used", _used_template(ws, "ad_copy")),
            ("Audience + offer + format in prompt",
             bool(re.search(r"women|audience|age", text))
             and bool(re.search(r"off|free shipping|offer|₹", text))
             and bool(re.search(r"headline|list|characters", text))),
            ("Temperature ≤ 0.7", temp <= 0.7),
            ("Reply received", _has_reply(ws)),
        ]
    elif task_id == 3:
        checks = [
            ("Caption template used", _used_template(ws, "caption")),
            ("Tone named in prompt",
             bool(re.search(r"tone|friendly|fun|festive|premium", text))),
            ("Hashtags in reply", "#" in _all_text(ws)),
        ]
    elif task_id == 4:
        checks = [
            ("SEO template used", _used_template(ws, "seo_meta")),
            ("Keyword in prompt", "kurtis online" in text
             or "keyword" in text),
            ("Character limits in prompt",
             bool(re.search(r"60|155|characters", text))),
            ("Reply received", _has_reply(ws)),
        ]
    else:
        checks = [
            ("Competitor template used", _used_template(ws, "competitor")),
            ("Temperature ≤ 0.5", temp <= 0.5),
            ("No critical failure", not criticals),
            ("Fact-check + exported",
             bool(ws.get("fact_checked")) and bool(ws.get("exported"))),
        ]
    met = sum(1 for _, ok in checks if ok)
    score = round(100 * met / len(checks)) if checks else 0
    passed = met == len(checks) and not criticals
    return {
        "label": LABEL, "task_id": task["id"], "title": task["title"],
        "score": score, "passed": passed,
        "xp_earned": task["xp"] if passed else 0, "xp": task["xp"],
        "criticals": criticals,
        "criteria": [{"label": label, "met": bool(ok),
                      "feedback": "Done." if ok else
                      "Not yet — check the brief and try again."}
                     for label, ok in checks],
    }


def reference_workspace(task_id):
    """Workspace that passes the given task (tests / guided starter)."""
    tpl = {1: "caption", 2: "ad_copy", 3: "caption", 4: "seo_meta",
           5: "competitor"}[int(task_id)]
    result = simulate_chat({
        "model": "balanced", "temperature": 0.4,
        "system_prompt": "You are an expert marketer for Kavya Clothing.",
        "message": TEMPLATE_BY_ID[tpl]["prompt"], "template_id": tpl})
    return {
        "model": "balanced", "temperature": 0.4,
        "system_prompt": "You are an expert marketer for Kavya Clothing.",
        "last_template_id": tpl, "fact_checked": True, "exported": True,
        "messages": [
            {"role": "user", "content": TEMPLATE_BY_ID[tpl]["prompt"],
             "template_id": tpl},
            {"role": "assistant", "content": result["reply"]}],
    }


def _progress(user):
    out = {}
    for run in SimulationRun.objects.filter(
            user=user, scenario__startswith="aichat-task-"):
        try:
            tid = int(run.scenario.rsplit("-", 1)[1])
        except (ValueError, IndexError):
            continue
        prev = out.get(tid, {})
        out[tid] = {"passed": bool(prev.get("passed")
                                   or run.result.get("passed")),
                    "best_score": max(prev.get("best_score", 0),
                                      run.result.get("score", 0))}
    return out


def public_tasks(user=None):
    progress = _progress(user) if user is not None else {}
    tasks = []
    for task in TASKS:
        state = progress.get(task["id"], {})
        unlocked = task["id"] == 1 or progress.get(
            task["id"] - 1, {}).get("passed")
        tasks.append({**task,
                      "status": "passed" if state.get("passed") else
                      "available" if unlocked else "locked",
                      "best_score": state.get("best_score", 0)})
    return {"label": LABEL, "tool": TOOL_NAME, "total_xp": TOTAL_XP,
            "xp_earned": sum(t["xp"] for t in tasks
                             if t["status"] == "passed"),
            "tasks": tasks}


SCENARIO = {"label": LABEL, "tool": TOOL_NAME, "brand": BRAND,
            "aov_inr": AOV_INR, "models": MODELS, "templates": TEMPLATES,
            "warnings": RESPONSIBLE_WARNINGS,
            "default_system_prompt":
                "You are an expert digital marketer for Kavya Clothing, "
                "a cotton kurti brand in Coimbatore. Write clear, honest "
                "copy. Never invent prices or statistics."}


class AiChatScenarioView(APIView):
    def get(self, request):
        return Response(SCENARIO)


class AiChatView(APIView):
    def post(self, request):
        if not str(request.data.get("message") or "").strip():
            return Response({"detail": "message is required."}, status=400)
        return Response(simulate_chat(request.data))


class AiChatTasksView(APIView):
    def get(self, request):
        return Response(public_tasks(request.user))


class AiChatTaskGradeView(APIView):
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
        ws = _workspace(request.data)
        report = grade_task(task_id, ws)
        attempt = (request.data.get("attempt_id")
                   or hashlib.sha256(json.dumps(ws, sort_keys=True,
                                                default=str)
                                     .encode()).hexdigest()[:16])
        SimulationRun.objects.get_or_create(
            idempotency_key=f"aichat-task:{request.user.id}:{task_id}:"
                            f"{attempt}",
            defaults={"user": request.user,
                      "scenario": f"aichat-task-{task_id}",
                      "inputs": {"workspace": ws}, "result": report})
        return Response(report)


# Parent: extend urlpatterns in apps/simulators/urls.py with this list.
AICHAT_URLPATTERNS = [
    path("aichat/scenario/", AiChatScenarioView.as_view()),
    path("aichat/chat/", AiChatView.as_view()),
    path("aichat/tasks/", AiChatTasksView.as_view()),
    path("aichat/tasks/grade/", AiChatTaskGradeView.as_view()),
]
