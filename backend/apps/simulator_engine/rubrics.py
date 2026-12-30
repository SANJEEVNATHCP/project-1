"""Module-specific rubrics (Prompt 28 §3, §7). Weights sum to 100 per module.
Each criterion carries a deterministic server-side `check` spec evaluated
against simulation execution snapshots — never client-supplied scores.
M06 codes match the pre-existing Google Ads rubric seeded by curriculum init."""
from apps.assessments.models import Assessment, AssessmentCriterion


def C(code, title, weight, method, check, evidence, feedback, critical=False, topic=""):
    return {
        "code": code, "title": title, "weight": weight, "evaluation_method": method,
        "check_spec": check, "expected_evidence": evidence, "feedback_rules": feedback,
        "is_critical": critical, "recommended_topic": topic, "description": evidence,
    }


RUBRICS: dict[int, list[dict]] = {
    1: [  # Prompt 29: 10 stages x 10, scored from handler stage_evaluations
        C("business_understanding", "Business understanding (Stage 1)", 10, "rubric", {"type": "stage_fraction", "stage": "business_discovery"}, "Business model, main problem and primary objective identified", ["Name the business model and the core problem from the scenario card"], topic="Business Discovery"),
        C("product_analysis", "Product analysis (Stage 2)", 10, "rubric", {"type": "stage_fraction", "stage": "product_analysis"}, "Key products, benefits, problems solved and USP", ["Tie each product to a benefit, a solved problem and one USP"], topic="Product Analysis"),
        C("target_audience", "Target audience (Stage 3)", 10, "rubric", {"type": "stage_fraction", "stage": "target_audience"}, "Segments, primary audience, needs and pain points", ["Select one primary audience evidenced by needs and pain points"], topic="Target Audience"),
        C("customer_personas", "Customer personas (Stage 4)", 10, "rubric", {"type": "stage_fraction", "stage": "customer_personas"}, "Persona profiles with 6+ of 8 attributes", ["Complete persona name/segment/needs/challenges/interests/motivations/channels/behaviour"], topic="Buyer Persona"),
        C("competitor_analysis", "Competitor analysis (Stage 5)", 10, "rubric", {"type": "stage_fraction", "stage": "competitor_analysis"}, "2+ competitors compared with strengths/weaknesses and a market gap", ["Compare two competitors and name a defensible market gap"], topic="Competitor Analysis"),
        C("swot_analysis", "SWOT analysis (Stage 6)", 10, "rubric", {"type": "stage_fraction", "stage": "swot_analysis"}, "2+ items per quadrant, relevant to this business", ["Replace generic SWOT points with scenario evidence"], topic="SWOT Analysis"),
        C("objectives_positioning", "Objectives & positioning (Stage 7)", 10, "scenario", {"type": "stage_fraction", "stage": "objectives_positioning"}, "Measurable objectives + positioning + value proposition + message", ["Make objectives metric+target+timeframe; write the value proposition"], topic="Marketing Objectives"),
        C("channel_strategy", "Channel strategy (Stage 8)", 10, "scenario", {"type": "stage_fraction", "stage": "channel_strategy"}, "3+ recognised channels each with a fit rationale", ["Justify each channel by audience, objective, budget and behaviour"], topic="Channel Selection"),
        C("budget_allocation", "Budget allocation (Stage 9)", 10, "rule", {"type": "stage_fraction", "stage": "budget_allocation"}, "Allocations to selected channels only, total <= available budget", ["Keep total within budget and allocate only to selected channels"], critical=True, topic="Budget Allocation"),
        C("integrated_strategy", "Integrated strategy (Stage 10)", 10, "ai_assisted", {"type": "stage_fraction", "stage": "integrated_strategy"}, "Complete 13-section strategy with KPIs and action plan", ["Finish KPIs, action plan and the integrated summary connecting all stages"], critical=True, topic="Integrated Strategy"),
    ],
    2: [  # Prompt 30: 10 stages x 10 from handler stage_evaluations
        C("website_requirements", "Website requirements (Stage 1)", 10, "rubric", {"type": "stage_fraction", "stage": "website_requirements"}, "Purpose, website type, functionality and success criteria defined", ["Define purpose, website type, audience and measurable success criteria from the scenario"], topic="Website Requirements"),
        C("domain_architecture", "Domain & architecture (Stage 2)", 10, "rule", {"type": "stage_fraction", "stage": "domain_architecture"}, "Architecture, fictional domain, hosting and HTTPS selected", ["Configure a valid fictional domain, fitting hosting and HTTPS"], topic="Domain & Hosting"),
        C("sitemap_structure", "Sitemap structure (Stage 3)", 10, "rule", {"type": "stage_fraction", "stage": "sitemap"}, "Core pages present, hierarchy and 3-7 item navigation", ["Include Home/About/Products/Contact and keep nav to 3-7 pages"], topic="Website Structure"),
        C("website_design", "Website design & UI/UX (Stage 4)", 10, "rubric", {"type": "stage_fraction", "stage": "website_design"}, "Header/nav/hero/footer, colour, typography and hierarchy configured", ["Configure sections, colour scheme, typography and navigation placement consistently"], topic="UX Basics"),
        C("landing_page_builder", "Landing-page builder (Stage 5)", 10, "rubric", {"type": "stage_fraction", "stage": "landing_page_builder"}, "8+ sections, headline, <=3-field form, benefit-led CTA", ["Build hero->benefits->proof->offer->FAQ->form->CTA with a <=3 field form"], topic="Landing Page Fundamentals"),
        C("website_content", "Website content (Stage 6)", 10, "rubric", {"type": "stage_fraction", "stage": "website_content"}, "Homepage, about, product descriptions and FAQs written", ["Write benefit-led homepage/About/product copy plus FAQ answers"], topic="Website Content"),
        C("seo_configuration", "Basic SEO configuration (Stage 7)", 10, "rule", {"type": "stage_fraction", "stage": "seo_configuration"}, "Title <=60, meta <=155, clean slug, alt text", ["Set title/meta within limits, a clean slug and alt text"], topic="On-Page SEO Basics"),
        C("accessibility_performance", "Accessibility & performance (Stage 8)", 10, "rule", {"type": "stage_fraction", "stage": "accessibility_performance"}, "3+ accessibility checks, responsive, mobile speed target", ["Plan alt text/contrast/keyboard nav/labels and target mobile speed >=70"], topic="Website Performance"),
        C("cro_optimisation", "CRO optimisation (Stage 9)", 10, "scenario", {"type": "stage_fraction", "stage": "cro_optimisation"}, "Own page audited on 5 criteria with prioritised improvements", ["Audit your own page and fix the weakest criterion first"], critical=True, topic="Conversion Rate Optimisation"),
        C("integrated_website_report", "Integrated website report (Stage 10)", 10, "ai_assisted", {"type": "stage_fraction", "stage": "integrated_website_report"}, "Launch-ready summary connecting all stages", ["Connect requirements to launch checklist and maintenance plan in the summary"], critical=True, topic="Integrated Website Delivery"),
    ],
    3: [
        C("keyword_intent", "Keyword intent classification", 35, "rule", {"type": "input_count_min", "field": "keywords", "min": 15}, "15 keywords labelled by intent and length", ["Research 15 keywords and label each intent (informational/commercial/transactional/navigational)"], topic="Search Intent"),
        C("onpage_limits", "On-page character limits", 25, "rule", {"type": "char_length_max", "field": "title_tag", "max": 60}, "Title <=60 chars, meta <=155 chars", ["Shorten the title tag to 60 characters or fewer"], topic="On-Page SEO"),
        C("aeo_faqs", "AEO FAQ quality", 40, "ai_assisted", {"type": "input_count_min", "field": "faq_answers", "min": 3}, "3 FAQ answers of 40-50 words each", ["Write 3 concise FAQ answers (40-50 words) matching real questions"], topic="AEO & GEO"),
    ],
    4: [
        C("calendar_funnel_map", "Calendar funnel mapping", 35, "rubric", {"type": "input_count_min", "field": "calendar_entries", "min": 28}, "4-week calendar mapped TOFU/MOFU/BOFU with CTAs", ["Complete the 4-week calendar with funnel stage and CTA per entry"], topic="Content Funnel"),
        C("blog_length", "Blog post length and structure", 35, "rule", {"type": "word_count_range", "field": "blog_post", "min": 400, "max": 600}, "400-600 word blog post answering a persona question", ["Expand or trim the post into the 400-600 word range"], topic="Blog Marketing"),
        C("repurposing", "Repurposing plan", 30, "rubric", {"type": "input_count_min", "field": "repurpose_formats", "min": 3}, "3 repurposing formats from one core piece", ["Show how one piece becomes 3 formats (post, reel, email)"], topic="Content Repurposing"),
    ],
    5: [
        C("post_volume_pillars", "Post volume and pillars", 35, "rule", {"type": "input_count_min", "field": "posts", "min": 8}, ">=8 posts across 4 content pillars in 2 weeks", ["Schedule at least 8 posts tagged to your 4 pillars"], topic="Content Pillars"),
        C("reel_hook", "Reel hook strength", 35, "rubric", {"type": "text_keywords", "field": "reel_script", "keywords": ["second", "hook", "stop", "watch", "imagine"]}, "30s reel script opening with a 3-second hook", ["Rewrite the opening 3 seconds as a scroll-stopping hook"], topic="Short-Form Video"),
        C("community_tone", "Community reply templates", 30, "ai_assisted", {"type": "input_count_min", "field": "reply_templates", "min": 3}, "Compliment/question/complaint reply templates", ["Add empathetic templates for compliments, questions and complaints"], topic="Community Management"),
    ],
    6: [  # codes/weights match pre-existing seeded Google Ads rubric
        C("campaign_structure", "Campaign structure", 15, "rubric", {"type": "input_count_min", "field": "ad_groups", "min": 3}, "Campaign with 3 tight ad groups", ["Split keywords into at least 3 tightly themed ad groups"], topic="Account & Campaign Structure"),
        C("keywords_match_negatives", "Keywords, match types and negatives", 20, "rule", {"type": "input_count_min", "field": "negative_keywords", "min": 10}, "8-10 keywords/group with match types + 10 negatives", ["Add match types and at least 10 negative keywords to block waste"], topic="Keyword Research & Match Types"),
        C("rsa_relevance", "RSA and message relevance", 15, "rule", {"type": "char_limit_count", "field": "headlines", "max_len": 30, "min_count": 10}, "10 headlines <=30 chars mirroring keywords", ["Write 10 headlines within 30 characters, mirrored to ad-group themes"], topic="Responsive Search Ads"),
        C("budget_bidding_estimates", "Budget, bidding and estimates", 15, "rule", {"type": "calc_roas"}, "Budget math: clicks = budget/CPC, CPL derived", ["Recompute clicks/conversions/CPL from budget, CPC and CVR"], topic="Bidding & Budget Planning"),
        C("conversion_tracking", "Conversion tracking", 10, "rule", {"type": "input_present", "field": "conversion_goal"}, "Conversion event selected and tracked", ["Select and define the conversion event before launch"], critical=True, topic="Conversion Tracking"),
        C("simulated_outcome", "Simulated campaign outcome", 10, "scenario", {"type": "output_min_or_flag", "path": "profitability.is_profitable"}, "Profitable simulated outcome at chosen assumptions", ["Adjust CPC/CVR/AOV assumptions until the forecast is profitable"], topic="Campaign Optimization"),
        C("explanation_optimisation", "Explanation and optimisation", 15, "ai_assisted", {"type": "text_keywords", "keywords": ["because", "therefore", "test", "keyword"]}, "Written optimisation rationale referencing search terms", ["Explain one optimisation decision using search-term evidence"], topic="Search Terms & Optimization"),
    ],
    7: [
        C("audience_tiers", "Audience tier structure", 30, "rule", {"type": "input_count_min", "field": "ad_sets", "min": 3}, "Cold interest, lookalike and retargeting ad sets", ["Build all 3 tiers: cold, lookalike (1%) and retargeting"], topic="Audience Targeting"),
        C("budget_allocation", "Budget allocation", 25, "rule", {"type": "sum_equals", "field": "budget_split", "total": 15000}, "Ad-set budgets summing to ₹15,000/month", ["Make the ad-set budgets sum to exactly ₹15,000"], topic="Budget Management"),
        C("ab_test_design", "Single-variable A/B test", 25, "scenario", {"type": "input_count_equals", "field": "ab_test_variables", "value": 1}, "A/B test changing exactly one variable", ["Change only one variable (e.g. headline) in the A/B test"], topic="A/B Testing"),
        C("creative_formats", "Creative formats", 20, "rubric", {"type": "input_present", "field": "creatives"}, "1:1 feed and 9:16 vertical creatives with CTA", ["Provide both 1:1 and 9:16 creatives with primary text and CTA"], topic="Creative Strategy"),
    ],
    8: [
        C("drip_sequence", "Welcome drip sequence", 40, "rubric", {"type": "input_count_min", "field": "drip_emails", "min": 5}, "5-email drip with subject, preview and one CTA each", ["Complete the 5-email welcome sequence progression"], topic="Drip Campaigns"),
        C("segmentation", "Segmentation and personalisation", 30, "scenario", {"type": "input_count_min", "field": "segments", "min": 3}, "3 segments with a personalised message idea each", ["Define 3 segments and tailor the message hook per segment"], topic="Segmentation"),
        C("opt_in_compliance", "WhatsApp opt-in compliance", 30, "rule", {"type": "input_present", "field": "whatsapp_opt_in"}, "Opt-in respected; greeting/away/3 quick replies drafted", ["Templates must respect opt-in and low broadcast frequency"], critical=True, topic="WhatsApp Business"),
    ],
    9: [
        C("roas_roi_math", "ROAS/ROI calculation accuracy", 35, "rule", {"type": "calc_roas_roi"}, "ROAS = revenue/spend; ROI after all costs", ["Recompute ROAS and ROI including product/other costs"], topic="ROI & ROAS"),
        C("utm_validity", "UTM tagging validity", 25, "rule", {"type": "input_count_min", "field": "utm_links", "min": 3}, "3 valid UTM links (source/medium/campaign)", ["Tag all 3 links with utm_source, utm_medium and utm_campaign"], topic="UTM Parameters"),
        C("insight_quality", "Insight quality", 40, "ai_assisted", {"type": "text_keywords", "keywords": ["because", "suggests", "mobile", "conversion", "drop"]}, "5 data-backed insights + 3 recommendations", ["Tie each insight to a number and add a concrete recommendation"], topic="GA4 Reporting"),
    ],
    10: [
        C("model_comparison", "Multi-model comparison", 35, "rubric", {"type": "input_count_min", "field": "model_outputs", "min": 2}, "Same prompt run on 2+ models, scored /10", ["Run one prompt on at least two models and score both"], topic="AI Models"),
        C("fact_checking", "Fact-checking evidence", 35, "rule", {"type": "input_present", "field": "fact_check_verdict"}, "Claim verified against an official source with verdict", ["Verify a factual claim against an official/primary source"], critical=True, topic="Hallucinations"),
        C("responsible_rules", "Responsible AI rules", 30, "ai_assisted", {"type": "input_count_min", "field": "responsible_ai_rules", "min": 5}, "5 practical Responsible AI rules for a marketing team", ["Write 5 enforceable rules (privacy, review, transparency)"], topic="Responsible AI"),
    ],
    11: [
        C("prompt_formula", "Five-part prompt formula", 35, "rule", {"type": "text_keywords", "field": "prompt_templates", "keywords": ["role", "task", "context", "format", "constraint"]}, "Templates using Role+Task+Context+Format+Constraints", ["Rebuild templates with all five parts explicit"], topic="Prompt Structure"),
        C("template_coverage", "Template coverage", 35, "rubric", {"type": "input_count_min", "field": "prompt_templates", "min": 6}, "6 templates: SEO, content, social, ads, email, analytics", ["Create all 6 marketing prompt templates"], critical=True, topic="Prompt Templates"),
        C("iteration_quality", "Iteration and scoring", 30, "scenario", {"type": "input_count_min", "field": "iterations", "min": 2}, "2 prompts iterated with before/after scores", ["Iterate two prompts and document what changed and why"], topic="Prompt Optimisation"),
    ],
    12: [
        C("agent_instructions", "Agent instructions quality", 40, "rubric", {"type": "text_keywords", "field": "system_instructions", "keywords": ["role", "steps", "tone", "format"]}, "Instructions with role, steps, tone and output format", ["Specify role, steps, tone and format in the system instructions"], topic="System Prompt"),
        C("never_do_rules", "Prohibition rules", 25, "rule", {"type": "input_count_min", "field": "never_do_rules", "min": 3}, "At least 3 explicit 'never do' rules", ["Add at least 3 hard prohibitions for the agent"], critical=True, topic="Agent Guardrails"),
        C("workflow_branches_hitl", "Workflow branching and HITL", 35, "scenario", {"type": "sequence_valid", "field": "workflow_steps", "required_order": ["trigger", "condition"]}, "Trigger + IF/ELSE branch + human-approval gate", ["Add an IF/ELSE branch and a human-approval gate for risky actions"], topic="Human-in-the-Loop"),
    ],
    13: [
        C("workflow_steps", "Agent workflow decomposition", 35, "rubric", {"type": "input_count_min", "field": "workflow_steps", "min": 5}, "5-7 step input->research->analysis->output->approval flow", ["Decompose each agent into 5-7 explicit steps"], topic="Agent Workflows"),
        C("report_quality", "Recommendation report quality", 35, "ai_assisted", {"type": "text_keywords", "field": "recommendation_reports", "keywords": ["recommend", "priority", "because", "confidence"]}, "Reports with prioritised actions, causes and confidence", ["Prioritise recommendations and state confidence/limitations"], topic="Executive Reporting"),
        C("human_ai_boundary", "Human vs AI boundary", 30, "scenario", {"type": "input_present", "field": "human_only_steps"}, "Documented what AI did, what was corrected, what stays human", ["Record corrections made and steps that must stay human"], topic="AI Output Auditing"),
    ],
    14: [
        C("trigger_conditions", "Trigger and conditions", 30, "rule", {"type": "sequence_valid", "field": "workflow_steps", "required_order": ["trigger", "condition"]}, "Form trigger -> AI classify -> conditional routing", ["Wire trigger -> classification -> Hot/Warm/Cold conditions"], topic="Workflow Automation"),
        C("approval_board", "Approval board pattern", 35, "rule", {"type": "input_present", "field": "status_column"}, "Sheet/CRM table with Status approval column", ["Add the Status=Approved human-gate column"], critical=True, topic="Approval Workflows"),
        C("error_handling", "Error handling", 35, "scenario", {"type": "input_present", "field": "error_handler"}, "Error alert/fallback path configured and tested", ["Add an error-handling alert and test the fallback path"], topic="Error Handling"),
    ],
    15: [
        C("kpi_thresholds", "KPI targets and thresholds", 30, "rule", {"type": "input_count_min", "field": "kpis", "min": 5}, "5 KPIs with targets and alert thresholds (15-20%)", ["Define 5 KPIs with targets and variance alert thresholds"], topic="KPI Analysis"),
        C("insight_structure", "Four-part insight structure", 35, "ai_assisted", {"type": "text_keywords", "field": "report", "keywords": ["observation", "possible reason", "impact", "action"]}, "Observation -> reason -> impact -> action per insight", ["Structure every insight as observation, reason, impact, action"], topic="Insight Generation"),
        C("number_verification", "Manual number verification", 35, "rule", {"type": "input_count_min", "field": "verified_numbers", "min": 5}, "At least 5 AI figures manually verified/corrected", ["Verify at least 5 numbers against the source data and log corrections"], critical=True, topic="AI Output Auditing"),
    ],
    16: [
        C("scoring_model", "Lead scoring model", 40, "rule", {"type": "input_count_min", "field": "scoring_rules", "min": 8}, ">=6 positive and >=2 negative scoring rules", ["Define at least 8 scoring rules (6+ positive, 2+ negative)"], topic="Lead Scoring"),
        C("bant_qualification", "BANT qualification", 30, "scenario", {"type": "input_count_min", "field": "qualified_leads", "min": 10}, "10 sample leads BANT-qualified and scored consistently", ["BANT-qualify and score all 10 sample leads consistently"], critical=True, topic="BANT Framework"),
        C("segment_followups", "Segment follow-ups and handoff", 30, "rubric", {"type": "input_count_min", "field": "segment_followups", "min": 3}, "3 personalised follow-ups + sales handoff rules", ["Write one personalised follow-up per segment plus handoff thresholds"], topic="Sales Handoff"),
    ],
    17: [
        C("permissions_matrix", "Least-privilege permissions", 35, "rubric", {"type": "input_present", "field": "permissions_matrix"}, "Tool-by-tool read/write/none matrix with rationale", ["Build the least-privilege permissions matrix"], topic="Least Privilege"),
        C("risk_tiering", "Risk-tiered approvals", 35, "rule", {"type": "input_present", "field": "risk_tiers"}, "Low/Medium/High actions with HITL rules; high-risk requires approval", ["Tier every action; high-risk (money, PII, public posts) must require approval"], critical=True, topic="Human Approval"),
        C("guardrails_emergency", "Guardrails and emergency stop", 30, "scenario", {"type": "text_keywords", "field": "security_plan", "keywords": ["prompt injection", "hallucination", "emergency stop", "cost"]}, "Injection/hallucination mitigations, limits, emergency stop", ["Cover prompt injection, hallucination, cost limits and the emergency stop"], topic="Responsible Automation"),
    ],
    18: [
        C("strategic_coherence", "Strategic coherence", 30, "scenario", {"type": "input_present", "field": "strategy_document"}, "Every channel/agent ties back to business KPIs", ["Align each deliverable explicitly to the SMART/KPI goals"], topic="Capstone Strategy", critical=True),
        C("working_workflow", "Working AI workflow", 30, "rule", {"type": "input_present", "field": "workflow_demo"}, "Working agent workflow with HITL + security controls + demo", ["Demonstrate a working workflow end-to-end (2-3 min video)"], critical=True, topic="AI Agent Workflow"),
        C("portfolio_packaging", "Portfolio presentation", 25, "rubric", {"type": "text_keywords", "field": "case_study", "keywords": ["problem", "approach", "result", "learn"]}, "Case study: problem -> approach -> deliverables -> results -> learnings", ["Structure the case study around problem, approach, results and learnings"], topic="Portfolio Case Study"),
        C("business_value", "Business-value communication", 15, "ai_assisted", {"type": "text_keywords", "field": "presentation", "keywords": ["time saved", "response", "roas", "roi", "revenue"]}, "Quantified value (time saved, response speed, ROI)", ["Quantify business value instead of listing tool names"], topic="Executive Storytelling"),
    ],
}


def ensure_module_rubrics() -> None:
    """Seed criteria (idempotent) into each module's Assessment.
    Existing criteria (e.g. M06 legacy rubric) are enriched, not duplicated."""
    from apps.curriculum.services import CurriculumStructureService
    from apps.curriculum.models import Module
    CurriculumStructureService.ensure_default_course()
    for module in Module.objects.all():
        assessment, _ = Assessment.objects.get_or_create(
            module=module,
            defaults={"title": f"Module {module.number:02d} Mastery Assessment",
                      "passing_score": module.passing_score or 70, "max_score": 100},
        )
        defs = {d["code"]: d for d in RUBRICS.get(module.number, [])}
        existing = {c.code: c for c in assessment.criteria.all()}
        # Replace superseded rubric versions (e.g. M01 pre-Prompt-29 3-criterion rubric).
        for code, c in existing.items():
            if defs and code not in defs:
                c.delete()
        existing = {c.code: c for c in assessment.criteria.all()}
        for code, d in defs.items():
            if code in existing:
                c = existing[code]
                c.evaluation_method = d["evaluation_method"]
                c.expected_evidence = d["expected_evidence"]
                c.feedback_rules = d["feedback_rules"]
                c.check_spec = d["check_spec"]
                c.scoring_scale = f"0-{c.weight}"
                c.save(update_fields=["evaluation_method", "expected_evidence", "feedback_rules", "check_spec", "scoring_scale"])
            else:
                AssessmentCriterion.objects.create(assessment=assessment, **d, scoring_scale=f"0-{d['weight']}")


def rubric_totals_ok() -> bool:
    return all(sum(c["weight"] for c in cs) == 100 for cs in RUBRICS.values()) and len(RUBRICS) == 18
