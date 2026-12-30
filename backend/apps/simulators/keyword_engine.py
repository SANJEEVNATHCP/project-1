import uuid
from django.db import transaction
from rest_framework.exceptions import PermissionDenied, ValidationError

from apps.simulators.models import SimulatorSession
from apps.simulators.services import GoogleAdsSimulatorService
from apps.students.models import PracticeBrand

VAGUE_SINGLE_WORDS = {"coffee", "shoes", "gym", "cafe", "course", "marketing", "food", "shop", "salon"}
IRRELEVANT_TOKENS = {"free", "jobs", "career", "salary", "pdf", "crack", "torrent", "diy"}

SEEDED_SUGGESTIONS = [
    {"text": "best filter coffee near me", "match_type": "phrase", "theme": "Local Intent"},
    {"text": "specialty coffee shop indiranagar", "match_type": "exact", "theme": "Brand & Location"},
    {"text": "fresh roasted coffee beans online", "match_type": "phrase", "theme": "Product"},
    {"text": "quiet coworking cafe with wifi", "match_type": "broad", "theme": "Study & Work"},
    {"text": "evening fitness classes near me", "match_type": "phrase", "theme": "Local Intent"},
    {"text": "personal trainer trial session", "match_type": "exact", "theme": "High Intent"},
]


class KeywordAdGroupService:
    @staticmethod
    def _ensure_session_owner(student, session_id: str | None = None) -> SimulatorSession:
        session = GoogleAdsSimulatorService._get_or_create_session(student)
        if session_id and str(session.id) != str(session_id):
            other = SimulatorSession.objects.filter(id=session_id).first()
            if other and other.module_progress.enrollment.student_id != student.id:
                raise PermissionDenied("You do not have permission to access this simulator session.")
        return session

    @staticmethod
    def _normalize_ad_groups(state: dict) -> list[dict]:
        groups = state.get("ad_groups", [])
        normalized = []
        for idx, ag in enumerate(groups):
            g_id = ag.get("id") or f"ag-{idx + 1}"
            kws = []
            for k_idx, kw in enumerate(ag.get("keywords", [])):
                kws.append(
                    {
                        "id": kw.get("id") or f"kw-{idx + 1}-{k_idx + 1}",
                        "text": str(kw.get("text", "")).strip(),
                        "match_type": kw.get("match_type", "phrase"),
                        "estimated_bid": kw.get("estimated_bid"),
                        "relevance_status": kw.get("relevance_status", "good"),
                    }
                )
            normalized.append(
                {
                    "id": g_id,
                    "name": ag.get("name", f"Ad Group {idx + 1}"),
                    "target_theme": ag.get("target_theme", ""),
                    "related_product_or_service": ag.get("related_product_or_service", ""),
                    "max_cpc_bid": ag.get("max_cpc_bid"),
                    "associated_rsa_index": ag.get("associated_rsa_index", 0),
                    "keywords": kws,
                }
            )
        return normalized

    @staticmethod
    def evaluate_keyword_quality(state: dict, target_group: dict, kw_text: str) -> dict:
        recommendations: list[str] = []
        cleaned = kw_text.strip().lower()
        tokens = [t for t in cleaned.split() if t]

        # 1. Duplicate within same ad group
        existing_in_group = [k["text"].strip().lower() for k in target_group.get("keywords", [])]
        if existing_in_group.count(cleaned) > 1:
            recommendations.append("Duplicate keyword inside this ad group. Remove duplicates to avoid clutter.")

        # 2. Repeated across other ad groups
        for ag in state.get("ad_groups", []):
            if ag.get("id") == target_group.get("id"):
                continue
            other_kws = [k["text"].strip().lower() for k in ag.get("keywords", [])]
            if cleaned in other_kws:
                recommendations.append(
                    f"Keyword '{kw_text}' is repeated in ad group '{ag.get('name')}'. Keep ad groups tightly themed."
                )

        # 3. Very broad / vague terms
        if len(tokens) == 1 or cleaned in VAGUE_SINGLE_WORDS:
            recommendations.append(
                f"'{kw_text}' is very broad/vague. Consider a 3+ word long-tail keyword with clearer buying intent."
            )

        # 4. Irrelevant / freebie intent
        hit_irrelevant = [t for t in tokens if t in IRRELEVANT_TOKENS]
        if hit_irrelevant:
            recommendations.append(
                f"Contains low-intent term ({', '.join(hit_irrelevant)}). Consider excluding via negative keywords."
            )

        # 5. Keyword-to-ad relevance
        rsas = state.get("responsive_search_ads", [])
        ad_corpus = " ".join(
            " ".join(r.get("headlines", [])) + " " + " ".join(r.get("descriptions", []))
            for r in rsas
            if isinstance(r, dict)
        ).lower()
        if ad_corpus.strip() and not any(t in ad_corpus for t in tokens if len(t) > 2):
            recommendations.append(
                "Low keyword-to-ad relevance: include this keyword or theme in your Responsive Search Ad headlines."
            )

        # 6. Keyword-to-landing-page relevance
        lp = str(state.get("landing_page_url", "")).lower()
        theme = str(target_group.get("target_theme", "")).lower()
        product = str(target_group.get("related_product_or_service", "")).lower()
        context_corpus = f"{lp} {theme} {product}".strip()
        if context_corpus and not any(t in context_corpus for t in tokens if len(t) > 2):
            recommendations.append(
                "Check keyword-to-landing-page relevance: ensure your landing page or ad group theme clearly matches this term."
            )

        status = "needs_review" if recommendations else "good"
        return {"relevance_status": status, "recommendations": recommendations}

    @staticmethod
    def _assignment_progress(state: dict) -> dict:
        groups = state.get("ad_groups", [])
        negatives = state.get("negative_keywords", [])
        group_progress = []
        for idx, ag in enumerate(groups, start=1):
            count = len(ag.get("keywords", []))
            group_progress.append(
                {
                    "id": ag["id"],
                    "name": ag["name"],
                    "keyword_count": count,
                    "target_min": 8,
                    "target_max": 10,
                    "label": f"Ad group {idx}: {count}/10 keywords",
                    "meets_requirement": 8 <= count <= 10,
                }
            )
        return {
            "ad_groups_count": len(groups),
            "target_ad_groups": 3,
            "negative_keywords_count": len(negatives),
            "target_negative_keywords": 10,
            "group_progress": group_progress,
        }

    @staticmethod
    def get_state_summary(student, session_id: str | None = None) -> dict:
        session = KeywordAdGroupService._ensure_session_owner(student, session_id)
        state = dict(session.input_state_json or {})
        state["ad_groups"] = KeywordAdGroupService._normalize_ad_groups(state)
        session.input_state_json = state
        session.save(update_fields=["input_state_json", "updated_at"])
        return {
            "session_id": str(session.id),
            "ad_groups": state["ad_groups"],
            "negative_keywords": state.get("negative_keywords", []),
            "assignment_progress": KeywordAdGroupService._assignment_progress(state),
        }

    @staticmethod
    @transaction.atomic
    def create_ad_group(student, data: dict) -> dict:
        session = KeywordAdGroupService._ensure_session_owner(student)
        name = str(data.get("name", "")).strip()
        if not name:
            raise ValidationError({"name": ["Ad group name is required."]})

        state = dict(session.input_state_json or {})
        groups = KeywordAdGroupService._normalize_ad_groups(state)
        new_group = {
            "id": f"ag-{uuid.uuid4().hex[:8]}",
            "name": name,
            "target_theme": str(data.get("target_theme", "")).strip(),
            "related_product_or_service": str(data.get("related_product_or_service", "")).strip(),
            "max_cpc_bid": data.get("max_cpc_bid"),
            "associated_rsa_index": int(data.get("associated_rsa_index", 0)),
            "keywords": [],
        }
        groups.append(new_group)
        state["ad_groups"] = groups
        session.input_state_json = state
        session.save(update_fields=["input_state_json", "updated_at"])
        return {"ad_group": new_group, "assignment_progress": KeywordAdGroupService._assignment_progress(state)}

    @staticmethod
    @transaction.atomic
    def update_ad_group(student, group_id: str, data: dict) -> dict:
        session = KeywordAdGroupService._ensure_session_owner(student)
        state = dict(session.input_state_json or {})
        groups = KeywordAdGroupService._normalize_ad_groups(state)
        target = next((g for g in groups if g["id"] == group_id), None)
        if target is None:
            raise ValidationError({"ad_group": ["Ad group not found."]})

        for field in ("name", "target_theme", "related_product_or_service", "max_cpc_bid", "associated_rsa_index"):
            if field in data:
                target[field] = data[field]
        if not str(target.get("name", "")).strip():
            raise ValidationError({"name": ["Ad group name cannot be empty."]})

        state["ad_groups"] = groups
        session.input_state_json = state
        session.save(update_fields=["input_state_json", "updated_at"])
        return {"ad_group": target, "assignment_progress": KeywordAdGroupService._assignment_progress(state)}

    @staticmethod
    @transaction.atomic
    def delete_ad_group(student, group_id: str) -> dict:
        session = KeywordAdGroupService._ensure_session_owner(student)
        state = dict(session.input_state_json or {})
        groups = KeywordAdGroupService._normalize_ad_groups(state)
        filtered = [g for g in groups if g["id"] != group_id]
        if len(filtered) == len(groups):
            raise ValidationError({"ad_group": ["Ad group not found."]})
        state["ad_groups"] = filtered
        session.input_state_json = state
        session.save(update_fields=["input_state_json", "updated_at"])
        return {"assignment_progress": KeywordAdGroupService._assignment_progress(state)}

    @staticmethod
    @transaction.atomic
    def add_keyword(student, group_id: str, data: dict) -> dict:
        session = KeywordAdGroupService._ensure_session_owner(student)
        text = str(data.get("text", "")).strip()
        match_type = str(data.get("match_type", "phrase")).lower()
        if not text:
            raise ValidationError({"text": ["Keyword text cannot be empty."]})
        if match_type not in ("broad", "phrase", "exact"):
            raise ValidationError({"match_type": ["Match type must be broad, phrase, or exact."]})

        state = dict(session.input_state_json or {})
        groups = KeywordAdGroupService._normalize_ad_groups(state)
        target = next((g for g in groups if g["id"] == group_id), None)
        if target is None:
            raise ValidationError({"ad_group": ["Ad group not found."]})

        new_kw = {
            "id": f"kw-{uuid.uuid4().hex[:8]}",
            "text": text,
            "match_type": match_type,
            "estimated_bid": data.get("estimated_bid"),
            "relevance_status": "good",
        }
        target["keywords"].append(new_kw)
        quality = KeywordAdGroupService.evaluate_keyword_quality(state, target, text)
        new_kw["relevance_status"] = quality["relevance_status"]

        state["ad_groups"] = groups
        session.input_state_json = state
        session.save(update_fields=["input_state_json", "updated_at"])
        return {
            "keyword": new_kw,
            "quality_check": quality,
            "assignment_progress": KeywordAdGroupService._assignment_progress(state),
        }

    @staticmethod
    @transaction.atomic
    def delete_keyword(student, group_id: str, keyword_id: str) -> dict:
        session = KeywordAdGroupService._ensure_session_owner(student)
        state = dict(session.input_state_json or {})
        groups = KeywordAdGroupService._normalize_ad_groups(state)
        target = next((g for g in groups if g["id"] == group_id), None)
        if target is None:
            raise ValidationError({"ad_group": ["Ad group not found."]})
        target["keywords"] = [k for k in target["keywords"] if k["id"] != keyword_id]
        state["ad_groups"] = groups
        session.input_state_json = state
        session.save(update_fields=["input_state_json", "updated_at"])
        return {"assignment_progress": KeywordAdGroupService._assignment_progress(state)}

    @staticmethod
    @transaction.atomic
    def add_negative_keyword(student, text: str) -> dict:
        cleaned = text.strip()
        if not cleaned:
            raise ValidationError({"text": ["Negative keyword cannot be empty."]})
        session = KeywordAdGroupService._ensure_session_owner(student)
        state = dict(session.input_state_json or {})
        negatives = list(state.get("negative_keywords", []))
        if cleaned.lower() not in [str(n).lower() for n in negatives]:
            negatives.append(cleaned)
        state["negative_keywords"] = negatives
        session.input_state_json = state
        session.save(update_fields=["input_state_json", "updated_at"])
        return {
            "negative_keywords": negatives,
            "assignment_progress": KeywordAdGroupService._assignment_progress(state),
        }

    @staticmethod
    @transaction.atomic
    def remove_negative_keyword(student, text: str) -> dict:
        session = KeywordAdGroupService._ensure_session_owner(student)
        state = dict(session.input_state_json or {})
        negatives = [n for n in state.get("negative_keywords", []) if str(n).lower() != text.strip().lower()]
        state["negative_keywords"] = negatives
        session.input_state_json = state
        session.save(update_fields=["input_state_json", "updated_at"])
        return {
            "negative_keywords": negatives,
            "assignment_progress": KeywordAdGroupService._assignment_progress(state),
        }

    @staticmethod
    def get_suggestions(student) -> list[dict]:
        brand = PracticeBrand.objects.filter(student=student).first()
        if brand and brand.product_or_service:
            product = brand.product_or_service.split(",")[0].strip()[:40]
            loc = (brand.target_location or brand.location or "near me").split(",")[0].strip()
            return [
                {"text": f"{product} {loc}".lower(), "match_type": "phrase", "theme": "Brand & Location"},
                {"text": f"best {product}".lower(), "match_type": "exact", "theme": "High Intent"},
                {"text": f"book {product} online".lower(), "match_type": "phrase", "theme": "Conversion"},
                *SEEDED_SUGGESTIONS[:3],
            ]
        return SEEDED_SUGGESTIONS

    @staticmethod
    def simulate_search_terms(student) -> dict:
        session = KeywordAdGroupService._ensure_session_owner(student)
        state = dict(session.input_state_json or {})
        groups = KeywordAdGroupService._normalize_ad_groups(state)
        negatives = [str(n).strip().lower() for n in state.get("negative_keywords", []) if str(n).strip()]

        brand = PracticeBrand.objects.filter(student=student).first()
        brand_kw = (brand.product_or_service.split(",")[0].strip().lower() if brand and brand.product_or_service else "filter coffee")

        # Deterministic fictional search terms
        fictional_queries = [
            f"best {brand_kw} near me",
            f"buy {brand_kw} online",
            f"free {brand_kw} sample pdf",
            f"{brand_kw} jobs and salary",
            f"affordable {brand_kw} booking",
        ]
        # Also include up to 2 terms directly derived from student's own keywords
        for ag in groups:
            for kw in ag["keywords"][:1]:
                q = f"{kw['text']} review"
                if q not in fictional_queries:
                    fictional_queries.append(q)

        rows = []
        for query in fictional_queries:
            q_lower = query.lower()
            excluded_by = next((neg for neg in negatives if neg in q_lower), None)
            if excluded_by:
                rows.append(
                    {
                        "search_term": query,
                        "ad_group": None,
                        "matched_keyword": None,
                        "match_outcome": "excluded",
                        "excluded": True,
                        "explanation": f"Blocked by negative keyword '-{excluded_by}', saving wasted ad spend.",
                    }
                )
                continue

            matched_group = None
            matched_kw = None
            for ag in groups:
                for kw in ag["keywords"]:
                    kw_l = kw["text"].lower()
                    mt = kw["match_type"]
                    if mt == "exact" and q_lower == kw_l:
                        matched_group, matched_kw = ag["name"], kw
                        break
                    if mt == "phrase" and kw_l in q_lower:
                        matched_group, matched_kw = ag["name"], kw
                        break
                    if mt == "broad" and any(w in q_lower for w in kw_l.split() if len(w) > 3):
                        matched_group, matched_kw = ag["name"], kw
                        break
                if matched_kw:
                    break

            if matched_kw:
                rows.append(
                    {
                        "search_term": query,
                        "ad_group": matched_group,
                        "matched_keyword": matched_kw["text"],
                        "match_outcome": f"matched ({matched_kw['match_type']})",
                        "excluded": False,
                        "explanation": f"Triggered by {matched_kw['match_type']} match keyword '{matched_kw['text']}'.",
                    }
                )
            else:
                rows.append(
                    {
                        "search_term": query,
                        "ad_group": None,
                        "matched_keyword": None,
                        "match_outcome": "unmatched",
                        "excluded": False,
                        "explanation": "Did not match any active keyword in your ad groups.",
                    }
                )

        return {
            "is_simulated": True,
            "disclaimer": "Deterministic educational search-term simulation. Live Google Ads matching behavior can vary.",
            "search_terms": rows,
        }

    @staticmethod
    def simulate_keyword_performance(student) -> dict:
        session = KeywordAdGroupService._ensure_session_owner(student)
        state = dict(session.input_state_json or {})
        groups = KeywordAdGroupService._normalize_ad_groups(state)
        daily_budget = float(state.get("daily_budget") or 500)

        rows = []
        for ag in groups:
            for idx, kw in enumerate(ag["keywords"]):
                mt = kw["match_type"]
                base_imp = 1200 if mt == "broad" else (750 if mt == "phrase" else 420)
                ctr = 2.4 if mt == "broad" else (4.1 if mt == "phrase" else 6.2)
                clicks = max(1, int(round(base_imp * (ctr / 100))))
                avg_cpc = round(min(daily_budget * 0.1, 14.0 if mt == "broad" else (16.5 if mt == "phrase" else 19.0)), 2)
                cost = round(clicks * avg_cpc, 2)
                cvr = 0.02 if mt == "broad" else (0.045 if mt == "phrase" else 0.075)
                conversions = round(clicks * cvr, 1)
                rows.append(
                    {
                        "ad_group": ag["name"],
                        "keyword": kw["text"],
                        "match_type": mt,
                        "impressions": base_imp + (idx * 35),
                        "clicks": clicks,
                        "ctr_percent": ctr,
                        "avg_cpc": avg_cpc,
                        "cost": cost,
                        "conversions": conversions,
                    }
                )
        return {
            "is_simulated": True,
            "disclaimer": "All keyword metrics are deterministic educational estimates.",
            "rows": rows,
        }
