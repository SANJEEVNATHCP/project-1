"""Simulation registry definitions (Prompt 25): one main simulation per module
(01-18) + supporting simulations. Registration != implementation: `implementation_status`
records maturity honestly. Only tested/published are playable.

Existing legacy experiences count toward maturity:
- M02 landing-page audit (legacy frontend+backend, not yet on generic engine) -> ready_for_testing
- M06 Google Ads (legacy, 19 tests) -> tested, entry /simulators/google-ads
- M06 budget calculator (generic engine, Prompt 24 tests) -> tested, entry /simulations/budget-calculator
All other modules are planned until their own prompt implements them.
"""
from django.db import transaction

from apps.curriculum.models import Module
from apps.curriculum.services import CurriculumStructureService
from apps.simulators.models import Simulation

PLANNED = Simulation.ImplementationStatus.PLANNED
READY = Simulation.ImplementationStatus.READY_FOR_TESTING
TESTED = Simulation.ImplementationStatus.TESTED

# slug, module, name, category, engine_key, entry_point, impl_status, is_main,
# required_inputs, expected_outputs, prerequisites, completion_requirements, evaluation_method
DEFINITIONS = [
    ("business-marketing-strategy-simulator", 1, "Business Strategy and Digital Marketing Planning Simulator", "strategy", "business_strategy", "/simulations/business-marketing-strategy-simulator", TESTED, True,
     ["practice_brand", "buyer_persona", "competitor_analysis", "smart_objective", "kpis"],
     ["mini_marketing_strategy", "positioning_statement"], [], "Strategy deliverable + concept quiz passed", "rubric + quiz"),
    ("website-landing-page-simulator", 2, "Website Development and Landing-Page Optimisation Simulator", "website_cro", "website_landing", "/simulations/website-landing-page-simulator", TESTED, True,
     ["audited_landing_page", "audit_scores", "pagespeed_score", "wireframe_copy"],
     ["cro_audit_scorecard", "wireframe_preview"], [1], "Audit + wireframe deliverable passed", "rubric + validators"),
    ("seo-keyword-research-simulator", 3, "SEO and Keyword Research Simulator", "seo", "seo_serp", "", PLANNED, True,
     ["keyword_list", "intent_labels", "title_tag", "meta_description", "faq_answers"],
     ["keyword_sheet", "serp_preview"], [1, 2], "15 keywords + on-page plan passed", "validators + rubric"),
    ("content-marketing-simulator", 4, "Content Marketing Planning and Creation Simulator", "content", "content_calendar", "", PLANNED, True,
     ["audience_questions", "calendar", "blog_post", "lead_magnet"],
     ["editorial_calendar", "blog_post", "repurposing_plan"], [1, 2, 3], "Calendar + 400-600w post passed", "validators + rubric"),
    ("social-media-campaign-simulator", 5, "Social Media Campaign Simulator", "social", "social_calendar", "", PLANNED, True,
     ["platforms", "content_pillars", "posts", "reel_script", "influencers"],
     ["social_plan", "two_week_calendar", "reel_script"], [1, 4], ">=8 posts + reel hook passed", "validators + rubric"),
    ("google-ads-search-simulator", 6, "Google Ads Search Campaign Simulator", "paid_search", "google_ads", "/simulators/google-ads", TESTED, True,
     ["campaign", "ad_groups", "keywords", "negatives", "rsa", "budget"],
     ["campaign_forecast", "cpc_cpl_estimates"], [2, 3], "Campaign plan + budget math passed", "validators + rubric"),
    ("campaign-budget-calculator", 6, "Campaign Budget Calculator (Reference Simulation)", "paid_search_supporting", "budget_calculator", "/simulations/budget-calculator", TESTED, False,
     ["monthly_budget", "aov", "avg_cpc", "ctr", "cvr"], ["estimates", "profitability", "scenarios"], [6],
     "Profitable scenario run saved", "deterministic evaluation"),
    ("meta-ads-campaign-simulator", 7, "Meta Ads Campaign Simulator", "paid_social", "meta_ads", "", PLANNED, True,
     ["objective", "ad_sets", "creatives", "budget_split", "ab_test"],
     ["campaign_plan", "ad_previews"], [1, 2, 5], "3 ad sets + ₹15k budget check passed", "validators + rubric"),
    ("email-whatsapp-nurturing-simulator", 8, "Email, WhatsApp and Lead Nurturing Simulator", "lifecycle_messaging", "email_whatsapp", "", PLANNED, True,
     ["lead_magnet", "drip_emails", "segments", "whatsapp_templates"],
     ["drip_timeline", "whatsapp_preview"], [2, 4], "5-email drip + templates passed", "rubric + compliance checks"),
    ("ga4-analytics-simulator", 9, "GA4 and Marketing Analytics Simulator", "analytics", "ga4_sandbox", "", PLANNED, True,
     ["ga4_metrics", "utm_links", "roas_roi_inputs"], ["analytics_report", "insights", "recommendations"],
     [1, 2, 3, 4, 5, 6, 7, 8], "ROAS/ROI verified + report passed", "exact math + rubric"),
    ("ai-model-exploration-lab", 10, "AI Application and Model Exploration Laboratory", "ai_fundamentals", "ai_exploration", "", PLANNED, True,
     ["prompts", "model_outputs", "fact_checks", "responsible_ai_rules"],
     ["comparison_sheet", "fact_check_log"], [1, 2, 3, 4, 5, 6, 7, 8, 9], "Comparison + fact-check passed", "rubric + quiz"),
    ("prompt-engineering-lab", 11, "Prompt Engineering and Prompt Testing Laboratory", "prompt_engineering", "prompt_lab", "", PLANNED, True,
     ["prompt_templates", "test_runs", "few_shot_examples"],
     ["prompt_library", "structured_outputs"], [10], "6 templates tested passed", "rubric + quiz"),
    ("ai-agent-architecture-lab", 12, "AI Agent Architecture Laboratory", "agent_fundamentals", "agent_blueprint", "", PLANNED, True,
     ["agent_goal", "system_instructions", "tools", "trigger", "workflow"],
     ["agent_design_card", "flowchart"], [11], "Design card with HITL gate passed", "rubric + quiz"),
    ("ai-marketing-agent-lab", 13, "AI-Powered Marketing Agent Creation Laboratory", "marketing_agents", "marketing_agent_runner", "", PLANNED, True,
     ["agent_types", "workflow_steps", "real_data", "prompts"],
     ["simulation_logs", "recommendation_reports"], [3, 4, 5, 6, 7, 8, 9, 12], "2 manual agent runs passed", "rubric + quiz"),
    ("agent-workflow-automation-lab", 14, "Agent Workflow Automation Laboratory", "workflow_automation", "workflow_automation", "", PLANNED, True,
     ["trigger", "conditions", "ai_classification", "sheet_mapping", "error_handling"],
     ["workflow_run_logs", "five_lead_test_results"], [8, 12, 13], "Working workflow + 5-lead test passed", "functional checks + quiz"),
    ("analytics-agent-lab", 15, "Marketing Analytics Agent Laboratory", "analytics_agent", "analytics_agent", "", PLANNED, True,
     ["eight_week_dataset", "kpis", "thresholds", "agent_instructions"],
     ["variance_table", "audited_report"], [9, 11, 14], ">=5 AI numbers manually verified", "accuracy check + quiz"),
    ("crm-lead-management-lab", 16, "CRM and Lead Management Agent Laboratory", "crm_agents", "crm_lead", "", PLANNED, True,
     ["crm_schema", "scoring_rules", "sample_leads", "follow_up_templates"],
     ["scored_leads", "handoff_queue", "journey_map"], [8, 14], "10 leads BANT-scored passed", "scoring consistency + quiz"),
    ("ai-security-lab", 17, "AI Security and Responsible Automation Laboratory", "ai_security", "security_lab", "", PLANNED, True,
     ["data_inventory", "permissions_matrix", "risk_table", "guardrails"],
     ["security_plan", "risk_matrix"], [10, 12, 14, 15, 16], "Security plan with HITL + emergency stop passed", "rubric + quiz"),
    ("capstone-simulation", 18, "Integrated AI-Powered Digital Marketing Capstone Simulation", "capstone", "capstone_assembler", "", PLANNED, True,
     ["strategy", "seo_audit", "social_plan", "ads_plan", "ga4_report", "agent_workflow", "demo_video", "deck"],
     ["capstone_dossier", "portfolio_case_study"], list(range(1, 18)),
     "All 18 tasks + capstone rubric passed", "mastery rubric + instructor review"),
]


@transaction.atomic
def ensure_simulation_registry() -> list[Simulation]:
    """Idempotently upsert all registry definitions. Returns all rows."""
    CurriculumStructureService.ensure_default_course()
    modules = {m.number: m for m in Module.objects.all()}
    created = []
    for (slug, mod_num, name, category, engine_key, entry, impl, is_main,
         req_in, exp_out, prereq, completion, evaluation) in DEFINITIONS:
        sim, _ = Simulation.objects.update_or_create(
            slug=slug,
            defaults={
                "name": name, "description": "", "module": modules[mod_num],
                "simulator_type": engine_key, "engine_key": engine_key,
                "category": category, "required_inputs": req_in, "expected_outputs": exp_out,
                "prerequisites": prereq, "completion_requirements": completion,
                "evaluation_method": evaluation, "implementation_status": impl,
                "entry_point": entry, "is_main": is_main,
                "status": Simulation.Status.ACTIVE, "version": 1,
            },
        )
        if slug == "website-landing-page-simulator" and not sim.input_config:
            sim.input_config = {"fields": req_in, "defaults": {}}
            sim.learning_objectives = [
                "Analyse website requirements", "Configure domain/hosting architecture",
                "Build a sitemap and website design", "Construct a landing page with CRO",
                "Configure basic SEO, accessibility and performance",
            ]
            sim.instructions = {"steps": ["Website Requirements", "Domain & Architecture", "Sitemap", "Design & UI/UX",
                                          "Landing-Page Builder", "Website Content", "SEO Configuration",
                                          "Accessibility & Performance", "CRO Optimisation", "Integrated Website Report"],
                                "fictional_note": "Fictional domains/hosting only — no real purchases. CRO figures are teaching estimates, not benchmarks."}
            sim.output_config = {"sections": ["stage_evaluations", "website_report", "estimated_conversion_rate_pct"]}
            sim.evaluation_criteria = {"pass_when": "final weighted rubric score >= 70 with no critical failure"}
            sim.save(update_fields=["input_config", "learning_objectives", "instructions", "output_config", "evaluation_criteria", "updated_at"])
        if slug == "business-marketing-strategy-simulator" and not sim.input_config:
            sim.input_config = {"fields": req_in, "defaults": {}}
            sim.learning_objectives = [
                "Understand a business and its model", "Analyse products and competitors",
                "Build personas and a SWOT", "Set measurable objectives and positioning",
                "Select channels, allocate budget, define KPIs and an action plan",
            ]
            sim.instructions = {"steps": ["Business Discovery", "Product Analysis", "Target Audience", "Customer Personas",
                                          "Competitor Analysis", "SWOT Analysis", "Objectives & Positioning",
                                          "Channel Selection", "Budget Allocation", "Integrated Strategy"],
                                "fictional_note": "Fictional business scenarios and datasets — invented educational values, not real statistics."}
            sim.output_config = {"sections": ["stage_evaluations", "budget_summary", "strategy_report"]}
            sim.evaluation_criteria = {"pass_when": "final weighted rubric score >= 70 with no critical failure"}
            sim.save(update_fields=["input_config", "learning_objectives", "instructions", "output_config", "evaluation_criteria", "updated_at"])
        if slug == "campaign-budget-calculator" and not sim.input_config:
            from apps.simulators.budget_calculator import DEFAULT_SCENARIO
            sim.input_config = {"fields": req_in, "defaults": DEFAULT_SCENARIO}
            sim.learning_objectives = [
                "Calculate expected clicks/conversions from budget, CPC and CVR",
                "Judge profitability against break-even CPA/ROAS",
            ]
            sim.instructions = {"steps": ["Enter budget assumptions", "Run simulation", "Analyse results", "Adjust inputs and rerun"],
                                "fictional_note": "Educational estimates only; no real ad spend."}
            sim.output_config = {"sections": ["budget_summary", "estimates", "profitability", "scenarios"]}
            sim.evaluation_criteria = {"pass_when": "profitability.is_profitable == true"}
            sim.save(update_fields=["input_config", "learning_objectives", "instructions", "output_config", "evaluation_criteria", "updated_at"])
        created.append(sim)
    return created


def definition_counts() -> dict:
    return {
        "registered": len(DEFINITIONS),
        "main": sum(1 for d in DEFINITIONS if d[7]),
        "supporting": sum(1 for d in DEFINITIONS if not d[7]),
        "tested_or_published": sum(
            1 for d in DEFINITIONS
            if d[6] in (TESTED, Simulation.ImplementationStatus.PUBLISHED)
        ),
        "ready_for_testing": sum(1 for d in DEFINITIONS if d[6] == READY),
        "planned_or_in_development": sum(
            1 for d in DEFINITIONS
            if d[6] in (PLANNED, Simulation.ImplementationStatus.IN_DEVELOPMENT)
        ),
    }
