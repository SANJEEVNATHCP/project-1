"""Module 02 — Website Development and Landing-Page Optimisation Simulator.

Handler on the Prompt 24 generic engine (pattern follows Module 01).
Deterministic stage scoring + an educational CRO estimate computed from the
student's actual configuration. Legacy landing-page audit (existing service)
is untouched and remains available at /simulators/landing-page.
"""
import re

from .base import BaseSimulationHandler, SimulationResult

STAGES = ["website_requirements", "domain_architecture", "sitemap", "website_design",
          "landing_page_builder", "website_content", "seo_configuration",
          "accessibility_performance", "cro_optimisation", "integrated_website_report"]

PURPOSES = {"lead_generation", "online_sales", "information", "engagement", "booking_enquiries", "brand_presentation"}
ARCHITECTURES = {"brochure_cms", "wordpress_cms", "custom_frontend_backend", "ecommerce_platform", "saas_web_app"}
HOSTING = {"shared", "vps", "cloud", "managed_cms"}
LANDING_SECTIONS = {"hero", "headline", "supporting_description", "main_image", "value_proposition",
                    "benefits", "product_information", "testimonials", "social_proof", "pricing_offer",
                    "faq", "lead_form", "cta_section", "footer"}
CORE_PAGES = ["home", "about", "contact"]
CTA_GOOD_WORDS = ["book", "get", "start", "claim", "download", "try", "join", "reserve", "enquire"]
GENERIC_CTA = {"submit", "click here", "ok", "go", "more"}


def _t(v):
    return str(v or "").strip()


def _l(v):
    return v if isinstance(v, list) else []


def _stage(frac, met, missing, mistakes, recs):
    frac = max(0.0, min(1.0, frac))
    return {"fraction": round(frac, 3), "score_out_of_10": round(frac * 10, 2),
            "completed": frac >= 0.7, "completed_requirements": met,
            "missing": missing, "mistakes": mistakes, "recommendations": recs}


class WebsiteLandingHandler(BaseSimulationHandler):
    engine_key = "website_landing"

    def validate(self, inputs, config):
        if inputs.get("sitemap_pages") is not None and not isinstance(inputs.get("sitemap_pages"), list):
            return {"sitemap_pages": "must be a list of pages"}
        return {}

    def _s1(self, i):
        met, missing, mistakes = [], [], []
        if _t(i.get("website_purpose")) in PURPOSES: met.append("Primary website purpose defined")
        else: missing.append("Primary website purpose"); mistakes.append("Choose a recognised purpose (lead generation, online sales, information, engagement, booking, brand presentation).")
        if _t(i.get("website_type")): met.append("Website type identified")
        else: missing.append("Required website type")
        if len(_l(i.get("required_functionality"))) >= 2: met.append("Essential functionality defined")
        else: missing.append("At least 2 essential website functions")
        if _t(i.get("success_criteria")): met.append("Success criteria defined")
        else: missing.append("Measurable website success criteria")
        return _stage(len(met) / 4, met, missing, mistakes, ["Anchor requirements to the business scenario: purpose, website type, target audience (from Module 01) and success metrics."])

    def _s2(self, i):
        met, missing, mistakes = [], [], []
        if _t(i.get("architecture")) in ARCHITECTURES: met.append("Website architecture selected")
        else: missing.append("Suitable website architecture (brochure/CMS, custom frontend+backend, e-commerce, SaaS app)")
        domain = _t(i.get("domain_name"))
        if re.fullmatch(r"[a-z0-9][a-z0-9\-]*\.[a-z]{2,}", domain.lower()): met.append(f"Fictional domain configured: {domain}")
        else: missing.append("A valid-looking fictional domain (e.g. brewboxcafe.example)")
        if _t(i.get("hosting_type")) in HOSTING: met.append("Hosting category selected")
        else: missing.append("Hosting category (shared/VPS/cloud/managed CMS)")
        if i.get("https_enabled"): met.append("HTTPS/security enabled in plan")
        else: missing.append("HTTPS enabled"); mistakes.append("A production site plan must include HTTPS.")
        return _stage(len(met) / 4, met, missing, mistakes, ["Pick an architecture that fits budget/traffic, a short domain, matching hosting, and always HTTPS."])

    def _s3(self, i):
        met, missing, mistakes = [], [], []
        pages = [p for p in _l(i.get("sitemap_pages")) if isinstance(p, dict)]
        titles = [_t(p.get("title")).lower() for p in pages]
        core = [c for c in CORE_PAGES if c in titles]
        if len(core) == 3: met.append("Core pages present (Home, About, Contact)")
        else: missing.append(f"Missing core pages: {', '.join(c for c in CORE_PAGES if c not in titles)}")
        if any("product" in t or "service" in t for t in titles): met.append("Products/Services page included")
        else: missing.append("Products or Services page")
        nav = [p for p in pages if p.get("in_navigation")]
        if 3 <= len(nav) <= 7: met.append(f"Navigation organised ({len(nav)} top-level items)")
        else: missing.append("Organise navigation to 3-7 top-level pages")
        orphan = [p.get("title") for p in pages if _t(p.get("parent")) and _t(p.get("parent")).lower() not in titles and _t(p.get("parent")).lower() != "home"]
        if orphan: mistakes.append(f"Pages with undefined parents: {', '.join(str(o) for o in orphan)}")
        frac = (len(core) / 3 + (1 if any("product" in t or "service" in t for t in titles) else 0) + (1 if 3 <= len(nav) <= 7 else len(nav) / 7)) / 3
        return _stage(frac, met, missing, mistakes, ["Include Home/About/Products/Contact, keep the top nav to 3-7 pages, and nest detail pages under real parents."])

    def _s4(self, i):
        met, missing, mistakes = [], [], []
        design = i.get("design") if isinstance(i.get("design"), dict) else {}
        sections = {_t(s) for s in _l(design.get("sections"))}
        core = {"header", "navigation", "hero", "footer"}
        if core <= sections: met.append("Header, navigation, hero and footer configured")
        else: missing.append(f"Missing design sections: {', '.join(sorted(core - sections))}")
        for f, label in [("color_scheme", "Colour scheme"), ("typography", "Typography category"), ("layout", "Layout")]:
            (met if _t(design.get(f)) else missing).append(label)
        if _t(design.get("navigation_placement")): met.append("Navigation placement defined")
        else: missing.append("Navigation placement")
        frac = len(met) / 6
        return _stage(frac, met, missing, mistakes, ["Configure header/nav/hero/footer, one consistent colour scheme, typography and where navigation/buttons sit."])

    def _s5(self, i):
        met, missing, mistakes = [], [], []
        sections = [s for s in _l(i.get("landing_sections")) if isinstance(s, dict)]
        types = [_t(s.get("type")) for s in sections]
        valid = [t for t in types if t in LANDING_SECTIONS]
        if len(valid) >= 8: met.append(f"{len(valid)} recognised landing sections built")
        else: missing.append("Build at least 8 landing sections (hero, benefits, proof, FAQ, form…)")
        unknown = [t for t in types if t and t not in LANDING_SECTIONS]
        if unknown: mistakes.append(f"Unknown section type(s): {', '.join(unknown)}")
        if _t(i.get("hero_headline")): met.append("Hero headline written")
        else: missing.append("Hero headline")
        form = _l(i.get("form_fields"))
        if 1 <= len(form) <= 3: met.append(f"Lead form kept to {len(form)} field(s)")
        elif len(form) > 3: mistakes.append(f"Lead form has {len(form)} fields — more than 3 creates friction.")
        else: missing.append("Lead capture form (1-3 fields)")
        cta = _t(i.get("cta_text")).lower()
        if cta and cta not in GENERIC_CTA and any(w in cta for w in CTA_GOOD_WORDS): met.append("Benefit-led CTA text")
        else: missing.append("Benefit-led CTA text (replace generic 'Submit')")
        fracs = [min(1.0, len(valid) / 8), 1.0 if _t(i.get("hero_headline")) else 0.0,
                 1.0 if 1 <= len(form) <= 3 else 0.0,
                 1.0 if cta and cta not in GENERIC_CTA and any(w in cta for w in CTA_GOOD_WORDS) else 0.0]
        return _stage(sum(fracs) / 4, met, missing, mistakes, ["Build hero -> benefits -> proof -> offer -> FAQ -> form -> CTA, keep the form <=3 fields, and use a benefit-led CTA."])

    def _s6(self, i):
        met, missing, mistakes = [], [], []
        for f, label in [("homepage_headline", "Homepage headline"), ("homepage_description", "Homepage description"),
                         ("about_section", "About section"), ("product_descriptions", "Product/service descriptions")]:
            (met if _t(i.get(f)) else missing).append(label)
        if len(_l(i.get("faq_answers"))) >= 2: met.append("FAQ answers drafted")
        else: missing.append("At least 2 FAQ answers (supports SEO/AEO in Module 03)")
        return _stage(len(met) / 5, met, missing, mistakes, ["Write benefit-led homepage copy, a credible About, product descriptions and FAQs answering real customer questions."])

    def _s7(self, i):
        met, missing, mistakes = [], [], []
        title = _t(i.get("page_title")); meta = _t(i.get("meta_description"))
        if 0 < len(title) <= 60: met.append(f"Title tag within limit ({len(title)}/60)")
        else: missing.append("Title tag of at most 60 characters")
        if 0 < len(meta) <= 155: met.append(f"Meta description within limit ({len(meta)}/155)")
        else: missing.append("Meta description of at most 155 characters")
        if re.fullmatch(r"[a-z0-9\-/]+", _t(i.get("url_slug"))): met.append("Clean URL slug configured")
        else: missing.append("Clean URL slug (lowercase, hyphens)")
        if i.get("alt_text_enabled"): met.append("Image alt text planned")
        else: missing.append("Alt text for images")
        return _stage(len(met) / 4, met, missing, mistakes, ["Set title <=60 chars, meta <=155 chars, a clean slug, one H1 and alt text — basics before Module 03 deepens SEO."])

    def _s8(self, i):
        met, missing, mistakes = [], [], []
        checks = {_t(c) for c in _l(i.get("accessibility_checks"))}
        good = {"alt_text", "color_contrast", "keyboard_navigation", "responsive_layout", "form_labels"}
        done = checks & good
        if len(done) >= 3: met.append(f"Accessibility checks planned ({len(done)}: {', '.join(sorted(done))})")
        else: missing.append("Plan at least 3 accessibility checks (alt text, contrast, keyboard nav, labels)")
        try:
            speed = float(i.get("mobile_speed_score") or 0)
        except (TypeError, ValueError):
            speed = 0
        if speed >= 70: met.append(f"Mobile speed target healthy ({speed:.0f}/100)")
        elif speed > 0: mistakes.append(f"Mobile speed {speed:.0f}/100 is low — compress images and defer non-critical scripts.")
        else: missing.append("Mobile PageSpeed target score")
        if i.get("responsive_enabled"): met.append("Responsive (mobile-first) design enabled")
        else: missing.append("Responsive design enabled")
        frac = min(1.0, len(done) / 3) * 0.5 + (speed / 100) * 0.3 + (0.2 if i.get("responsive_enabled") else 0.0)
        return _stage(min(1.0, frac), met, missing, mistakes,
                      ["Plan alt text, contrast, keyboard navigation and form labels; target mobile speed >=70 and responsive layouts."])

    def _cro_estimate(self, i):
        form = _l(i.get("form_fields"))
        cta = _t(i.get("cta_text")).lower()
        try:
            speed = float(i.get("mobile_speed_score") or 50)
        except (TypeError, ValueError):
            speed = 50
        sections = [s for s in _l(i.get("landing_sections")) if isinstance(s, dict) and _t(s.get("type")) in LANDING_SECTIONS]
        est = 2.0  # illustrative baseline %
        if 1 <= len(form) <= 3: est *= 1.4
        elif len(form) > 3: est *= 0.7
        if cta and cta not in GENERIC_CTA and any(w in cta for w in CTA_GOOD_WORDS): est *= 1.3
        if speed >= 90: est *= 1.25
        elif speed >= 70: est *= 1.1
        elif speed < 50: est *= 0.75
        if len(sections) >= 8 and any(_t(s.get("type")) == "testimonials" for s in sections): est *= 1.2
        return round(min(est, 12.0), 2)

    def _s9(self, i):
        met, missing, mistakes = [], [], []
        scores = i.get("audit_scores") if isinstance(i.get("audit_scores"), dict) else {}
        needed = ["headline", "cta", "form", "mobile", "trust"]
        present = [k for k in needed if isinstance(scores.get(k), (int, float))]
        if len(present) >= 4: met.append(f"Own landing page audited ({len(present)}/5 criteria scored)")
        else: missing.append("Score your landing page on headline/CTA/form/mobile/trust")
        if len(_l(i.get("improvements"))) >= 2: met.append("Prioritised improvements listed")
        else: missing.append("At least 2 prioritised CRO improvements")
        est = self._cro_estimate(i)
        return _stage((len(present) / 5 + min(1.0, len(_l(i.get("improvements"))) / 2)) / 2,
                      met, missing, mistakes, ["Audit your own page, then fix the weakest criterion first (usually form length or CTA)."]), est

    def _s10(self, i, stages):
        met, missing = [], []
        if _t(i.get("website_summary")): met.append("Integrated website summary written")
        else: missing.append("Integrated website/landing-page summary")
        if _l(i.get("launch_checklist")): met.append("Launch checklist defined")
        else: missing.append("Launch checklist")
        if _t(i.get("maintenance_plan")): met.append("Maintenance plan defined")
        else: missing.append("Maintenance/update plan")
        prior = sum(stages[s]["fraction"] for s in STAGES[:9]) / 9
        frac = 0.4 * (len(met) / 3) + 0.6 * prior
        return _stage(frac, met, missing, [], ["Connect requirements -> architecture -> structure -> design -> landing page -> content/SEO -> performance into one launch-ready summary."])

    def run(self, inputs, config):
        from apps.simulators.models import BusinessScenario
        scenario = None
        slug = _t(inputs.get("scenario_slug"))
        if slug:
            scenario = BusinessScenario.objects.filter(slug=slug, status="published").first()
        stages = {
            "website_requirements": self._s1(inputs),
            "domain_architecture": self._s2(inputs),
            "sitemap": self._s3(inputs),
            "website_design": self._s4(inputs),
            "landing_page_builder": self._s5(inputs),
            "website_content": self._s6(inputs),
            "seo_configuration": self._s7(inputs),
            "accessibility_performance": self._s8(inputs),
        }
        cro_stage, cro_est = self._s9(inputs)
        stages["cro_optimisation"] = cro_stage
        stages["integrated_website_report"] = self._s10(inputs, stages)
        ordered = {s: stages[s] for s in STAGES}
        overall = round(sum(ordered[s]["fraction"] for s in STAGES) / 10 * 100, 2)
        report = {
            "requirements": {"purpose": inputs.get("website_purpose", ""), "website_type": inputs.get("website_type", ""),
                             "audience": inputs.get("target_audience_website", ""), "success_criteria": inputs.get("success_criteria", "")},
            "architecture": {"architecture": inputs.get("architecture", ""), "domain": inputs.get("domain_name", ""),
                             "hosting": inputs.get("hosting_type", ""), "https": bool(inputs.get("https_enabled"))},
            "sitemap": inputs.get("sitemap_pages", []),
            "design": inputs.get("design", {}),
            "landing_page": {"sections": inputs.get("landing_sections", []), "headline": inputs.get("hero_headline", ""),
                             "cta_text": inputs.get("cta_text", ""), "form_fields": inputs.get("form_fields", [])},
            "content": {"homepage_headline": inputs.get("homepage_headline", ""), "about": inputs.get("about_section", "")},
            "seo": {"title": inputs.get("page_title", ""), "meta": inputs.get("meta_description", ""), "slug": inputs.get("url_slug", "")},
            "performance": {"mobile_speed_score": inputs.get("mobile_speed_score"), "accessibility_checks": inputs.get("accessibility_checks", [])},
            "cro": {"audit_scores": inputs.get("audit_scores", {}), "improvements": inputs.get("improvements", []),
                    "estimated_conversion_rate_pct": cro_est},
            "summary": inputs.get("website_summary", ""),
        }
        return SimulationResult(
            output={
                "is_simulated": True,
                "disclaimer": "Educational estimates only — the CRO figure is a teaching model from your configuration, not a real benchmark or guarantee.",
                "scenario": {"slug": scenario.slug, "business_name": scenario.business_name, "version": scenario.version} if scenario else None,
                "stage_evaluations": ordered,
                "estimated_conversion_rate_pct": cro_est,
                "website_report": report,
                "overall_score": overall,
            },
            score=overall,
            passed=overall >= 70 and all(ordered[s]["fraction"] > 0 for s in STAGES),
            evaluation={"summary": f"Website & landing-page simulation scored {overall}/100 across 10 stages.",
                        "overall_score": overall,
                        "weakest_stages": sorted(STAGES, key=lambda s: ordered[s]["fraction"])[:3]},
        )
