"""Scenario-attempt submit/grade endpoint (C1).

POST /api/v1/simulators/scenario-attempts/  (authenticated)
Body: {tool_id, attempt_id, mode, brief, workspace, client_score}

The server grades the submitted workspace with the tool's EXISTING engine
(no rubric logic is duplicated here); ``client_score`` is recorded for
reference only and never trusted.  A zero/weak-workspace guard runs first
so prefilled defaults can never pass.  Every attempt (pass or fail) is
saved as a SimulationRun. Same workspace resubmit is idempotent;
changed workspace after a FAIL re-grades as a new run (resubmit fix).

Payload assumptions per tool group
----------------------------------
- ``simulate(workspace)`` tools (20): brandlab, sitelab, seolab, maillab,
  whatslab, crmlab, sociallab, metalab, aiimage, promptstudio,
  promptlibrary, agentbuilder, modelconfig, apitester, aianalytics,
  crmagent, agentsecurity, capstonelab, certpath, certexam.
  Workspace is the same dict those tools' simulate views accept.
- workflowbuilder: ``execute(workspace)`` (its result carries ``score``).
- simulator (AdLab): ``engine.run_google_ads(inputs)``; workspace is the
  inputs dict, or ``{"inputs": {...}}`` which is unwrapped.
- taglab: ``taglab_engine.score_container(container, events)``; workspace
  is the container, or ``{"container": {...}, "events": [...]}``.
- prompteval: ``simulate(workspace)``; score is the better variant's
  engine ``pass_rate`` (variant_a / variant_b).
- aichat: ``simulate_chat(payload)``; workspace is
  ``{system_prompt, message, ...}`` or a chat workspace with ``messages``
  (last user message is used).  Score is the engine's
  ``prompt_quality.score``; engine criticals become critical_failures.
- Task-graded tools (no whole-workspace simulate score): the existing
  ``grade_task`` is called.  ``task_id`` may be supplied in the workspace
  or in a dict brief; otherwise it is inferred from the workspace shape:
    * ga4lab: ``answers`` keyed by task id -> average of the engine
      grades for the submitted tasks; flat ``answers``/workspace with a
      task_id -> that task; otherwise the final report task (10).
    * aicompare: stack -> 5, compared_ids -> 4, tool_id -> 1/2/3 by the
      picked tool's category (chat/image/research).
    * promptcatalogue: 3+ used templates -> 5, collection -> 4,
      ratings -> 3, 1+ used -> 2, otherwise 1.
    * agentmonitor: alerts/retry/incident_note -> 5 (capstone);
      answer keys failing_agent/failing_span/latency_agent/cost_agent
      -> tasks 1/2/3/4.
"""
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from . import (
    crmlab, engine, ga4lab_tasks, maillab, sociallab, taglab_engine,
    tool_agentbuilder, tool_agentmonitor, tool_agentsecurity,
    tool_aianalytics, tool_aichat, tool_aicompare, tool_aiimage,
    tool_apitester, tool_brandlab, tool_capstonelab, tool_certexam,
    tool_certpath, tool_crmagent, tool_metalab, tool_modelconfig,
    tool_promptcatalogue, tool_prompteval, tool_promptlibrary,
    tool_promptstudio, tool_seolab, tool_sitelab, tool_workflowbuilder,
    whatslab,
)
from .models import SimulationRun

# Tools whose engine entry point is simulate(workspace) -> dict with a score.
_SIMULATE_TOOLS = {
    "brandlab": tool_brandlab,
    "sitelab": tool_sitelab,
    "seolab": tool_seolab,
    "maillab": maillab,
    "whatslab": whatslab,
    "crmlab": crmlab,
    "sociallab": sociallab,
    "metalab": tool_metalab,
    "aiimage": tool_aiimage,
    "promptstudio": tool_promptstudio,
    "promptlibrary": tool_promptlibrary,
    "agentbuilder": tool_agentbuilder,
    "modelconfig": tool_modelconfig,
    "apitester": tool_apitester,
    "aianalytics": tool_aianalytics,
    "crmagent": tool_crmagent,
    "agentsecurity": tool_agentsecurity,
    "capstonelab": tool_capstonelab,
    "certpath": tool_certpath,
    "certexam": tool_certexam,
}

GRADED_TOOLS = frozenset(_SIMULATE_TOOLS) | {
    "simulator", "taglab", "ga4lab", "aichat", "aicompare",
    "prompteval", "promptcatalogue", "workflowbuilder", "agentmonitor",
}  # 29 tools

TEACHING_ONLY_TOOLS = {"posterteach"}

PASS_SCORES = {}
DEFAULT_PASS_SCORE = 80  # mastery threshold, all tools

# Prefilled identity/default fields never count as student work.
_EXCLUDED_KEYS = {
    "name", "business_name", "city", "category", "mode",
    "attempt_number", "label", "tool",
}
_MIN_MEANINGFUL_FIELDS = 3


def meaningful_field_count(value, _key=None):
    """Recursive count of fields that look like real submitted work."""
    if _key in _EXCLUDED_KEYS:
        return 0
    if isinstance(value, bool):
        return 1 if value else 0
    if isinstance(value, str):
        return 1 if len(value.strip()) > 2 else 0
    if isinstance(value, (int, float)):
        return 1 if value != 0 else 0
    if isinstance(value, dict):
        if not value:
            return 0
        return 1 + sum(meaningful_field_count(v, k) for k, v in value.items())
    if isinstance(value, (list, tuple)):
        if not value:
            return 0
        return 1 + sum(meaningful_field_count(v) for v in value)
    return 0


# ------------------------------------------------------------------ dispatch
def _task_id(workspace, brief):
    for source in (workspace, brief):
        if isinstance(source, dict):
            raw = source.get("task_id")
            try:
                if raw is not None:
                    return int(raw)
            except (TypeError, ValueError):
                pass
    return None


def _run_ga4lab(workspace, brief):
    answers = workspace.get("answers")
    task_id = _task_id(workspace, brief)
    if task_id is not None:
        flat = answers if isinstance(answers, dict) else workspace
        return ga4lab_tasks.grade_task(task_id, flat)
    if isinstance(answers, dict) and answers and all(
            str(k).isdigit() for k in answers):
        reports = [ga4lab_tasks.grade_task(int(k), v or {})
                   for k, v in sorted(answers.items(), key=lambda kv: int(kv[0]))]
        feedback = []
        for r in reports:
            if r.get("feedback"):
                feedback.append(f"Task {r['task_id']}: {r['feedback']}")
        return {
            "score": round(sum(r["score"] for r in reports) / len(reports), 1),
            "feedback": feedback,
            "criteria_results": [c for r in reports
                                 for c in r.get("criteria_results", [])],
        }
    flat = answers if isinstance(answers, dict) else workspace
    return ga4lab_tasks.grade_task(10, flat)


def _run_aicompare(workspace, brief):
    task_id = _task_id(workspace, brief)
    if task_id is None:
        a = workspace.get("answers") or workspace
        if isinstance(a, dict) and a.get("stack"):
            task_id = 5
        elif isinstance(a, dict) and a.get("compared_ids"):
            task_id = 4
        elif isinstance(a, dict) and a.get("tool_id"):
            category = (tool_aicompare.BY_ID.get(a["tool_id"], {})
                        .get("category"))
            task_id = {"chat": 1, "image": 2, "research": 3}.get(category, 1)
        else:
            task_id = 5
    return tool_aicompare.grade_task(task_id, workspace)


def _run_promptcatalogue(workspace, brief):
    task_id = _task_id(workspace, brief)
    if task_id is None:
        used = workspace.get("used") or []
        if len(used) >= 3:
            task_id = 5
        elif workspace.get("collection"):
            task_id = 4
        elif workspace.get("ratings"):
            task_id = 3
        elif used:
            task_id = 2
        else:
            task_id = 1
    return tool_promptcatalogue.grade_task(task_id, workspace)


def _run_agentmonitor(workspace, brief):
    task_id = _task_id(workspace, brief)
    if task_id is None:
        answers = workspace.get("answers") or {}
        if (workspace.get("alerts") or workspace.get("retry")
                or workspace.get("incident_note")):
            task_id = 5
        elif answers.get("failing_agent"):
            task_id = 1
        elif answers.get("failing_span"):
            task_id = 2
        elif answers.get("latency_agent"):
            task_id = 3
        elif answers.get("cost_agent"):
            task_id = 4
        else:
            task_id = 5
    return tool_agentmonitor.grade_task(task_id, workspace)


def _run_aichat(workspace):
    payload = dict(workspace)
    if not payload.get("message"):
        messages = payload.get("messages") or []
        user_msgs = [m for m in messages if isinstance(m, dict)
                     and m.get("role") in (None, "user")
                     and str(m.get("content") or "").strip()]
        if user_msgs:
            payload["message"] = str(user_msgs[-1].get("content") or "")
    return tool_aichat.simulate_chat(payload)


def run_engine(tool_id, workspace, brief=None):
    """Dispatch to the tool's existing engine. Returns its raw result dict."""
    if tool_id in _SIMULATE_TOOLS:
        return _SIMULATE_TOOLS[tool_id].simulate(workspace)
    if tool_id == "workflowbuilder":
        return tool_workflowbuilder.execute(workspace)
    if tool_id == "prompteval":
        return tool_prompteval.simulate(workspace)
    if tool_id == "simulator":
        inputs = workspace.get("inputs")
        return engine.run_google_ads(
            inputs if isinstance(inputs, dict) else workspace)
    if tool_id == "taglab":
        container = workspace.get("container")
        if isinstance(container, dict):
            events = workspace.get("events")
            return taglab_engine.score_container(
                container, events if isinstance(events, list) else [])
        return taglab_engine.score_container(workspace, [])
    if tool_id == "aichat":
        return _run_aichat(workspace)
    if tool_id == "ga4lab":
        return _run_ga4lab(workspace, brief)
    if tool_id == "aicompare":
        return _run_aicompare(workspace, brief)
    if tool_id == "promptcatalogue":
        return _run_promptcatalogue(workspace, brief)
    if tool_id == "agentmonitor":
        return _run_agentmonitor(workspace, brief)
    raise ValueError(f"No engine dispatch for tool_id {tool_id!r}")


# ---------------------------------------------------------------- extraction
def _num(value):
    if isinstance(value, bool):
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def extract_score(result):
    """Best-effort score (0-100) from an engine result dict, or None."""
    if not isinstance(result, dict):
        return _num(result)
    for key in ("quality_score", "score", "overall_score",
                "mastery_score", "readiness_score"):
        value = _num(result.get(key))
        if value is not None:
            return max(0.0, min(100.0, value))
    assessment = result.get("assessment")
    if isinstance(assessment, dict):
        for key in ("quality_score", "overall_score", "score", "overall"):
            value = _num(assessment.get(key))
            if value is not None:
                return max(0.0, min(100.0, value))
    rubric = result.get("rubric")
    if isinstance(rubric, dict):
        value = _num(rubric.get("total"))
        if value is not None:
            return max(0.0, min(100.0, value))
    quality = result.get("prompt_quality")
    if isinstance(quality, dict):
        value = _num(quality.get("score"))
        if value is not None:
            return max(0.0, min(100.0, value))
    # prompteval: better variant's pass rate
    rates = []
    for key in ("variant_a", "variant_b"):
        variant = result.get(key)
        if isinstance(variant, dict):
            value = _num(variant.get("pass_rate"))
            if value is not None:
                rates.append(value)
    if rates:
        return max(0.0, min(100.0, max(rates)))
    value = _num(result.get("total"))
    if value is not None:
        return max(0.0, min(100.0, value))
    return None


def _as_text(item):
    if isinstance(item, str):
        return item.strip()
    if isinstance(item, dict):
        for key in ("detail", "label", "fix", "feedback", "hint", "code",
                    "message"):
            if item.get(key):
                return str(item[key]).strip()
    return ""


def extract_feedback(result):
    feedback = []
    if not isinstance(result, dict):
        return feedback
    for key in ("feedback", "improvement_suggestions", "mistakes",
                "warnings", "tips"):
        raw = result.get(key)
        if isinstance(raw, str) and raw.strip():
            feedback.append(raw.strip())
        elif isinstance(raw, list):
            feedback.extend(t for t in (_as_text(i) for i in raw) if t)
    for key in ("criteria", "criteria_results", "checks"):
        raw = result.get(key)
        if isinstance(raw, list):
            for item in raw:
                if isinstance(item, dict) and not (
                        item.get("met") or item.get("passed")):
                    label = item.get("label") or item.get("criterion") or ""
                    hint = (item.get("hint") or item.get("fix")
                            or item.get("feedback") or "")
                    text = ": ".join(p for p in (str(label).strip(),
                                                 str(hint).strip()) if p)
                    if text:
                        feedback.append(text)
    quality = result.get("prompt_quality")
    if isinstance(quality, dict) and isinstance(quality.get("tips"), list):
        feedback.extend(str(t) for t in quality["tips"] if t)
    if not feedback and result.get("verdict"):
        feedback.append(str(result["verdict"]))
    # De-duplicate, keep order, cap length.
    seen, out = set(), []
    for text in feedback:
        if text not in seen:
            seen.add(text)
            out.append(text)
    return out[:10]


def extract_critical_failures(result):
    failures = []
    if not isinstance(result, dict):
        return failures
    for key in ("critical_failures", "criticals", "critical_failure_details"):
        raw = result.get(key)
        if isinstance(raw, list):
            failures.extend(t for t in (_as_text(i) for i in raw) if t)
        elif isinstance(raw, str) and raw.strip():
            failures.append(raw.strip())
        if failures:
            break
    seen, out = set(), []
    for text in failures:
        if text not in seen:
            seen.add(text)
            out.append(text)
    return out[:10]


def _clean_score(score):
    score = round(float(score), 1)
    return int(score) if score == int(score) else score


# --------------------------------------------------------------------- view
class ScenarioAttemptView(APIView):
    """Grade one scenario attempt with the tool's existing engine and save it."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        data = request.data if isinstance(request.data, dict) else {}
        tool_id = str(data.get("tool_id") or "").strip()
        attempt_id = str(data.get("attempt_id") or "").strip()
        if tool_id in TEACHING_ONLY_TOOLS:
            return Response(
                {"detail": f"{tool_id} is teaching-only; there is no "
                           "grading for this module."}, status=400)
        if tool_id not in GRADED_TOOLS:
            return Response({"detail": f"Unknown tool_id: {tool_id!r}."},
                            status=400)
        if not attempt_id:
            return Response({"detail": "attempt_id is required."}, status=400)

        idempotency_key = f"scenario-attempt:{request.user.id}:{attempt_id}"
        existing = SimulationRun.objects.filter(
            idempotency_key=idempotency_key).order_by("-created_at").first()
        # Also check regraded runs for this attempt.
        if existing is None:
            existing = SimulationRun.objects.filter(
                idempotency_key__startswith=idempotency_key + ":regrade:").order_by("-created_at").first()
        resubmitted = False
        if existing is not None:
            same_workspace = (existing.inputs or {}).get("workspace") == data.get("workspace")
            if same_workspace or (existing.result or {}).get("passed"):
                payload = dict(existing.result or {})
                payload["duplicate"] = True
                return Response(payload)
            # Failed attempt + changed work: re-grade, never return old fail.
            resubmitted = True
            import hashlib, json as _json
            digest = hashlib.sha256(_json.dumps(
                data.get("workspace"), sort_keys=True, default=str).encode()).hexdigest()[:16]
            idempotency_key = f"{idempotency_key}:regrade:{digest}"
            prior = SimulationRun.objects.filter(idempotency_key=idempotency_key).first()
            if prior is not None:
                payload = dict(prior.result or {})
                payload["duplicate"] = True
                return Response(payload)

        mode = data.get("mode")
        brief = data.get("brief")
        workspace = data.get("workspace")
        pass_score = PASS_SCORES.get(tool_id, DEFAULT_PASS_SCORE)

        if (not isinstance(workspace, dict) or not workspace
                or meaningful_field_count(workspace) < _MIN_MEANINGFUL_FIELDS):
            score, passed, graded_by = 0, False, "workspace-check"
            feedback = ["No / too little work submitted — complete the "
                        "scenario in the tool, then submit again."]
            critical_failures = []
        else:
            try:
                result = run_engine(tool_id, workspace, brief)
                raw_score = extract_score(result)
                if raw_score is None:
                    raise ValueError("engine result carried no score")
                score = _clean_score(raw_score)
                critical_failures = extract_critical_failures(result)
                passed = score >= pass_score and not critical_failures
                feedback = extract_feedback(result)
                if not feedback:
                    feedback = [
                        "Passed — good work." if passed else
                        f"Score {score}/100 — below the {pass_score} pass "
                        "mark. Improve the workspace and retry."]
                graded_by = "engine"
            except Exception as exc:  # never 500 for a bad workspace shape
                score, passed, graded_by = 0, False, "workspace-check"
                feedback = [f"Grading engine could not read workspace: {exc}"]
                critical_failures = []

        payload = {
            "attempt_id": attempt_id,
            "tool_id": tool_id,
            "score": score,
            "passed": passed,
            "pass_score": pass_score,
            "feedback": feedback,
            "critical_failures": critical_failures,
            "saved": True,
            "graded_by": graded_by,
            "duplicate": False,
            "resubmitted": resubmitted,
        }
        run, created = SimulationRun.objects.get_or_create(
            idempotency_key=idempotency_key,
            defaults={
                "user": request.user,
                "scenario": f"scenario-attempt-{tool_id}",
                "inputs": {"tool_id": tool_id, "mode": mode, "brief": brief,
                           "workspace": workspace,
                           "client_score": data.get("client_score")},
                "result": payload,
            })
        if not created:  # concurrent duplicate won the race
            payload = dict(run.result or {})
            payload["duplicate"] = True
        return Response(payload)
