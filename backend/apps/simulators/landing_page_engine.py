from decimal import Decimal
from urllib.parse import urlparse
from django.db import transaction
from rest_framework.exceptions import PermissionDenied, ValidationError

from apps.simulators.keyword_engine import KeywordAdGroupService
from apps.simulators.models import LandingPageAudit, SimulatorSession

RUBRIC_CRITERIA = [
    {"id": "message_relevance", "label": "Message Relevance", "weight": 25},
    {"id": "headline_value_prop", "label": "Headline & Value Proposition", "weight": 20},
    {"id": "call_to_action", "label": "Call to Action (CTA)", "weight": 20},
    {"id": "trust", "label": "Trust & Credibility", "weight": 15},
    {"id": "form_experience", "label": "Form Experience", "weight": 10},
    {"id": "mobile_experience", "label": "Mobile Experience", "weight": 10},
]

CONVERSION_EVENT_GUIDE = {
    "form_submission": {
        "label": "Form Submission",
        "best_for": ["leads", "brand_awareness"],
        "meaning": "A visitor completes and submits a lead or inquiry form.",
    },
    "purchase": {
        "label": "Purchase",
        "best_for": ["sales"],
        "meaning": "A visitor completes a checkout or paid order confirmation.",
    },
    "booking_request": {
        "label": "Booking Request",
        "best_for": ["leads", "sales"],
        "meaning": "A visitor schedules a consultation, demo, or appointment.",
    },
    "qualified_lead": {
        "label": "Qualified Lead",
        "best_for": ["leads"],
        "meaning": "A submitted lead passes qualification criteria (e.g., budget or service fit).",
    },
    "phone_call_click": {
        "label": "Phone / WhatsApp Click",
        "best_for": ["leads", "website_traffic"],
        "meaning": "A visitor clicks a trackable call or messaging button with clear intent.",
    },
}

UNSUPPORTED_CLAIMS = ("#1", "number 1", "100% guaranteed", "best in the world", "miracle", "instant results")
FREE_OFFER_TERMS = ("free consultation", "free trial", "free demo", "free quote", "free audit", "free sample")
PAID_ONLY_TERMS = ("buy now", "paid plan", "starting at", "pricing", "₹", "$", "subscription fee")


def _extract_headline_text(item) -> str:
    if isinstance(item, dict):
        return str(item.get("text", "")).strip()
    return str(item).strip()


def _is_valid_url(url: str) -> bool:
    if not url:
        return False
    parsed = urlparse(url.strip())
    return parsed.scheme in ("http", "https") and bool(parsed.netloc)


class LandingPageEvaluationService:
    @staticmethod
    def validate_payload(data: dict) -> dict[str, str]:
        errors: dict[str, str] = {}
        url = str(data.get("landing_page_url", "")).strip()
        if not _is_valid_url(url):
            errors["landing_page_url"] = "Provide a valid landing-page URL starting with http:// or https://."

        headline = str(data.get("page_headline", "")).strip()
        if not headline:
            errors["page_headline"] = "Page headline is required for evaluation."

        main_cta = str(data.get("main_cta", "")).strip()
        if not main_cta:
            errors["main_cta"] = "Main Call-to-Action (CTA) text is required."

        conv_event = str(data.get("conversion_event", "")).strip()
        if conv_event and conv_event not in CONVERSION_EVENT_GUIDE:
            errors["conversion_event"] = "Select a valid educational conversion event."

        return errors

    @staticmethod
    def _analyze_campaign_message_match(state: dict, data: dict) -> dict:
        objective = str(state.get("objective", "")).strip().lower()
        campaign_url = str(state.get("landing_page_url", "")).strip()
        page_url = str(data.get("landing_page_url", "")).strip()

        ad_headlines: list[str] = []
        ad_descriptions: list[str] = []
        for rsa in state.get("responsive_search_ads", []):
            ad_headlines.extend(_extract_headline_text(h) for h in rsa.get("headlines", []) if _extract_headline_text(h))
            ad_descriptions.extend(str(d).strip() for d in rsa.get("descriptions", []) if str(d).strip())

        keywords: list[str] = []
        for ag in state.get("ad_groups", []):
            for kw in ag.get("keywords", []):
                txt = str(kw.get("text", "")).strip()
                if txt:
                    keywords.append(txt)

        ad_text = " ".join(ad_headlines + ad_descriptions).lower()
        lp_text = " ".join(
            [
                str(data.get("page_headline", "")),
                str(data.get("supporting_description", "")),
                str(data.get("product_service_details", "")),
                str(data.get("main_cta", "")),
            ]
        ).lower()

        mismatches: list[dict] = []

        # 1. Free promise in ad vs paid-only landing page
        ad_promises_free = any(term in ad_text for term in FREE_OFFER_TERMS) or "free" in ad_text
        lp_mentions_free = "free" in lp_text
        lp_mentions_paid = any(term in lp_text for term in PAID_ONLY_TERMS)
        if ad_promises_free and not lp_mentions_free:
            mismatches.append(
                {
                    "type": "offer_mismatch",
                    "severity": "critical",
                    "message": (
                        "Message-match warning: Your ad mentions a free offer, but your landing page does not "
                        "mention 'free'" + (" and promotes paid pricing." if lp_mentions_paid else ".")
                    ),
                }
            )

        # 2. Keyword reflection on landing page
        kw_tokens = {w for k in keywords for w in k.lower().split() if len(w) > 2}
        matched_tokens = [t for t in sorted(kw_tokens) if t in lp_text]
        missing_tokens = [t for t in sorted(kw_tokens) if t not in lp_text]
        if kw_tokens and len(matched_tokens) == 0:
            mismatches.append(
                {
                    "type": "keyword_mismatch",
                    "severity": "high",
                    "message": "None of your campaign keywords appear in the landing-page headline, description, or product details.",
                }
            )

        # 3. Objective vs CTA consistency
        cta_lower = str(data.get("main_cta", "")).lower()
        if objective == "leads" and not any(w in cta_lower for w in ("book", "quote", "form", "contact", "demo", "consult", "get", "start", "call", "request")):
            mismatches.append(
                {
                    "type": "cta_objective_mismatch",
                    "severity": "high",
                    "message": "Campaign objective is 'leads', but the main CTA does not clearly invite a lead inquiry or booking.",
                }
            )
        elif objective == "sales" and not any(w in cta_lower for w in ("buy", "shop", "order", "purchase", "checkout", "subscribe", "get")):
            mismatches.append(
                {
                    "type": "cta_objective_mismatch",
                    "severity": "high",
                    "message": "Campaign objective is 'sales', but the main CTA does not clearly invite a purchase.",
                }
            )

        # 4. URL mismatch
        if campaign_url and page_url and campaign_url.rstrip("/").lower() != page_url.rstrip("/").lower():
            mismatches.append(
                {
                    "type": "url_mismatch",
                    "severity": "medium",
                    "message": f"Audited URL ({page_url}) differs from your campaign Final URL ({campaign_url}).",
                }
            )

        return {
            "campaign_objective": objective or "not_configured",
            "keywords_checked": keywords,
            "matched_keyword_terms": matched_tokens,
            "missing_keyword_terms": missing_tokens[:8],
            "ad_headlines_checked": ad_headlines[:5],
            "mismatches": mismatches,
            "is_aligned": len(mismatches) == 0,
        }

    @staticmethod
    def evaluate(student, data: dict) -> dict:
        session = KeywordAdGroupService._ensure_session_owner(student)
        state = dict(session.input_state_json or {})

        page_headline = str(data.get("page_headline", "")).strip()
        supporting_desc = str(data.get("supporting_description", "")).strip()
        product_details = str(data.get("product_service_details", "")).strip()
        main_cta = str(data.get("main_cta", "")).strip()
        form_fields = data.get("form_fields") or []
        trust_elements = data.get("trust_elements") or []
        mobile = data.get("mobile_usability") or {}
        self_assess = data.get("self_assessment") or {}
        conv_event = str(data.get("conversion_event", "")).strip()

        message_match = LandingPageEvaluationService._analyze_campaign_message_match(state, data)

        # --- Criterion 1: Message Relevance (25) ---
        msg_score = 25
        if any(m["type"] == "offer_mismatch" for m in message_match["mismatches"]):
            msg_score -= 15
        if any(m["type"] == "keyword_mismatch" for m in message_match["mismatches"]):
            msg_score -= 8
        if not product_details:
            msg_score -= 5
        if self_assess.get("offer_is_clear") is False:
            msg_score -= 4
        msg_score = max(0, msg_score)

        # --- Criterion 2: Headline & Value Proposition (20) ---
        hl_score = 20
        if len(page_headline) < 10:
            hl_score -= 8
        if not supporting_desc:
            hl_score -= 6
        if self_assess.get("main_benefit_clear") is False:
            hl_score -= 5
        if self_assess.get("explains_why_offer_matters") is False:
            hl_score -= 4
        hl_score = max(0, hl_score)

        # --- Criterion 3: Call to Action (20) ---
        cta_score = 20
        if not main_cta:
            cta_score = 0
        else:
            if any(m["type"] == "cta_objective_mismatch" for m in message_match["mismatches"]):
                cta_score -= 8
            if self_assess.get("cta_visible_above_fold") is False:
                cta_score -= 6
            if len(main_cta) < 4:
                cta_score -= 4
        cta_score = max(0, cta_score)

        # --- Criterion 4: Trust (15) ---
        trust_score = 15
        if len(trust_elements) == 0:
            trust_score -= 10
        elif len(trust_elements) == 1:
            trust_score -= 5
        if self_assess.get("contact_details_visible") is False:
            trust_score -= 4
        full_lp = f"{page_headline} {supporting_desc} {product_details}".lower()
        has_unsupported_claim = any(c in full_lp for c in UNSUPPORTED_CLAIMS)
        if has_unsupported_claim:
            trust_score -= 4
        trust_score = max(0, trust_score)

        # --- Criterion 5: Form Experience (10) ---
        form_score = 10
        if isinstance(form_fields, list):
            if len(form_fields) > 7:
                form_score -= 5
            elif len(form_fields) == 0 and conv_event in ("form_submission", "booking_request", "qualified_lead"):
                form_score -= 4
        if self_assess.get("form_purpose_clear") is False:
            form_score -= 3
        if self_assess.get("next_step_explained") is False:
            form_score -= 3
        form_score = max(0, form_score)

        # --- Criterion 6: Mobile Experience (10) ---
        mobile_score = 10
        if mobile.get("is_readable_small_screen") is False:
            mobile_score -= 4
        if mobile.get("important_actions_accessible") is False:
            mobile_score -= 4
        if mobile.get("content_organized_clearly") is False:
            mobile_score -= 3
        mobile_score = max(0, mobile_score)

        criteria_results = [
            {
                "criterion": "message_relevance",
                "label": "Message Relevance",
                "weight": 25,
                "score": msg_score,
                "student_response": {
                    "offer_is_clear": self_assess.get("offer_is_clear", True),
                    "product_service_details_provided": bool(product_details),
                },
                "feedback": (
                    "Landing page aligns well with your ad and keywords."
                    if msg_score >= 20
                    else "Improve alignment between ad promises, keywords, and landing-page copy."
                ),
                "improvement_recommendation": (
                    "Mirror your primary ad headline and top keywords in the page headline and first paragraph."
                    if msg_score < 25
                    else "Maintain message consistency as you test new ads."
                ),
            },
            {
                "criterion": "headline_value_prop",
                "label": "Headline & Value Proposition",
                "weight": 20,
                "score": hl_score,
                "student_response": {
                    "page_headline": page_headline,
                    "main_benefit_clear": self_assess.get("main_benefit_clear", True),
                },
                "feedback": (
                    "Headline and supporting description clearly communicate the value proposition."
                    if hl_score >= 16
                    else "Strengthen the headline and supporting description to clarify why the offer matters."
                ),
                "improvement_recommendation": (
                    "Add a concise sub-headline explaining the specific customer outcome."
                    if hl_score < 20
                    else "Keep the benefit statement concise and scannable."
                ),
            },
            {
                "criterion": "call_to_action",
                "label": "Call to Action (CTA)",
                "weight": 20,
                "score": cta_score,
                "student_response": {
                    "main_cta": main_cta,
                    "cta_visible_above_fold": self_assess.get("cta_visible_above_fold", True),
                },
                "feedback": (
                    "CTA is clear, visible, and aligned with the campaign objective."
                    if cta_score >= 16
                    else "CTA visibility or alignment with the campaign objective needs attention."
                ),
                "improvement_recommendation": (
                    "Use an action-oriented CTA above the fold matching your campaign objective."
                    if cta_score < 20
                    else "Test button contrast and micro-copy near the CTA."
                ),
            },
            {
                "criterion": "trust",
                "label": "Trust & Credibility",
                "weight": 15,
                "score": trust_score,
                "student_response": {
                    "trust_elements": trust_elements,
                    "contact_details_visible": self_assess.get("contact_details_visible", True),
                },
                "feedback": (
                    "Trust indicators and business details support visitor confidence."
                    if trust_score >= 12
                    else "Add verifiable trust signals (reviews, business address/contact, guarantees) and avoid hype claims."
                ),
                "improvement_recommendation": (
                    "Include customer testimonials, clear contact info, and evidence-backed claims."
                    if trust_score < 15
                    else "Keep testimonials and policies up to date."
                ),
            },
            {
                "criterion": "form_experience",
                "label": "Form Experience",
                "weight": 10,
                "score": form_score,
                "student_response": {
                    "form_fields_count": len(form_fields) if isinstance(form_fields, list) else 0,
                    "form_purpose_clear": self_assess.get("form_purpose_clear", True),
                    "next_step_explained": self_assess.get("next_step_explained", True),
                },
                "feedback": (
                    "Form length and next-step clarity minimize friction."
                    if form_score >= 8
                    else "Reduce unnecessary form fields and clearly explain what happens after submission."
                ),
                "improvement_recommendation": (
                    "Limit lead forms to essential fields (e.g., Name, Email/Phone) and state response time."
                    if form_score < 10
                    else "Monitor form completion drop-off."
                ),
            },
            {
                "criterion": "mobile_experience",
                "label": "Mobile Experience",
                "weight": 10,
                "score": mobile_score,
                "student_response": mobile,
                "feedback": (
                    "Mobile readability and action accessibility look solid."
                    if mobile_score >= 8
                    else "Ensure text is readable on small screens and key CTAs are easy to tap."
                ),
                "improvement_recommendation": (
                    "Use short paragraphs, legible font sizes, and a sticky or prominent mobile CTA."
                    if mobile_score < 10
                    else "Periodically verify layout across mobile viewports."
                ),
            },
        ]

        overall_score = sum(c["score"] for c in criteria_results)
        strong_areas = [c["label"] for c in criteria_results if (c["score"] / c["weight"]) >= 0.8]
        weak_areas = [c["label"] for c in criteria_results if (c["score"] / c["weight"]) < 0.7]

        # Prioritised recommendations: critical -> high -> medium -> low
        recommendations: list[dict] = []
        for mm in message_match["mismatches"]:
            recommendations.append(
                {
                    "priority": mm["severity"],
                    "category": "Message Match",
                    "problem": mm["message"],
                    "why_it_matters": "Visitors leave immediately when the landing page contradicts the ad they clicked.",
                    "suggested_improvement": "Align your landing-page headline, offer terms, and CTA directly with your ad copy.",
                    "expected_educational_impact": "Higher message relevance and lower simulated bounce rate.",
                }
            )
        if len(trust_elements) == 0 or has_unsupported_claim:
            recommendations.append(
                {
                    "priority": "high",
                    "category": "Trust & Credibility",
                    "problem": "Missing trust indicators or presence of unsupported superlative claims.",
                    "why_it_matters": "New visitors from search ads need proof before sharing contact details or paying.",
                    "suggested_improvement": "Add verified reviews, business contact details, and specific factual guarantees.",
                    "expected_educational_impact": "Stronger visitor trust and improved simulated conversion rate.",
                }
            )
        if isinstance(form_fields, list) and len(form_fields) > 7:
            recommendations.append(
                {
                    "priority": "medium",
                    "category": "Form Experience",
                    "problem": f"Form requests {len(form_fields)} fields, which creates friction.",
                    "why_it_matters": "Every extra form field increases abandonment, especially on mobile.",
                    "suggested_improvement": "Remove non-essential fields and explain what happens right after submitting.",
                    "expected_educational_impact": "Higher form completion rate.",
                }
            )
        if mobile_score < 8:
            recommendations.append(
                {
                    "priority": "medium",
                    "category": "Mobile Experience",
                    "problem": "Mobile readability or CTA accessibility issues reported.",
                    "why_it_matters": "A large share of search ad clicks occur on mobile devices.",
                    "suggested_improvement": "Make the main CTA easy to reach without excessive scrolling and break up dense text.",
                    "expected_educational_impact": "Better mobile engagement and lower drop-off.",
                }
            )
        if not recommendations:
            recommendations.append(
                {
                    "priority": "low",
                    "category": "Continuous Optimisation",
                    "problem": "No critical issues detected in your manual audit.",
                    "why_it_matters": "Even well-structured pages benefit from iterative headline and CTA testing.",
                    "suggested_improvement": "Test a clearer benefit-focused sub-headline or social proof placement.",
                    "expected_educational_impact": "Incremental conversion lift over time.",
                }
            )

        priority_order = {"critical": 0, "high": 1, "medium": 2, "low": 3}
        recommendations.sort(key=lambda r: priority_order.get(r["priority"], 4))

        # Conversion tracking education
        conv_info = CONVERSION_EVENT_GUIDE.get(conv_event)
        objective = message_match["campaign_objective"]
        conv_aligned = bool(conv_info and (objective in conv_info["best_for"] or objective == "not_configured"))
        conversion_tracking = {
            "selected_event": conv_event or "none_selected",
            "selected_event_label": conv_info["label"] if conv_info else "Not selected",
            "is_meaningful_conversion": bool(conv_info),
            "aligned_with_objective": conv_aligned,
            "page_visit_vs_conversion_note": (
                "A page visit (page_view) only measures that someone arrived; a meaningful conversion tracks a "
                "completed business action such as a form submission, booking request, purchase, or qualified lead."
            ),
            "simulated_event_recorded": f"sim_event:{conv_event}" if conv_event else None,
            "is_simulated": True,
        }

        return {
            "is_manual_audit": True,
            "disclaimer": (
                "V1 performs a structured manual audit based on student-entered details and deterministic campaign "
                "checks. No external web crawling is performed."
            ),
            "overall_score": overall_score,
            "max_score": 100,
            "rubric_explanation": "Overall score is the sum of weighted criterion scores (Message Relevance 25, Headline 20, CTA 20, Trust 15, Form 10, Mobile 10).",
            "criteria": criteria_results,
            "strong_areas": strong_areas,
            "weak_areas": weak_areas,
            "priority_improvements": [r["suggested_improvement"] for r in recommendations[:3]],
            "campaign_message_match": message_match,
            "conversion_tracking": conversion_tracking,
            "recommendations": recommendations,
            "data_sources": {
                "student_entered_info": {
                    "landing_page_url": data.get("landing_page_url"),
                    "page_headline": page_headline,
                    "main_cta": main_cta,
                    "trust_elements_count": len(trust_elements) if isinstance(trust_elements, list) else 0,
                    "form_fields_count": len(form_fields) if isinstance(form_fields, list) else 0,
                },
                "automated_checks": [
                    "Message-match comparison against campaign objective, keywords, and RSA copy",
                    "Rubric-weighted score calculation",
                    "Unsupported claim & form-length heuristic checks",
                ],
                "simulated_recommendations": "Prioritised educational optimisation suggestions and fictional conversion event logging.",
            },
        }

    @staticmethod
    @transaction.atomic
    def save_and_evaluate(student, data: dict) -> dict:
        errors = LandingPageEvaluationService.validate_payload(data)
        if errors:
            raise ValidationError({"validation_errors": errors})

        session = KeywordAdGroupService._ensure_session_owner(student)
        evaluation = LandingPageEvaluationService.evaluate(student, data)

        audit = LandingPageAudit.objects.create(
            student=student,
            simulator_session=session,
            landing_page_url=str(data.get("landing_page_url", "")).strip(),
            page_headline=str(data.get("page_headline", "")).strip(),
            supporting_description=str(data.get("supporting_description", "")).strip(),
            product_service_details=str(data.get("product_service_details", "")).strip(),
            main_cta=str(data.get("main_cta", "")).strip(),
            form_fields_json=data.get("form_fields") or [],
            trust_elements_json=data.get("trust_elements") or [],
            mobile_usability_json=data.get("mobile_usability") or {},
            conversion_event=str(data.get("conversion_event", "")).strip(),
            conversion_event_notes=str(data.get("conversion_event_notes", "")).strip(),
            self_assessment_json=data.get("self_assessment") or {},
            evaluation_result_json=evaluation,
            overall_score=Decimal(str(evaluation["overall_score"])),
            is_manual_audit=True,
        )

        return LandingPageEvaluationService.serialize_audit(audit)

    @staticmethod
    def serialize_audit(audit: LandingPageAudit) -> dict:
        return {
            "id": str(audit.id),
            "simulator_session_id": str(audit.simulator_session_id) if audit.simulator_session_id else None,
            "landing_page_url": audit.landing_page_url,
            "page_headline": audit.page_headline,
            "supporting_description": audit.supporting_description,
            "product_service_details": audit.product_service_details,
            "main_cta": audit.main_cta,
            "form_fields": audit.form_fields_json,
            "trust_elements": audit.trust_elements_json,
            "mobile_usability": audit.mobile_usability_json,
            "conversion_event": audit.conversion_event,
            "conversion_event_notes": audit.conversion_event_notes,
            "self_assessment": audit.self_assessment_json,
            "overall_score": float(audit.overall_score),
            "is_manual_audit": audit.is_manual_audit,
            "evaluation": audit.evaluation_result_json,
            "created_at": audit.created_at.isoformat(),
        }

    @staticmethod
    def list_audits(student) -> list[dict]:
        audits = LandingPageAudit.objects.filter(student=student).order_by("-created_at")[:20]
        return [LandingPageEvaluationService.serialize_audit(a) for a in audits]

    @staticmethod
    def get_audit(student, audit_id: str) -> dict:
        audit = LandingPageAudit.objects.filter(id=audit_id).first()
        if not audit:
            raise ValidationError({"audit": "Landing-page audit not found."})
        if audit.student_id != student.id:
            raise PermissionDenied("You do not have permission to view another student's landing-page audit.")
        return LandingPageEvaluationService.serialize_audit(audit)
