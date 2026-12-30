from urllib.parse import urlparse
from django.db import transaction
from rest_framework.exceptions import ValidationError

from apps.simulators.keyword_engine import KeywordAdGroupService
from apps.students.models import PracticeBrand

CTA_TERMS = ("book", "get", "start", "join", "learn", "order", "try", "claim", "shop", "call", "visit", "download")
UNSUPPORTED_CLAIMS = ("#1", "number 1", "best in the world", "100% guaranteed", "miracle", "instant cure")


def _extract_headline_text(item) -> str:
    if isinstance(item, dict):
        return str(item.get("text", "")).strip()
    return str(item).strip()


def _extract_pin(item) -> int | None:
    if isinstance(item, dict):
        p = item.get("pinned_position")
        return int(p) if p in (1, 2, 3, "1", "2", "3") else None
    return None


class RsaAndAssetsService:
    @staticmethod
    def _is_valid_url(url: str) -> bool:
        if not url:
            return False
        parsed = urlparse(url.strip())
        return parsed.scheme in ("http", "https") and bool(parsed.netloc)

    @staticmethod
    def validate_rsa_payload(data: dict, strict_counts: bool = True) -> dict[str, str]:
        errors: dict[str, str] = {}
        final_url = str(data.get("final_url", "")).strip()
        if not RsaAndAssetsService._is_valid_url(final_url):
            errors["final_url"] = "Provide a valid Final URL starting with http:// or https://."

        p1 = str(data.get("display_path_1", "")).strip()
        p2 = str(data.get("display_path_2", "")).strip()
        if len(p1) > 15:
            errors["display_path_1"] = "Display path 1 must be 15 characters or fewer."
        if len(p2) > 15:
            errors["display_path_2"] = "Display path 2 must be 15 characters or fewer."

        headlines = data.get("headlines", [])
        if not isinstance(headlines, list):
            errors["headlines"] = "Headlines must be a list."
        else:
            non_empty_h = [_extract_headline_text(h) for h in headlines if _extract_headline_text(h)]
            for idx, h in enumerate(headlines, start=1):
                txt = _extract_headline_text(h)
                if len(txt) > 30:
                    errors[f"headline_{idx}"] = f"Headline #{idx} exceeds 30 characters ({len(txt)}/30)."
            if strict_counts and len(non_empty_h) < 10:
                errors["headlines_count"] = f"Provide 10 non-empty headlines (currently {len(non_empty_h)}/10)."
            if len(set(t.lower() for t in non_empty_h)) < len(non_empty_h):
                errors["headlines_duplicate"] = "Duplicate headlines detected. Each headline should be unique."

        descriptions = data.get("descriptions", [])
        if not isinstance(descriptions, list):
            errors["descriptions"] = "Descriptions must be a list."
        else:
            non_empty_d = [str(d).strip() for d in descriptions if str(d).strip()]
            for idx, d in enumerate(descriptions, start=1):
                txt = str(d).strip()
                if len(txt) > 90:
                    errors[f"description_{idx}"] = f"Description #{idx} exceeds 90 characters ({len(txt)}/90)."
            if strict_counts and len(non_empty_d) < 4:
                errors["descriptions_count"] = f"Provide 4 non-empty descriptions (currently {len(non_empty_d)}/4)."
            if len(set(t.lower() for t in non_empty_d)) < len(non_empty_d):
                errors["descriptions_duplicate"] = "Duplicate descriptions detected. Each description should be unique."

        return errors

    @staticmethod
    def validate_assets_payload(data: dict, strict_counts: bool = True) -> dict[str, str]:
        errors: dict[str, str] = {}
        sitelinks = data.get("sitelinks", [])
        callouts = data.get("callouts", [])

        if not isinstance(sitelinks, list):
            errors["sitelinks"] = "Sitelinks must be a list."
        else:
            valid_sl = []
            seen_sl = set()
            for idx, sl in enumerate(sitelinks, start=1):
                if isinstance(sl, str):
                    txt, url = sl.strip(), ""
                elif isinstance(sl, dict):
                    txt = str(sl.get("text", "")).strip()
                    url = str(sl.get("url", "")).strip()
                else:
                    txt, url = "", ""
                if not txt:
                    continue
                if len(txt) > 25:
                    errors[f"sitelink_{idx}_text"] = f"Sitelink #{idx} text exceeds 25 characters."
                if not RsaAndAssetsService._is_valid_url(url):
                    errors[f"sitelink_{idx}_url"] = f"Sitelink #{idx} requires a valid destination URL."
                if txt.lower() in seen_sl:
                    errors[f"sitelink_{idx}_dup"] = f"Duplicate sitelink text: '{txt}'."
                seen_sl.add(txt.lower())
                valid_sl.append(txt)
            if strict_counts and len(valid_sl) < 4:
                errors["sitelinks_count"] = f"Provide 4 sitelinks (currently {len(valid_sl)}/4)."

        if not isinstance(callouts, list):
            errors["callouts"] = "Callouts must be a list."
        else:
            valid_co = []
            seen_co = set()
            for idx, co in enumerate(callouts, start=1):
                txt = str(co).strip()
                if not txt:
                    continue
                if len(txt) > 25:
                    errors[f"callout_{idx}"] = f"Callout #{idx} exceeds 25 characters."
                if txt.lower() in seen_co:
                    errors[f"callout_{idx}_dup"] = f"Duplicate callout: '{txt}'."
                seen_co.add(txt.lower())
                valid_co.append(txt)
            if strict_counts and len(valid_co) < 4:
                errors["callouts_count"] = f"Provide 4 callouts (currently {len(valid_co)}/4)."

        return errors

    @staticmethod
    def evaluate_ad_quality(student, state: dict) -> dict:
        rsas = state.get("responsive_search_ads", [])
        rsa = rsas[0] if rsas else {}
        final_url = str(rsa.get("final_url") or state.get("landing_page_url") or "").strip()
        headlines = [_extract_headline_text(h) for h in rsa.get("headlines", []) if _extract_headline_text(h)]
        descriptions = [str(d).strip() for d in rsa.get("descriptions", []) if str(d).strip()]

        assets = state.get("assets", {})
        sitelinks = [s for s in assets.get("sitelinks", []) if (s.get("text") if isinstance(s, dict) else str(s)).strip()]
        callouts = [str(c).strip() for c in assets.get("callouts", []) if str(c).strip()]

        full_ad_text = " ".join(headlines + descriptions).lower()
        has_cta = any(cta in full_ad_text for cta in CTA_TERMS)

        # Check keyword relevance against student's configured keywords
        all_kws = []
        for ag in state.get("ad_groups", []):
            for kw in ag.get("keywords", []):
                all_kws.append(str(kw.get("text", "")).lower())
        kw_tokens = {w for k in all_kws for w in k.split() if len(w) > 2}
        has_kw_match = bool(kw_tokens) and any(t in full_ad_text for t in kw_tokens)

        recommendations: list[str] = []
        if len(headlines) < 10:
            recommendations.append(f"Add {10 - len(headlines)} more headline(s) to reach the 10-headline assignment goal.")
        if len(descriptions) < 4:
            recommendations.append(f"Add {4 - len(descriptions)} more description(s) to reach 4 descriptions.")
        if not has_cta:
            recommendations.append("Include a clear Call-to-Action (e.g., 'Book Now', 'Get Free Trial', 'Learn More').")
        if kw_tokens and not has_kw_match:
            recommendations.append("Include at least one of your target ad group keywords inside your headlines.")

        brand = PracticeBrand.objects.filter(student=student).first()
        if brand and brand.product_or_service:
            prod_words = [w.lower() for w in brand.product_or_service.split() if len(w) > 3]
            if prod_words and not any(w in full_ad_text for w in prod_words):
                recommendations.append(
                    f"Mention your product/service ('{brand.product_or_service[:40]}') for stronger relevance."
                )

        if len(set(h.lower() for h in headlines)) < len(headlines):
            recommendations.append("Remove duplicate or repetitive headlines.")

        if any(claim in full_ad_text for claim in UNSUPPORTED_CLAIMS):
            recommendations.append("Avoid unsupported superlative claims like '#1' or '100% guaranteed'.")

        char_limits_ok = all(len(h) <= 30 for h in headlines) and all(len(d) <= 90 for d in descriptions)

        checklist = {
            "required_headlines_completed": len(headlines) >= 10,
            "required_descriptions_completed": len(descriptions) >= 4,
            "character_limits_respected": char_limits_ok,
            "landing_page_url_provided": RsaAndAssetsService._is_valid_url(final_url),
            "clear_cta_included": has_cta,
            "relevant_keywords_included": has_kw_match,
            "four_sitelinks_added": len(sitelinks) >= 4,
            "four_callouts_added": len(callouts) >= 4,
        }

        return {
            "checklist": checklist,
            "recommendations": recommendations,
            "disclaimer": "Educational relevance feedback only. Does not guarantee real Google Ads approval or Quality Score.",
        }

    @staticmethod
    def get_rsa(student) -> dict:
        session = KeywordAdGroupService._ensure_session_owner(student)
        state = dict(session.input_state_json or {})
        rsas = state.get("responsive_search_ads", [])
        rsa = rsas[0] if rsas else {}
        return {
            "rsa": {
                "final_url": rsa.get("final_url") or state.get("landing_page_url", ""),
                "display_path_1": rsa.get("display_path_1", ""),
                "display_path_2": rsa.get("display_path_2", ""),
                "headlines": rsa.get("headlines", []),
                "descriptions": rsa.get("descriptions", []),
            },
            "quality_feedback": RsaAndAssetsService.evaluate_ad_quality(student, state),
        }

    @staticmethod
    @transaction.atomic
    def save_rsa(student, data: dict) -> dict:
        errors = RsaAndAssetsService.validate_rsa_payload(data, strict_counts=bool(data.get("strict", True)))
        if errors:
            raise ValidationError({"validation_errors": errors})

        session = KeywordAdGroupService._ensure_session_owner(student)
        state = dict(session.input_state_json or {})
        rsa_obj = {
            "final_url": str(data.get("final_url", "")).strip(),
            "display_path_1": str(data.get("display_path_1", "")).strip(),
            "display_path_2": str(data.get("display_path_2", "")).strip(),
            "headlines": data.get("headlines", []),
            "descriptions": data.get("descriptions", []),
        }
        state["responsive_search_ads"] = [rsa_obj]
        state["landing_page_url"] = rsa_obj["final_url"]
        session.input_state_json = state
        session.save(update_fields=["input_state_json", "updated_at"])
        return RsaAndAssetsService.get_rsa(student)

    @staticmethod
    def get_assets(student) -> dict:
        session = KeywordAdGroupService._ensure_session_owner(student)
        state = dict(session.input_state_json or {})
        return {
            "assets": state.get("assets", {"sitelinks": [], "callouts": []}),
            "quality_feedback": RsaAndAssetsService.evaluate_ad_quality(student, state),
        }

    @staticmethod
    @transaction.atomic
    def save_assets(student, data: dict) -> dict:
        errors = RsaAndAssetsService.validate_assets_payload(data, strict_counts=bool(data.get("strict", True)))
        if errors:
            raise ValidationError({"validation_errors": errors})

        session = KeywordAdGroupService._ensure_session_owner(student)
        state = dict(session.input_state_json or {})
        state["assets"] = {
            "sitelinks": data.get("sitelinks", []),
            "callouts": data.get("callouts", []),
        }
        session.input_state_json = state
        session.save(update_fields=["input_state_json", "updated_at"])
        return RsaAndAssetsService.get_assets(student)

    @staticmethod
    def get_preview(student, combo_index: int = 0) -> dict:
        session = KeywordAdGroupService._ensure_session_owner(student)
        state = dict(session.input_state_json or {})
        rsas = state.get("responsive_search_ads", [])
        rsa = rsas[0] if rsas else {}

        final_url = str(rsa.get("final_url") or state.get("landing_page_url") or "https://example.com").strip()
        parsed = urlparse(final_url) if RsaAndAssetsService._is_valid_url(final_url) else None
        domain = parsed.netloc if parsed else "example.com"
        p1 = str(rsa.get("display_path_1", "")).strip()
        p2 = str(rsa.get("display_path_2", "")).strip()
        display_url = domain + (f"/{p1}" if p1 else "") + (f"/{p2}" if p2 else "")

        raw_headlines = rsa.get("headlines", [])
        headlines = [_extract_headline_text(h) for h in raw_headlines if _extract_headline_text(h)]
        descriptions = [str(d).strip() for d in rsa.get("descriptions", []) if str(d).strip()]

        # Honor pinned headlines if present, otherwise rotate by combo_index
        pinned = {_extract_pin(h): _extract_headline_text(h) for h in raw_headlines if _extract_pin(h)}
        chosen_h = []
        for pos in (1, 2, 3):
            if pos in pinned:
                chosen_h.append(pinned[pos])
            elif headlines:
                candidate = headlines[(combo_index + pos - 1) % len(headlines)]
                chosen_h.append(candidate)

        chosen_d = []
        if descriptions:
            chosen_d.append(descriptions[combo_index % len(descriptions)])
            if len(descriptions) > 1:
                chosen_d.append(descriptions[(combo_index + 1) % len(descriptions)])

        brand = PracticeBrand.objects.filter(student=student).first()
        website_name = brand.brand_name if brand else (state.get("practice_brand_name") or domain)
        assets = state.get("assets", {})

        return {
            "is_educational_preview": True,
            "disclaimer": "Educational representation of a Search ad combination, not an exact rendering of Google's live ad interface.",
            "website_name": website_name,
            "display_url": display_url,
            "final_url": final_url,
            "headlines": chosen_h,
            "descriptions": chosen_d,
            "sitelinks": assets.get("sitelinks", []),
            "callouts": assets.get("callouts", []),
            "quality_feedback": RsaAndAssetsService.evaluate_ad_quality(student, state),
        }
