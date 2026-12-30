from django.db import transaction

from apps.assessments.models import Assessment, AssessmentCriterion
from apps.curriculum.models import Course, LearningPhase, Module

COURSE_SLUG = "digital-marketing-agentic-ai"
COURSE_TITLE = "Digital Marketing with AI Agents"

PHASES_AND_MODULES = [
    (
        1,
        "Master Digital Marketing",
        "Strong foundation in the complete digital marketing ecosystem",
        [
            (1, "Digital Marketing Fundamentals"),
            (2, "Website & Landing Page Marketing"),
            (3, "Search Engine Optimization (SEO)"),
            (4, "Content Marketing"),
            (5, "Social Media Marketing"),
            (6, "Google Ads & Paid Search"),
            (7, "Meta Ads & Social Media Advertising"),
            (8, "Email, WhatsApp & Lead Marketing"),
            (9, "GA4 & Marketing Analytics"),
        ],
    ),
    (
        2,
        "Understand & Apply AI",
        "Use AI and prompts effectively for real marketing tasks",
        [
            (10, "AI Fundamentals for Marketers"),
            (11, "Prompt Engineering for Marketing"),
        ],
    ),
    (
        3,
        "Learn AI Agents for Marketing",
        "Design, automate and secure AI Agent marketing workflows",
        [
            (12, "AI Agent Fundamentals"),
            (13, "AI Agents for Digital Marketing"),
            (14, "AI Agent Workflow Automation"),
            (15, "AI Agent for Marketing Analytics & Reporting"),
            (16, "AI Agent for CRM & Lead Management"),
            (17, "AI Agent Security & Responsible Automation"),
        ],
    ),
    (
        4,
        "Build Your Capstone",
        "A portfolio-ready AI-powered digital marketing project",
        [
            (18, "Final Capstone: AI-Powered Digital Marketing Agent"),
        ],
    ),
]


class CurriculumStructureService:
    @staticmethod
    @transaction.atomic
    def ensure_default_course() -> Course:
        course, _ = Course.objects.get_or_create(
            slug=COURSE_SLUG,
            defaults={
                "title": COURSE_TITLE,
                "description": "18-module sequential digital marketing and AI agents program.",
                "is_active": True,
            },
        )
        for phase_num, phase_title, phase_desc, modules in PHASES_AND_MODULES:
            phase, _ = LearningPhase.objects.get_or_create(
                course=course,
                number=phase_num,
                defaults={"title": phase_title, "description": phase_desc},
            )
            for mod_num, mod_title in modules:
                module, _ = Module.objects.get_or_create(
                    phase=phase,
                    number=mod_num,
                    defaults={
                        "order_index": mod_num,
                        "title": mod_title,
                        "passing_score": 70,
                        "requires_simulator": mod_num in {2, 3, 4, 5, 6, 7, 8, 9, 16, 17},
                        "requires_instructor_review": mod_num == 18,
                    },
                )
                assessment, _ = Assessment.objects.get_or_create(
                    module=module,
                    defaults={
                        "title": f"Module {mod_num:02d} Mastery Assessment",
                        "assessment_type": (
                            Assessment.AssessmentType.PRACTICAL
                            if mod_num == 6
                            else Assessment.AssessmentType.MODULE_ASSESSMENT
                        ),
                        "passing_score": 70,
                        "max_score": 100,
                    },
                )
                if mod_num == 6:
                    google_ads_rubric = [
                        ("campaign_structure", "Campaign structure", 15, False, "Account & Campaign Structure"),
                        ("keywords_match_negatives", "Keywords, match types and negatives", 20, False, "Keyword Research & Match Types"),
                        ("rsa_relevance", "RSA and message relevance", 15, False, "Responsive Search Ads"),
                        ("budget_bidding_estimates", "Budget, bidding and estimates", 15, False, "Bidding & Budget Planning"),
                        ("conversion_tracking", "Conversion tracking", 10, True, "Conversion Tracking"),
                        ("simulated_outcome", "Simulated campaign outcome", 10, False, "Campaign Optimization"),
                        ("explanation_optimisation", "Explanation and optimisation", 15, False, "Search Terms & Optimization"),
                    ]
                    for code, c_title, weight, is_crit, rec_topic in google_ads_rubric:
                        AssessmentCriterion.objects.get_or_create(
                            assessment=assessment,
                            code=code,
                            defaults={
                                "title": c_title,
                                "weight": weight,
                                "is_required": True,
                                "is_critical": is_crit,
                                "recommended_topic": rec_topic,
                            },
                        )
        from apps.curriculum.module10_seed import Module10SeedService
        from apps.curriculum.module11_seed import Module11SeedService

        Module10SeedService.ensure_module10_seeded()
        Module11SeedService.ensure_module11_seeded()
        return course
