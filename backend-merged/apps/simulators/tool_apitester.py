"""API Integration and Webhook Tester (Module 14, tool 24) — standalone simulator.
Parent wiring: from .tool_apitester import APITESTER_URLPATTERNS; append to urls.
Routes under api/v1/simulators/apitester/{scenario,send,webhook/test,tasks,tasks/grade}/
All responses simulated deterministically; no real HTTP calls are made."""
import hashlib, hmac, json, re
from django.urls import path
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import SimulationRun

LABEL = "SIMULATED educational data — no real API call was made"
BASE = "https://api.kavyaclothing.example/v1"
ENDPOINTS = [
    {"method": "GET", "path": "/leads", "desc": "List leads (filter: ?source=&city=&limit=)"},
    {"method": "POST", "path": "/leads", "desc": "Create a lead {name, phone, source, city}"},
    {"method": "GET", "path": "/orders", "desc": "List orders (?status=paid)"},
    {"method": "POST", "path": "/orders", "desc": "Create order {product, qty, amount_inr}"},
    {"method": "GET", "path": "/campaigns", "desc": "List ad campaigns with spend/CPA"},
    {"method": "POST", "path": "/whatsapp/messages", "desc": "Send WhatsApp template {to, template}"},
    {"method": "GET", "path": "/crm/contacts", "desc": "List CRM contacts"},
    {"method": "POST", "path": "/crm/contacts", "desc": "Create CRM contact {name, email, tags}"},
]
EVENTS = ["lead.created", "order.created", "order.paid", "payment.failed",
          "whatsapp.delivered", "campaign.budget_alert"]
STARTER = {
    "method": "POST", "url": BASE + "/leads",
    "params": [{"key": "source", "value": "instagram", "enabled": True}],
    "headers": [{"key": "Content-Type", "value": "application/json", "enabled": True},
                {"key": "Idempotency-Key", "value": "lead-2026-0001", "enabled": True}],
    "auth": {"type": "bearer", "token": "sk_test_kavya_demo"},
    "body": json.dumps({"name": "Priya Sharma", "phone": "+919876500001",
                        "source": "instagram", "city": "Coimbatore"}, indent=2),
    "webhook": {"url": "https://hooks.kavyaclothing.example/orders",
                "events": ["order.created", "order.paid"], "secret": "whsec_demo_secret",
                "signing": True, "retry_max": 5, "retry_backoff": "exponential"},
}
TASKS = [
    {"id": 1, "title": "First GET with auth", "xp": 50, "pass_score": 60,
     "brief": "GET /leads with Bearer auth and at least one query param (e.g. source=instagram). Expect 200."},
    {"id": 2, "title": "Create a lead (POST)", "xp": 60, "pass_score": 70,
     "brief": "POST /leads: valid JSON body with name+phone, Content-Type application/json, Bearer auth. Expect 201."},
    {"id": 3, "title": "Subscribe a webhook", "xp": 70, "pass_score": 70,
     "brief": "Webhook on an https URL subscribed to order.created with signing ON and a secret set."},
    {"id": 4, "title": "Retry + idempotency", "xp": 80, "pass_score": 75,
     "brief": "Make delivery safe: webhook retries 3+ with exponential backoff, and your POST carries an Idempotency-Key header."},
    {"id": 5, "title": "Capstone integration", "xp": 120, "pass_score": 85,
     "brief": "Independent: authenticated POST with valid JSON + idempotency, webhook https + 2 events + signing + retry 3+, score 85+, zero criticals."},
]

def _rows(ws, k):
    return [r for r in (ws.get(k) or []) if isinstance(r, dict) and r.get("enabled", True)
            and str(r.get("key", "")).strip()]
def _header(ws, name):
    for r in _rows(ws, "headers"):
        if str(r["key"]).strip().lower() == name.lower():
            return str(r.get("value", "")).strip()
    return ""
def _auth(ws):
    a = ws.get("auth") or {}
    return str(a.get("type", "none")).lower(), str(a.get("token", "")).strip()
def _body(ws):
    raw = str(ws.get("body") or "").strip()
    if not raw:
        return None, None
    try:
        return json.loads(raw), None
    except Exception as e:
        return None, str(e)
def _path(ws):
    url = str(ws.get("url") or "")
    m = re.search(r"/v1(/[^?\s]*)", url)
    return (m.group(1).rstrip("/") or "/") if m else ""
def _webhook(ws):
    w = ws.get("webhook") or {}
    return {"url": str(w.get("url") or "").strip(),
            "events": [e for e in (w.get("events") or []) if e in EVENTS],
            "secret": str(w.get("secret") or "").strip(),
            "signing": bool(w.get("signing")),
            "retry_max": int(w.get("retry_max") or 0) if str(w.get("retry_max") or "").isdigit() else 0,
            "retry_backoff": str(w.get("retry_backoff") or "none").lower()}

def criticals(ws):
    out, url = [], str(ws.get("url") or "")
    method = str(ws.get("method") or "GET").upper()
    atype, token = _auth(ws); wh = _webhook(ws)
    if re.search(r"[?&](api[_-]?key|token|secret|password)=", url, re.I):
        out.append("Secret in URL query string — secrets belong in headers, URLs get logged")
    if wh["url"].startswith("http://"):
        out.append("Webhook URL is http:// — use https so payloads/signatures are encrypted")
    if method in ("POST", "PUT", "PATCH", "DELETE") and (atype == "none" or not token):
        out.append("Write request without auth — anyone could create data")
    if wh["events"] and not wh["signing"]:
        out.append("Webhook signing OFF — receiver cannot verify events really came from you")
    if token and token.startswith("sk_live"):
        out.append("Live secret key in a test tool — use a test/sandbox key while learning")
    return out

def score(ws):
    method = str(ws.get("method") or "GET").upper()
    url = str(ws.get("url") or "").strip(); path = _path(ws)
    atype, token = _auth(ws); body, err = _body(ws); wh = _webhook(ws)
    known = any(e["path"] == path and e["method"] == method for e in ENDPOINTS)
    parts = {
        "request": 20 if known and url.startswith("https://") else (10 if url else 0),
        "auth": 20 if atype in ("bearer", "api_key") and len(token) >= 8 else (8 if token else 0),
        "headers": 15 if (method == "GET" or "application/json" in _header(ws, "Content-Type")) else 5,
        "body": 15 if method == "GET" or (isinstance(body, dict) and body) else 0,
        "webhook": 15 if wh["url"].startswith("https://") and wh["events"] and wh["signing"] and wh["secret"] else
                   (8 if wh["url"] and wh["events"] else 0),
        "reliability": 15 if wh["retry_max"] >= 3 and wh["retry_backoff"] == "exponential"
                       and _header(ws, "Idempotency-Key") else
                       (8 if wh["retry_max"] >= 1 or _header(ws, "Idempotency-Key") else 0),
    }
    total, crit = sum(parts.values()), criticals(ws)
    hints = {"request": "Use a known endpoint from the collection, e.g. POST " + BASE + "/leads",
             "auth": "Add Bearer token auth (test key, 8+ chars) in the Auth tab.",
             "headers": "POST needs header Content-Type: application/json.",
             "body": "Body must be valid JSON object, e.g. {\"name\": \"...\", \"phone\": \"...\"}.",
             "webhook": "Webhook: https URL + at least 1 event + signing ON + secret.",
             "reliability": "Retry 3+ exponential + Idempotency-Key header prevents duplicates."}
    feedback = [hints[k] for k, v in parts.items()
                if v < {"request": 20, "auth": 20, "headers": 15, "body": 15,
                        "webhook": 15, "reliability": 15}[k]]
    if err:
        feedback.insert(0, "Body JSON is invalid: " + err)
    return {"score": total, "breakdown": parts, "critical_failures": crit, "feedback": feedback,
            "quality": "Excellent" if total >= 85 else "Good" if total >= 70 else
                       "Average" if total >= 50 else "Weak",
            "mastery": total >= 70 and not crit}

def _seed(*parts):
    return int(hashlib.sha256("|".join(map(str, parts)).encode()).hexdigest()[:8], 16)

def simulate(ws):
    method = str(ws.get("method") or "GET").upper(); path = _path(ws)
    atype, token = _auth(ws); body, err = _body(ws)
    sc = score(ws); n = _seed(method, path, json.dumps(body, sort_keys=True) if body else "")
    ms = 90 + n % 320
    def resp(status, payload, extra=None):
        text = json.dumps(payload, indent=2)
        return {"status": status, "status_text": {200: "OK", 201: "Created", 400: "Bad Request",
                401: "Unauthorized", 404: "Not Found", 422: "Unprocessable Entity",
                429: "Too Many Requests"}.get(status, ""),
                "time_ms": ms, "size_bytes": len(text.encode()),
                "headers": {"Content-Type": "application/json", "X-Request-Id": f"req_{n:08x}",
                            "X-RateLimit-Remaining": str(900 + n % 99)},
                "body": payload, "body_text": text, **sc, "label": LABEL, **(extra or {})}
    if not str(ws.get("url") or "").strip():
        return resp(400, {"error": "empty_url", "message": "Enter a request URL first."})
    if atype == "none" or not token:
        return resp(401, {"error": "unauthorized",
                          "message": "Missing Bearer token. Add auth in the Auth tab."})
    if method in ("POST", "PUT", "PATCH"):
        if err:
            return resp(400, {"error": "invalid_json", "message": err})
        if "application/json" not in _header(ws, "Content-Type"):
            return resp(400, {"error": "bad_content_type",
                              "message": "Set Content-Type: application/json for JSON bodies."})
    known = [e for e in ENDPOINTS if e["path"] == path]
    if not known:
        return resp(404, {"error": "not_found", "message": f"No endpoint {path}. See collection.",
                          "available": [e["method"] + " " + e["path"] for e in ENDPOINTS]})
    if method not in [e["method"] for e in known]:
        return resp(404, {"error": "method_not_allowed",
                          "message": f"{path} supports {[e['method'] for e in known]}"})
    if method == "GET" and path == "/leads":
        src = next((r["value"] for r in _rows(ws, "params") if r["key"] == "source"), "instagram")
        return resp(200, {"data": [
            {"id": "lead_101", "name": "Priya Sharma", "city": "Coimbatore", "source": src, "status": "new"},
            {"id": "lead_102", "name": "Anitha Raj", "city": "Madurai", "source": src, "status": "contacted"},
            {"id": "lead_103", "name": "Divya Menon", "city": "Chennai", "source": src, "status": "qualified"}],
            "meta": {"total": 3, "page": 1}})
    if method == "GET" and path == "/orders":
        return resp(200, {"data": [
            {"id": "ord_501", "product": "Cotton Kurti — Maroon", "amount_inr": 1499, "status": "paid"},
            {"id": "ord_502", "product": "Festive Kurti Set", "amount_inr": 2499, "status": "paid"}],
            "meta": {"total": 2, "revenue_inr": 3998}})
    if method == "GET" and path == "/campaigns":
        return resp(200, {"data": [
            {"id": "cmp_11", "name": "Festive Search — Coimbatore", "spend_inr": 19490,
             "conversions": 45, "cpa_inr": 433},
            {"id": "cmp_12", "name": "Retargeting — Instagram", "spend_inr": 6200,
             "conversions": 18, "cpa_inr": 344}]})
    if method == "GET":
        return resp(200, {"data": [{"id": "ctc_201", "name": "Priya Sharma",
                                    "tags": ["festive", "repeat-buyer"]}], "meta": {"total": 1}})
    # POST validations
    body = body or {}
    if path == "/leads" and not (body.get("name") and body.get("phone")):
        return resp(422, {"error": "validation", "message": "name and phone are required",
                          "fields": {"name": "required", "phone": "required"}})
    if path == "/whatsapp/messages" and not (body.get("to") and body.get("template")):
        return resp(422, {"error": "validation", "message": "to and template are required"})
    created = {"id": f"{path.strip('/').split('/')[0][:-1]}_{1000 + n % 9000}", **body,
               "created_at": "2026-12-30T17:00:00+05:30", "status": "created"}
    if _header(ws, "Idempotency-Key"):
        created["idempotency_key"] = _header(ws, "Idempotency-Key")
        created["note"] = "Same key again returns this same record — no duplicate."
    return resp(201, {"data": created})

def webhook_test(ws):
    wh = _webhook(ws); sc = score(ws)
    event = wh["events"][0] if wh["events"] else "order.created"
    payload = {"event": event, "id": "evt_9001", "created_at": "2026-12-30T17:00:00+05:30",
               "data": {"order_id": "ord_501", "amount_inr": 1499, "status": "paid"}}
    raw = json.dumps(payload, separators=(",", ":"), sort_keys=True)
    sig = ""
    if wh["signing"] and wh["secret"]:
        sig = "sha256=" + hmac.new(wh["secret"].encode(), raw.encode(),
                                   hashlib.sha256).hexdigest()
    attempts, delivered = [], False
    max_try = max(1, wh["retry_max"] + 1)
    for i in range(1, max_try + 1):
        # deterministic: first attempt fails if retry configured, to teach retry value
        ok = not (i == 1 and wh["retry_max"] >= 1)
        attempts.append({"attempt": i, "status": 200 if ok else 503,
                         "wait_before_s": 0 if i == 1 else
                         (2 ** (i - 1) * 5 if wh["retry_backoff"] == "exponential" else 30),
                         "result": "delivered" if ok else "receiver unavailable — will retry"})
        if ok:
            delivered = True
            break
    return {"event": event, "url": wh["url"] or "(no webhook URL)", "payload": payload,
            "payload_text": json.dumps(payload, indent=2),
            "headers": {"Content-Type": "application/json", "X-Event-Type": event,
                        **({"X-Signature": sig} if sig else {})},
            "signature": sig, "attempts": attempts, "delivered": delivered,
            "note": "Receiver must recompute HMAC-SHA256 with the shared secret and compare "
                    "before trusting the event." if sig else
                    "Signing OFF/secret missing — receiver cannot verify this event.",
            **sc, "label": LABEL}

def grade(task_id, ws):
    task = next((t for t in TASKS if t["id"] == task_id), None)
    if not task:
        return None
    sc, sim, wh = score(ws), simulate(ws), _webhook(ws)
    method = str(ws.get("method") or "").upper(); path = _path(ws)
    atype, token = _auth(ws); body, err = _body(ws)
    def crit(label, target, achieved, ok):
        return {"label": label, "target": target, "achieved": str(achieved)[:60], "met": bool(ok)}
    if task_id == 1:
        criteria = [crit("GET method", "GET", method, method == "GET"),
                    crit("Leads endpoint", "/leads", path, path == "/leads"),
                    crit("Bearer auth", "token set", atype, atype in ("bearer", "api_key") and token),
                    crit("Query param", "1+ param", len(_rows(ws, "params")), _rows(ws, "params")),
                    crit("Response 200", "200", sim["status"], sim["status"] == 200)]
    elif task_id == 2:
        criteria = [crit("POST /leads", "POST /leads", f"{method} {path}",
                         method == "POST" and path == "/leads"),
                    crit("Valid JSON body", "JSON object", "invalid" if err else "valid",
                         isinstance(body, dict) and not err),
                    crit("name + phone", "both fields", ", ".join((body or {}).keys()),
                         bool(body and body.get("name") and body.get("phone"))),
                    crit("Content-Type JSON", "application/json", _header(ws, "Content-Type"),
                         "application/json" in _header(ws, "Content-Type")),
                    crit("Response 201", "201", sim["status"], sim["status"] == 201)]
    elif task_id == 3:
        criteria = [crit("Webhook https URL", "https://…", wh["url"], wh["url"].startswith("https://")),
                    crit("order.created event", "subscribed", ", ".join(wh["events"]),
                         "order.created" in wh["events"]),
                    crit("Signing ON", "on", wh["signing"], wh["signing"]),
                    crit("Secret set", "whsec_…", "set" if wh["secret"] else "missing", wh["secret"])]
    elif task_id == 4:
        criteria = [crit("Retry 3+", ">=3", wh["retry_max"], wh["retry_max"] >= 3),
                    crit("Exponential backoff", "exponential", wh["retry_backoff"],
                         wh["retry_backoff"] == "exponential"),
                    crit("Idempotency-Key header", "present", _header(ws, "Idempotency-Key") or "missing",
                         _header(ws, "Idempotency-Key")),
                    crit("POST request", "POST", method, method == "POST")]
    else:
        criteria = [crit("Score 85+", "85", sc["score"], sc["score"] >= 85),
                    crit("Authenticated POST 201", "201", sim["status"],
                         method == "POST" and sim["status"] == 201),
                    crit("Webhook 2+ events https", "2+", ", ".join(wh["events"]),
                         len(wh["events"]) >= 2 and wh["url"].startswith("https://")),
                    crit("Signing + secret", "on", wh["signing"], wh["signing"] and wh["secret"]),
                    crit("Retry 3+ exponential", ">=3 exp", f"{wh['retry_max']} {wh['retry_backoff']}",
                         wh["retry_max"] >= 3 and wh["retry_backoff"] == "exponential"),
                    crit("Zero criticals", "0", len(sc["critical_failures"]),
                         not sc["critical_failures"])]
    met = sum(1 for c in criteria if c["met"])
    passed = met == len(criteria) and sc["score"] >= task["pass_score"] and not sc["critical_failures"]
    return {"task": task, "criteria": criteria, "met": met, "total_criteria": len(criteria),
            "passed": passed, "xp_awarded": task["xp"] if passed else 0,
            **sc, "simulation": sim, "webhook_test": webhook_test(ws), "label": LABEL}

def _progress(user):
    runs = SimulationRun.objects.filter(user=user, scenario__startswith="apitester-task-")
    return {int(r.scenario.rsplit("-", 1)[1]) for r in runs if r.result.get("passed")}

class ScenarioView(APIView):
    permission_classes = [IsAuthenticated]
    def get(self, request):
        return Response({"label": LABEL, "starter": STARTER, "base_url": BASE,
                         "endpoints": ENDPOINTS, "events": EVENTS, "tasks": TASKS})
class SendView(APIView):
    permission_classes = [IsAuthenticated]
    def post(self, request):
        return Response(simulate(request.data.get("workspace") or request.data or {}))
class WebhookTestView(APIView):
    permission_classes = [IsAuthenticated]
    def post(self, request):
        return Response(webhook_test(request.data.get("workspace") or request.data or {}))
class TasksView(APIView):
    permission_classes = [IsAuthenticated]
    def get(self, request):
        passed = _progress(request.user); out = []
        for t in TASKS:
            status = "passed" if t["id"] in passed else \
                "available" if t["id"] == 1 or t["id"] - 1 in passed else "locked"
            out.append({**t, "status": status})
        return Response({"label": LABEL, "tasks": out,
                         "total_xp": sum(t["xp"] for t in TASKS),
                         "xp_earned": sum(t["xp"] for t in TASKS if t["id"] in passed)})
class GradeView(APIView):
    permission_classes = [IsAuthenticated]
    def post(self, request):
        tid = int(request.data.get("task_id") or 0); ws = request.data.get("workspace") or {}
        passed = _progress(request.user)
        if tid > 1 and tid - 1 not in passed and tid not in passed:
            return Response({"detail": "Previous task not passed yet."}, status=403)
        result = grade(tid, ws)
        if result is None:
            return Response({"detail": "Unknown task."}, status=404)
        key = "apitester-" + hashlib.sha256(
            f"{request.user.id}-{tid}-{json.dumps(ws, sort_keys=True, default=str)}".encode()
        ).hexdigest()[:40]
        SimulationRun.objects.get_or_create(idempotency_key=key, defaults={
            "user": request.user, "scenario": f"apitester-task-{tid}", "inputs": ws,
            "result": {"passed": result["passed"], "score": result["score"],
                       "xp": result["xp_awarded"]}})
        return Response(result)

APITESTER_URLPATTERNS = [path("apitester/scenario/", ScenarioView.as_view()),
    path("apitester/send/", SendView.as_view()),
    path("apitester/webhook/test/", WebhookTestView.as_view()),
    path("apitester/tasks/", TasksView.as_view()),
    path("apitester/tasks/grade/", GradeView.as_view())]
